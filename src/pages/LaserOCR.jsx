import { useState, useEffect, useRef } from 'react';
import Tesseract from 'tesseract.js';
import {
  ScanLine,
  Upload,
  Camera,
  History,
  FileText,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Sparkles,
  Info,
  ChevronRight,
  RefreshCw,
  Sliders,
  Database,
  Search,
  Filter,
  Trash2,
  Download,
  Video,
  Play,
  Pause,
  AlertCircle
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import { cropAndPreprocess } from '../utils/imagePreprocessor';
import { extractDatesAndDetails } from '../utils/dateParser';
import { db, isFirebaseEnabled } from '../utils/firebase';
import { collection, addDoc, doc, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import './LaserOCR.css';

export default function LaserOCR() {
  const [activeTab, setActiveTab] = useState('scan'); // 'scan' | 'database'
  const [scanMode, setScanMode] = useState('auto-save'); // 'auto-save' | 'review' (operator confirmation)
  
  const [image, setImage] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ocrText, setOcrText] = useState('');
  const [confidence, setConfidence] = useState(0);
  
  // Verification form for review/edits
  const [verificationData, setVerificationData] = useState(null);
  const [processedPreview, setProcessedPreview] = useState(null);
  
  // Toast and status alerts
  const [toast, setToast] = useState({ show: false, message: '', type: '' });

  // Persistent Intake Stock logs synced to LocalStorage
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('freshguard_ocr_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error parsing LocalStorage inventory logs:', e);
      }
    }
    return [
      {
        id: 1,
        timestamp: new Date(Date.now() - 3600000 * 2).toLocaleString(),
        productName: 'Fresh Whole Milk 1L',
        batchNumber: 'MLK-983A',
        mfgDate: '2026-06-15',
        expDate: '2026-06-25',
        mrp: '₹27.00',
        shelfLife: '10 days',
        status: 'fresh'
      },
      {
        id: 2,
        timestamp: new Date(Date.now() - 3600000 * 24).toLocaleString(),
        productName: 'Greek Yogurt Blueberry',
        batchNumber: 'YGT-721C',
        mfgDate: '2026-06-01',
        expDate: '2026-06-12',
        mrp: '₹80.00',
        shelfLife: '11 days',
        status: 'expired'
      }
    ];
  });

  // Sync state to local storage on changes (only if Firebase is not active)
  useEffect(() => {
    if (!isFirebaseEnabled) {
      localStorage.setItem('freshguard_ocr_history', JSON.stringify(history));
    }
  }, [history]);

  // Real-time Firebase Sync listener
  useEffect(() => {
    if (isFirebaseEnabled) {
      const q = query(collection(db, "zepto_intake_ledger"), orderBy("timestamp_raw", "desc"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const items = [];
        snapshot.forEach((doc) => {
          items.push({ id: doc.id, ...doc.data() });
        });
        setHistory(items);
      }, (err) => {
        console.error("Firestore real-time sync failure:", err);
      });
      return () => unsubscribe();
    }
  }, []);

  // Database Tab search/filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Camera States
  const [showCamera, setShowCamera] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Drag/Crop States
  const [dragActive, setDragActive] = useState(false);
  const [cropBox, setCropBox] = useState({ x: 10, y: 30, w: 80, h: 40 }); // crop frame %
  const [activeHandle, setActiveHandle] = useState(null);
  
  const uploadImageRef = useRef(null);
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, x: 0, y: 0, w: 0, h: 0 });

  // Auto-scan States & Refs
  const isScanningRef = useRef(false); // locks overlapping OCR threads
  const isLoopActiveRef = useRef(false); // active loop state
  const lastDetectedRef = useRef({ date: null, count: 0 }); // validation consensus
  const scanPausedUntilRef = useRef(0); // cooldown timestamp
  
  const [loopStatus, setLoopStatus] = useState('Align label printed code in guide...');
  const [successFlash, setSuccessFlash] = useState(false);
  const [pauseCountdown, setPauseCountdown] = useState(0);

  // Persistent Tesseract Worker state for instant scans
  const workerRef = useRef(null);
  const [workerReady, setWorkerReady] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const initWorker = async () => {
      try {
        console.log('Initializing Tesseract worker...');
        const worker = await Tesseract.createWorker('eng');
        
        // Speed Optimization: Whitelist characters to dates/batch print segments
        // This cuts down character classification alternatives by ~60%
        await worker.setParameters({
          tessedit_char_whitelist: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ/-.:() '
        });


        if (isMounted) {
          workerRef.current = worker;
          setWorkerReady(true);
          console.log('Tesseract worker initialized successfully with whitelist optimizations!');
        } else {
          await worker.terminate();
        }
      } catch (err) {
        console.error('Failed to initialize Tesseract worker:', err);
      }
    };
    initWorker();
    return () => {
      isMounted = false;
      if (workerRef.current) {
        workerRef.current.terminate();
      }
    };
  }, []);

  // Web Audio Synthetic Scanner Beep
  const playScanBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(950, audioCtx.currentTime); // 950Hz crisp beep
      
      gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.12);
      
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.12);
    } catch (e) {
      console.warn('Web Audio fail (requires interaction first):', e);
    }
  };

  // Drag-to-Crop resize handlers
  const handleMouseDown = (e, handle) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveHandle(handle);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      x: cropBox.x,
      y: cropBox.y,
      w: cropBox.w,
      h: cropBox.h
    };
  };

  const handleMouseMove = (e) => {
    if (!activeHandle || !uploadImageRef.current) return;

    const rect = uploadImageRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const deltaX = ((e.clientX - dragStartRef.current.mouseX) / rect.width) * 100;
    const deltaY = ((e.clientY - dragStartRef.current.mouseY) / rect.height) * 100;

    setCropBox(() => {
      const start = dragStartRef.current;
      let newBox = { ...cropBox };

      if (activeHandle === 'move') {
        newBox.x = Math.max(0, Math.min(100 - start.w, start.x + deltaX));
        newBox.y = Math.max(0, Math.min(100 - start.h, start.y + deltaY));
      } else if (activeHandle === 'se') {
        newBox.w = Math.max(10, Math.min(100 - start.x, start.w + deltaX));
        newBox.h = Math.max(10, Math.min(100 - start.y, start.h + deltaY));
      } else if (activeHandle === 'ne') {
        newBox.w = Math.max(10, Math.min(100 - start.x, start.w + deltaX));
        const newY = Math.max(0, Math.min(start.y + start.h - 10, start.y + deltaY));
        newBox.h = start.h + (start.y - newY);
        newBox.y = newY;
      } else if (activeHandle === 'sw') {
        const newX = Math.max(0, Math.min(start.x + start.w - 10, start.x + deltaX));
        newBox.w = start.w + (start.x - newX);
        newBox.x = newX;
        newBox.h = Math.max(10, Math.min(100 - start.y, start.h + deltaY));
      } else if (activeHandle === 'nw') {
        const newX = Math.max(0, Math.min(start.x + start.w - 10, start.x + deltaX));
        newBox.w = start.w + (start.x - newX);
        newBox.x = newX;
        const newY = Math.max(0, Math.min(start.y + start.h - 10, start.y + deltaY));
        newBox.h = start.h + (start.y - newY);
        newBox.y = newY;
      }

      return newBox;
    });
  };

  const handleMouseUp = () => {
    setActiveHandle(null);
  };

  useEffect(() => {
    if (activeHandle) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [activeHandle]);

  // Toast auto-hide
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast(prev => ({ ...prev, show: false }));
      }, 4500);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  const getExpiryStatus = (dateStr) => {
    if (!dateStr || dateStr === 'N/A') return { status: 'unknown', label: 'Unknown Expiry', cls: 'badge-info' };
    
    let parsedDate = null;
    if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
      parsedDate = new Date(dateStr);
    } else {
      parsedDate = new Date(dateStr);
    }

    if (!parsedDate || isNaN(parsedDate.getTime())) {
      return { status: 'unknown', label: 'Verification Needed', cls: 'badge-warning' };
    }

    const today = new Date();
    today.setHours(0,0,0,0);
    parsedDate.setHours(0,0,0,0);

    const timeDiff = parsedDate.getTime() - today.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

    if (daysDiff < 0) {
      return { status: 'expired', label: 'Expired', cls: 'badge-danger', days: daysDiff };
    } else if (daysDiff <= 7) {
      return { status: 'expiring', label: 'Expiring Soon', cls: 'badge-warning', days: daysDiff };
    } else {
      return { status: 'fresh', label: 'Fresh / Safe', cls: 'badge-success', days: daysDiff };
    }
  };

  // Run Tesseract OCR on a cropped, preprocessed image data URL
  const runOCR = async (imageSrc) => {
    setIsScanning(true);
    setProgress(0);
    setOcrText('');
    setVerificationData(null);
    setConfidence(0);

    try {
      let text = '';
      let conf = 0;

      if (workerReady && workerRef.current) {
        const result = await workerRef.current.recognize(imageSrc);
        text = result.data.text;
        conf = Math.round(result.data.confidence);
      } else {
        const result = await Tesseract.recognize(
          imageSrc,
          'eng',
          {
            logger: m => {
              if (m.status === 'recognizing text') {
                setProgress(Math.round(m.progress * 100));
              }
            }
          }
        );
        text = result.data.text;
        conf = Math.round(result.data.confidence);
      }

      const parsed = extractDatesAndDetails(text);

      setOcrText(text);
      setConfidence(conf);
      setVerificationData(parsed);

    } catch (error) {
      console.error('OCR Error:', error);
      setOcrText('Failed to scan label. Please ensure the image is clear.');
      setConfidence(0);
    } finally {
      setIsScanning(false);
    }
  };

  // Crop and scan the active image selection
  const runCropAndScan = () => {
    const imgElement = uploadImageRef.current;
    if (imgElement && image) {
      const natW = imgElement.naturalWidth;
      const natH = imgElement.naturalHeight;

      const sx = Math.round((cropBox.x / 100) * natW);
      const sy = Math.round((cropBox.y / 100) * natH);
      const sWidth = Math.round((cropBox.w / 100) * natW);
      const sHeight = Math.round((cropBox.h / 100) * natH);

      const processed = cropAndPreprocess(imgElement, sx, sy, sWidth, sHeight, 2.5);
      setProcessedPreview(processed);
      runOCR(processed);
    }
  };

  // Handle uploaded file
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setImage(reader.result);
        setVerificationData(null);
        setProcessedPreview(null);
      };
      reader.readAsDataURL(file);
    }
  };

  // Drag-and-drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setImage(reader.result);
        setVerificationData(null);
        setProcessedPreview(null);
      };
      reader.readAsDataURL(file);
    }
  };

  // Continuous Auto-Scanning Loop for Webcams
  const startScanLoop = () => {
    isLoopActiveRef.current = true;
    runScanIteration();
  };

  const stopScanLoop = () => {
    isLoopActiveRef.current = false;
  };

  const runScanIteration = async () => {
    if (!isLoopActiveRef.current) return;
    if (!showCamera) return;

    const now = Date.now();
    if (now < scanPausedUntilRef.current) {
      const remaining = Math.ceil((scanPausedUntilRef.current - now) / 1000);
      setPauseCountdown(remaining);
      setLoopStatus(`Intake Logged! Slide next product (${remaining}s)...`);
      setTimeout(runScanIteration, 300);
      return;
    }
    setPauseCountdown(0);

    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      setTimeout(runScanIteration, 500);
      return;
    }

    if (isScanningRef.current) {
      setTimeout(runScanIteration, 200);
      return;
    }

    isScanningRef.current = true;
    setLoopStatus('Analyzing viewfinder frame...');

    try {
      const vWidth = video.videoWidth;
      const vHeight = video.videoHeight;
      
      const cropX = Math.round(vWidth * 0.15);
      const cropY = Math.round(vHeight * 0.30);
      const cropW = Math.round(vWidth * 0.70);
      const cropH = Math.round(vHeight * 0.40);

      const processed = cropAndPreprocess(video, cropX, cropY, cropW, cropH, 2.5);
      setProcessedPreview(processed);

      let text = '';
      let conf = 0;

      if (workerReady && workerRef.current) {
        const result = await workerRef.current.recognize(processed);
        text = result.data.text;
        conf = Math.round(result.data.confidence);
      } else {
        const result = await Tesseract.recognize(
          processed,
          'eng',
          {
            logger: m => {
              if (m.status === 'recognizing text') {
                setProgress(Math.round(m.progress * 100));
              }
            }
          }
        );
        text = result.data.text;
        conf = Math.round(result.data.confidence);
      }

      setConfidence(conf);
      setOcrText(text);

      const parsed = extractDatesAndDetails(text);

      if (parsed.expDate !== 'N/A') {
        // Expiry date code detected
        if (conf >= 65) {
          handleScanSuccess(parsed);
        } else if (conf >= 40) {
          // Consensus verification
          if (lastDetectedRef.current.date === parsed.expDate) {
            lastDetectedRef.current.count += 1;
            if (lastDetectedRef.current.count >= 2) {
              handleScanSuccess(parsed);
            } else {
              setLoopStatus(`Verifying date code... Hold steady...`);
            }
          } else {
            lastDetectedRef.current = { date: parsed.expDate, count: 1 };
            setLoopStatus(`Validating date code...`);
          }
        } else {
          setLoopStatus(`Low confidence text. Adjust packaging angle.`);
        }
      } else {
        lastDetectedRef.current = { date: null, count: 0 };
        setLoopStatus('Align date code inside green guide...');
      }

    } catch (err) {
      console.error('Auto OCR fail:', err);
    } finally {
      isScanningRef.current = false;
      setProgress(0);
      setTimeout(runScanIteration, 350);
    }
  };

  const handleScanSuccess = (parsed) => {
    playScanBeep();
    setSuccessFlash(true);
    setTimeout(() => setSuccessFlash(false), 800);
    
    lastDetectedRef.current = { date: null, count: 0 };

    if (scanMode === 'auto-save') {
      const expiryState = getExpiryStatus(parsed.expDate);
      const newHistoryItem = {
        timestamp: new Date().toLocaleString(),
        timestamp_raw: Date.now(),
        productName: parsed.productName || 'Unknown SKU',
        batchNumber: parsed.batchNumber || 'N/A',
        mfgDate: parsed.mfgDate || 'N/A',
        expDate: parsed.expDate || 'N/A',
        mrp: parsed.mrp || 'N/A',
        shelfLife: parsed.shelfLife || 'N/A',
        status: expiryState.status
      };

      if (isFirebaseEnabled) {
        addDoc(collection(db, "zepto_intake_ledger"), newHistoryItem).catch(err => {
          console.error("Firestore auto-save failure:", err);
        });
      } else {
        setHistory(prev => [{ id: Date.now(), ...newHistoryItem }, ...prev]);
      }

      setToast({
        show: true,
        message: `Auto-Intake Complete: ${newHistoryItem.productName} (Batch: ${newHistoryItem.batchNumber}) saved! Status: ${expiryState.label}.`,
        type: expiryState.status
      });

      // Cool-down scanning loop for 2.5 seconds
      scanPausedUntilRef.current = Date.now() + 2500;
    } else {
      // Review Mode: pause loop and show confirmation form
      isLoopActiveRef.current = false;
      setVerificationData(parsed);
      setLoopStatus('Date found! Review details and confirm below.');
    }
  };

  // Camera stream control
  const startCamera = () => {
    setShowCamera(true);
    setCameraError('');
    setVerificationData(null);
    setProcessedPreview(null);
  };

  const stopCamera = () => {
    stopScanLoop();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  // Camera initialization and stream lifecycle setup
  useEffect(() => {
    let activeStream = null;
    if (showCamera) {
      setCameraError('');
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      }).then(stream => {
        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          streamRef.current = stream;
          
          // Force play stream to bypass Chrome constraints
          videoRef.current.play().catch(playErr => {
            console.warn('Camera stream autoplay blocked, forcing play...', playErr);
          });
        }
      }).catch(err => {
        console.error('Camera Access Error:', err);
        setCameraError('Permission denied or camera not available. Please ensure camera permissions are active.');
      });
    } else {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }
    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [showCamera]);

  // Auto-scanning loop hooks
  useEffect(() => {
    if (showCamera) {
      startScanLoop();
    } else {
      stopScanLoop();
    }
    return () => {
      stopScanLoop();
    };
  }, [showCamera]);

  // Intake Approval from manual form
  const handleApproveToInventory = () => {
    if (!verificationData) return;

    const expiryState = getExpiryStatus(verificationData.expDate);
    const newHistoryItem = {
      timestamp: new Date().toLocaleString(),
      timestamp_raw: Date.now(),
      productName: verificationData.productName || 'Unknown SKU',
      batchNumber: verificationData.batchNumber || 'N/A',
      mfgDate: verificationData.mfgDate || 'N/A',
      expDate: verificationData.expDate || 'N/A',
      mrp: verificationData.mrp || 'N/A',
      shelfLife: verificationData.shelfLife || 'N/A',
      status: expiryState.status
    };

    if (isFirebaseEnabled) {
      addDoc(collection(db, "zepto_intake_ledger"), newHistoryItem).catch(err => {
        console.error("Firestore manual confirm failure:", err);
      });
    } else {
      setHistory(prev => [{ id: Date.now(), ...newHistoryItem }, ...prev]);
    }

    setToast({
      show: true,
      message: `Intake Complete: ${newHistoryItem.productName} added! Shelf life: ${expiryState.label}.`,
      type: expiryState.status
    });

    setVerificationData(null);
    setProcessedPreview(null);
    setImage(null);

    // Resume loop if camera is still open
    if (showCamera) {
      isLoopActiveRef.current = true;
      runScanIteration();
    }
  };

  const handleDiscardScan = () => {
    setVerificationData(null);
    setProcessedPreview(null);
    setImage(null);

    if (showCamera) {
      isLoopActiveRef.current = true;
      runScanIteration();
    }
  };

  // Database Tab Actions
  const handleDeleteItem = (id) => {
    if (window.confirm("Are you sure you want to remove this stock record from the intake database?")) {
      if (isFirebaseEnabled) {
        deleteDoc(doc(db, "zepto_intake_ledger", id)).catch(err => {
          console.error("Firestore deleteDoc error:", err);
        });
      } else {
        setHistory(prev => prev.filter(item => item.id !== id));
      }
    }
  };

  const handleClearDatabase = async () => {
    if (window.confirm("CRITICAL WARNING: You are clearing the ENTIRE warehouse intake database. This action cannot be undone. Do you proceed?")) {
      if (isFirebaseEnabled) {
        try {
          setLoopStatus('Clearing shared database...');
          const promises = history.map(item => deleteDoc(doc(db, "zepto_intake_ledger", item.id)));
          await Promise.all(promises);
          setToast({
            show: true,
            message: "Shared warehouse database cleared successfully.",
            type: "info"
          });
        } catch (err) {
          console.error("Clear database failed:", err);
        } finally {
          setLoopStatus('Align label printed code in guide...');
        }
      } else {
        setHistory([]);
      }
    }
  };

  const handleExportCSV = () => {
    if (history.length === 0) {
      alert("No data available to export.");
      return;
    }
    const headers = ['SKU Name', 'Batch Number', 'Mfg Date', 'Expiry Date', 'MRP', 'Shelf Life', 'Date Intake Scanned', 'Expiry Status'];
    const rows = history.map(item => [
      item.productName,
      item.batchNumber,
      item.mfgDate,
      item.expDate,
      item.mrp,
      item.shelfLife,
      item.timestamp,
      item.status
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `zepto_warehouse_intake_log_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter history records
  const filteredHistory = history.filter(item => {
    const matchesSearch = 
      item.productName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      item.batchNumber.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const currentExpiryState = verificationData ? getExpiryStatus(verificationData.expDate) : null;

  return (
    <div className="page-container animate-fade-in-up">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title flex items-center gap-sm">
            <ScanLine className="text-cyan animate-pulse" /> Production LaserOCR Scanner
          </h1>
          <p className="page-subtitle">
            Professional zero-capture continuous scan station built for high-throughput Zepto warehouse stock intake operations.
          </p>
        </div>
        <div className="flex items-center gap-sm">
          {isFirebaseEnabled ? (
            <span className="badge badge-success flex items-center gap-xs">
              <Database size={12} /> Firebase Sync Active
            </span>
          ) : (
            <span className="badge badge-warning flex items-center gap-xs">
              <AlertTriangle size={12} /> Local Cache Mode
            </span>
          )}
        </div>
      </div>


      {/* Tabs Layout Navigation */}
      <div className="tab-navigation flex gap-md mb-lg border-b border-subtle">
        <button 
          className={`tab-btn pb-sm font-semibold text-sm flex items-center gap-xs ${activeTab === 'scan' ? 'active text-cyan border-b-2 border-cyan' : 'text-muted'}`}
          onClick={() => setActiveTab('scan')}
        >
          <Video size={16} /> Scan Station
        </button>
        <button 
          className={`tab-btn pb-sm font-semibold text-sm flex items-center gap-xs ${activeTab === 'database' ? 'active text-cyan border-b-2 border-cyan' : 'text-muted'}`}
          onClick={() => setActiveTab('database')}
        >
          <Database size={16} /> Intake Database ({history.length})
        </button>
      </div>

      {/* TAB 1: SCAN STATION */}
      {activeTab === 'scan' && (
        <div className="laser-ocr-layout">
          {/* LEFT PANEL: Live Viewfinder / Image Selection */}
          <div className="scanner-panel">
            <div className="glass-card">
              <div className="flex justify-between items-center mb-md">
                <h3 className="flex items-center gap-sm">
                  <ScanLine className="text-cyan" /> Scan Viewport
                </h3>
                
                {/* Auto scan toggles for camera mode */}
                {showCamera && (
                  <div className="flex items-center gap-sm bg-secondary px-sm py-xs rounded border border-subtle">
                    <span className="text-xxs font-bold text-muted uppercase">Intake Flow:</span>
                    <button 
                      className={`btn btn-xs ${scanMode === 'auto-save' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setScanMode('auto-save')}
                    >
                      Auto-Save
                    </button>
                    <button 
                      className={`btn btn-xs ${scanMode === 'review' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setScanMode('review')}
                    >
                      Review
                    </button>
                  </div>
                )}
              </div>

              {/* Webcam Viewport */}
              <div className={`camera-viewport relative ${successFlash ? 'success-flash' : ''}`} style={{ display: showCamera ? 'block' : 'none' }}>
                <video ref={videoRef} autoPlay playsInline muted className="w-full rounded-md border border-subtle" />
                
                {/* view finder Guide bounds */}
                <div className="camera-viewfinder-overlay absolute border-2 border-dashed border-cyan rounded-md pointer-events-none" style={{ top: '30%', bottom: '30%', left: '15%', right: '15%' }}>
                  <div className={`absolute inset-0 transition-colors ${successFlash ? 'bg-green-glow' : 'bg-cyan-dim opacity-10'}`} />
                  <div className="absolute top-2 left-2 text-xxs font-bold text-cyan bg-black-dim px-xs rounded">ALIGN DATE CODE HERE</div>
                </div>

                {cameraError ? (
                  <div className="camera-error-overlay flex flex-col items-center justify-center p-lg">
                    <AlertTriangle className="text-red mb-sm" size={32} />
                    <p className="text-center text-sm">{cameraError}</p>
                    <button className="btn btn-secondary mt-md" onClick={stopCamera}>Close Camera</button>
                  </div>
                ) : (
                  <div className="camera-controls flex justify-between items-center p-md absolute w-full bottom-0 left-0 bg-gradient-to-t">
                    <span className="text-xxs font-semibold bg-black-dim px-sm py-xs rounded text-cyan border border-cyan-dim truncate max-w-xs animate-pulse">
                      {loopStatus}
                    </span>
                    <button className="btn btn-danger btn-sm" onClick={stopCamera}>Close Camera</button>
                  </div>
                )}
              </div>

              {/* Image Upload Area */}
              {!showCamera && (
                image ? (
                  <div className="image-preview-container flex flex-col">
                    <div className="image-crop-box-container relative overflow-hidden" ref={uploadImageRef ? { current: uploadImageRef.current?.parentElement } : null}>
                      <img 
                        ref={uploadImageRef}
                        src={image} 
                        alt="Scanned packaging label" 
                        className="preview-image max-w-full block" 
                        draggable="false"
                      />
                      
                      {!isScanning && !verificationData && (
                        <div 
                          className="crop-box absolute border-2 border-cyan cursor-move shadow-glow-cyan"
                          style={{
                            left: `${cropBox.x}%`,
                            top: `${cropBox.y}%`,
                            width: `${cropBox.w}%`,
                            height: `${cropBox.h}%`
                          }}
                          onMouseDown={(e) => handleMouseDown(e, 'move')}
                        >
                          <div className="absolute inset-0 border border-dashed border-cyan opacity-40 pointer-events-none" />
                          <div className="crop-handle nw absolute w-3 h-3 bg-cyan rounded-full -top-1 -left-1 cursor-nwse-resize" onMouseDown={(e) => handleMouseDown(e, 'nw')} />
                          <div className="crop-handle ne absolute w-3 h-3 bg-cyan rounded-full -top-1 -right-1 cursor-nesw-resize" onMouseDown={(e) => handleMouseDown(e, 'ne')} />
                          <div className="crop-handle sw absolute w-3 h-3 bg-cyan rounded-full -bottom-1 -left-1 cursor-nesw-resize" onMouseDown={(e) => handleMouseDown(e, 'sw')} />
                          <div className="crop-handle se absolute w-3 h-3 bg-cyan rounded-full -bottom-1 -right-1 cursor-nwse-resize" onMouseDown={(e) => handleMouseDown(e, 'se')} />
                          <span className="absolute top-1 left-2 text-xxs font-bold text-cyan bg-black-dim px-xs rounded">SCAN AREA</span>
                        </div>
                      )}
                      
                      {isScanning && <div className="laser-scan-line" />}
                    </div>

                    {!isScanning && !verificationData && (
                      <div className="crop-controls p-md bg-secondary border-t border-subtle flex flex-col gap-sm">
                        <div className="flex items-center gap-xs text-xs font-semibold text-muted mb-xs">
                          <Sliders size={14} className="text-cyan" /> Viewfinder Bounding Box
                        </div>
                        <div className="grid-2">
                          <div className="flex flex-col gap-xs">
                            <label className="text-xxs text-muted">X Position ({Math.round(cropBox.x)}%)</label>
                            <input 
                              type="range" 
                              min="0" 
                              max={100 - cropBox.w} 
                              value={cropBox.x} 
                              onChange={(e) => setCropBox(prev => ({ ...prev, x: parseInt(e.target.value, 10) }))} 
                              className="slider-input" 
                            />
                          </div>
                          <div className="flex flex-col gap-xs">
                            <label className="text-xxs text-muted">Y Position ({Math.round(cropBox.y)}%)</label>
                            <input 
                              type="range" 
                              min="0" 
                              max={100 - cropBox.h} 
                              value={cropBox.y} 
                              onChange={(e) => setCropBox(prev => ({ ...prev, y: parseInt(e.target.value, 10) }))} 
                              className="slider-input" 
                            />
                          </div>
                          <div className="flex flex-col gap-xs">
                            <label className="text-xxs text-muted">Width ({Math.round(cropBox.w)}%)</label>
                            <input 
                              type="range" 
                              min="10" 
                              max={100 - cropBox.x} 
                              value={cropBox.w} 
                              onChange={(e) => setCropBox(prev => ({ ...prev, w: parseInt(e.target.value, 10) }))} 
                              className="slider-input" 
                            />
                          </div>
                          <div className="flex flex-col gap-xs">
                            <label className="text-xxs text-muted">Height ({Math.round(cropBox.h)}%)</label>
                            <input 
                              type="range" 
                              min="10" 
                              max={100 - cropBox.y} 
                              value={cropBox.h} 
                              onChange={(e) => setCropBox(prev => ({ ...prev, h: parseInt(e.target.value, 10) }))} 
                              className="slider-input" 
                            />
                          </div>
                        </div>
                        <div className="flex gap-sm justify-end mt-sm">
                          <button className="btn btn-secondary btn-sm" onClick={() => { setImage(null); setProcessedPreview(null); }} disabled={isScanning}>
                            Clear Image
                          </button>
                          <button className="btn btn-primary btn-sm flex items-center gap-xs" onClick={runCropAndScan} disabled={isScanning}>
                            <ScanLine size={14} /> Scan Bounding Box
                          </button>
                        </div>
                      </div>
                    )}

                    {verificationData && (
                      <div className="preview-actions p-sm flex gap-sm justify-end">
                        <button className="btn btn-secondary btn-sm" onClick={() => { setImage(null); setVerificationData(null); setProcessedPreview(null); }}>
                          Clear
                        </button>
                        <button className="btn btn-primary btn-sm flex items-center gap-xs" onClick={runCropAndScan}>
                          <RefreshCw size={14} /> Rescan Selection
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div 
                    className={`ocr-upload-zone ${dragActive ? 'drag-over' : ''}`}
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                  >
                    <div className="upload-icon-wrapper">
                      <Upload size={32} />
                    </div>
                    <div className="upload-title">Upload Stock Packaging Image</div>
                    <div className="upload-subtitle">Drag and drop package photo here, or click to browse</div>
                    <div className="upload-formats">Optimized for fast-paced warehouse barcode and batch labeling</div>
                    <div className="upload-actions">
                      <button className="btn btn-primary btn-sm flex items-center gap-xs" onClick={startCamera}>
                        <Camera size={14} /> Activate Auto-Scanner
                      </button>
                    </div>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageChange} 
                      className="upload-file-input" 
                    />
                  </div>
                )
              )}

              {/* Progress bar for static image ocr */}
              {isScanning && (
                <div className="scanning-progress-container mt-md">
                  <div className="flex justify-between items-center mb-xs">
                    <span className="text-xs text-muted font-semibold animate-pulse">Analyzing frame characters...</span>
                    <span className="text-xs text-cyan text-mono font-bold">{progress}%</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${progress}%` }}></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Scanned details / Manual overrides */}
          <div className="results-panel">
            <div className="glass-card h-full flex flex-col">
              <h3 className="mb-md flex items-center gap-sm">
                <FileText className="text-violet" /> Verification Console
              </h3>

              {!image ? (
                <div className="empty-state flex-1 flex flex-col justify-center">
                  <Info size={40} className="mb-md text-muted" />
                  <h3>Scan Station Idle</h3>
                  <p className="text-muted text-sm max-w-xs">
                    Activate the auto-scanner or upload an image and frame the expiry information to start.
                  </p>
                </div>
              ) : isScanning ? (
                <div className="flex-1 flex items-center justify-center">
                  <LoadingSpinner message="Decoding character code segments..." size="lg" />
                </div>
              ) : verificationData ? (
                <div className="ocr-results stagger-children flex-1 flex flex-col gap-md">
                  
                  {/* Status header */}
                  <div className="result-header-box p-md rounded-md flex justify-between items-center">
                    <div className="flex flex-col">
                      <span className="text-xs text-muted uppercase tracking-wider">Identified SKU</span>
                      <span className="text-md font-bold mt-xs truncate max-w-xs">{verificationData.productName}</span>
                    </div>
                    <span className={`badge ${currentExpiryState?.cls} badge-lg`}>
                      {currentExpiryState?.status === 'fresh' && <CheckCircle size={12} className="mr-xs" />}
                      {currentExpiryState?.status === 'expiring' && <Clock size={12} className="mr-xs" />}
                      {currentExpiryState?.status === 'expired' && <XCircle size={12} className="mr-xs" />}
                      {currentExpiryState?.label}
                    </span>
                  </div>

                  {/* Fields verification form */}
                  <div className="text-xs font-bold text-muted uppercase tracking-wider">Inspect Scanned Product</div>
                  <div className="grid-2">
                    <div className="input-group">
                      <label className="text-xs text-muted">SKU Name</label>
                      <input 
                        type="text" 
                        value={verificationData.productName} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, productName: e.target.value }))}
                        className="form-input text-sm font-semibold"
                      />
                    </div>
                    <div className="input-group">
                      <label className="text-xs text-muted">Batch / Lot No.</label>
                      <input 
                        type="text" 
                        value={verificationData.batchNumber} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, batchNumber: e.target.value }))}
                        className="form-input text-sm text-mono font-semibold"
                      />
                    </div>
                    <div className="input-group">
                      <label className="text-xs text-muted">Manufacturing Date</label>
                      <input 
                        type="date" 
                        value={verificationData.mfgDate !== 'N/A' ? verificationData.mfgDate : ''} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, mfgDate: e.target.value || 'N/A' }))}
                        className="form-input text-sm text-mono"
                      />
                    </div>
                    <div className="input-group">
                      <label className="text-xs text-muted">Expiration Date</label>
                      <input 
                        type="date" 
                        value={verificationData.expDate !== 'N/A' ? verificationData.expDate : ''} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, expDate: e.target.value || 'N/A' }))}
                        className="form-input text-sm text-mono"
                      />
                    </div>
                    <div className="input-group">
                      <label className="text-xs text-muted">MRP (Price)</label>
                      <input 
                        type="text" 
                        value={verificationData.mrp} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, mrp: e.target.value }))}
                        className="form-input text-sm font-semibold"
                      />
                    </div>
                    <div className="input-group">
                      <label className="text-xs text-muted">Shelf Life</label>
                      <input 
                        type="text" 
                        value={verificationData.shelfLife} 
                        onChange={(e) => setVerificationData(prev => ({ ...prev, shelfLife: e.target.value }))}
                        className="form-input text-sm"
                      />
                    </div>
                  </div>

                  {/* Warning Alerts */}
                  {currentExpiryState && currentExpiryState.status !== 'unknown' && (
                    <div className={`p-sm rounded-md border ${
                      currentExpiryState.status === 'expired' ? 'bg-red-dim text-red border-red' : 
                      currentExpiryState.status === 'expiring' ? 'bg-amber-dim text-amber border-amber' : 
                      'bg-cyan-dim text-cyan border-cyan'
                    } flex items-start gap-sm`}>
                      <AlertCircle size={16} className="mt-xs flex-shrink-0" />
                      <div>
                        <p className="text-xs font-semibold">
                          {currentExpiryState.status === 'expired' 
                            ? `EXPIRED: Item was expired ${Math.abs(currentExpiryState.days)} days ago! Immediate disposal required.` 
                            : currentExpiryState.status === 'expiring' 
                            ? `EXPIRING SOON: Shelf life has only ${currentExpiryState.days} days remaining. Push stock immediately.` 
                            : `FRESH STOCK: Shelf life has ${currentExpiryState.days} days remaining.`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Confidence and ROI Filter frames */}
                  <div className="flex gap-md mt-sm">
                    <div className="confidence-meter p-sm rounded bg-secondary border border-subtle flex-1">
                      <div className="flex justify-between items-center mb-xs">
                        <span className="text-xs text-muted">OCR confidence</span>
                        <span className="text-xs font-bold text-mono" style={{ color: confidence > 75 ? 'var(--accent-cyan)' : confidence > 50 ? 'var(--accent-amber)' : 'var(--accent-red)' }}>{confidence}%</span>
                      </div>
                      <div className="progress-bar">
                        <div 
                          className="progress-fill" 
                          style={{ 
                            width: `${confidence}%`,
                            background: confidence > 75 ? 'var(--accent-cyan)' : confidence > 50 ? 'var(--accent-amber)' : 'var(--accent-red)' 
                          }}
                        ></div>
                      </div>
                    </div>

                    {processedPreview && (
                      <div className="p-xs rounded bg-secondary border border-subtle flex items-center justify-center flex-shrink-0" style={{ width: '80px' }}>
                        <div className="text-center">
                          <span className="text-xxs text-muted block mb-xs">ROI Frame</span>
                          <img src={processedPreview} alt="ROI Filter" className="w-16 h-8 object-cover rounded border border-subtle filter contrast-125 saturate-0" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Form Submission Actions */}
                  <div className="flex gap-md mt-sm">
                    <button className="btn btn-secondary flex-1" onClick={handleDiscardScan}>
                      Discard Scanned Frame
                    </button>
                    <button className="btn btn-primary flex-1 flex items-center justify-center gap-xs" onClick={handleApproveToInventory}>
                      <Database size={14} /> Confirm Stock Intake
                    </button>
                  </div>

                  {/* View raw text details */}
                  <details className="raw-text-dropdown bg-secondary border border-subtle rounded-md">
                    <summary className="p-sm text-xs font-semibold cursor-pointer flex justify-between items-center">
                      <span>View Raw OCR String</span>
                      <ChevronRight size={14} className="dropdown-arrow" />
                    </summary>
                    <pre className="p-sm text-xs text-mono overflow-auto max-h-24 border-t border-subtle bg-primary">
                      {ocrText || "No text extracted."}
                    </pre>
                  </details>
                </div>
              ) : (
                <div className="empty-state flex-1 flex flex-col justify-center">
                  <ScanLine size={40} className="mb-md text-muted animate-pulse" />
                  <h3>Continuous Scanner Active</h3>
                  <p className="text-muted text-sm max-w-xs">
                    {showCamera ? (
                      scanMode === 'auto-save' ? (
                        <span className="text-cyan font-semibold">Place a product in front of the camera. Expiry dates will be automatically detected and saved.</span>
                      ) : (
                        <span>Align the date code in the camera frame. The system will detect it and prompt for manual review.</span>
                      )
                    ) : (
                      <span>Select an image or open the webcam to begin scanning.</span>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTAKE DATABASE */}
      {activeTab === 'database' && (
        <div className="glass-card no-hover animate-fade-in-up">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-md mb-lg border-b border-subtle pb-md">
            <div>
              <h3 className="flex items-center gap-sm text-lg font-bold">
                <Database className="text-cyan" /> Verified Intake Log
              </h3>
              <p className="text-xs text-muted mt-xs">
                {isFirebaseEnabled 
                  ? "Real-time synchronized warehouse inventory stock ledger connected to shared cloud Firestore." 
                  : "Standalone warehouse inventory stock ledger stored in browser local cache."}
              </p>

            </div>
            
            {/* Database actions */}
            <div className="flex gap-sm">
              <button className="btn btn-secondary btn-sm flex items-center gap-xs" onClick={handleExportCSV}>
                <Download size={14} /> Export to CSV
              </button>
              <button className="btn btn-danger btn-sm flex items-center gap-xs" onClick={handleClearDatabase} disabled={history.length === 0}>
                <Trash2 size={14} /> Clear Database
              </button>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row gap-md mb-lg items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-sm top-1/2 transform -translate-y-1/2 text-muted" size={16} />
              <input 
                type="text" 
                placeholder="Search SKU or Batch..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-input pl-xl text-sm"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            <div className="flex items-center gap-sm w-full sm:w-auto justify-end">
              <span className="text-xs font-semibold text-muted flex items-center gap-xs"><Filter size={14} /> Expiry Filter:</span>
              <select 
                value={statusFilter} 
                onChange={(e) => setStatusFilter(e.target.value)}
                className="form-input text-xs"
                style={{ width: '130px', padding: '6px 10px' }}
              >
                <option value="all">All Records</option>
                <option value="fresh">Fresh / Safe</option>
                <option value="expiring">Expiring Soon</option>
                <option value="expired">Expired</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
          </div>

          {/* Intake stock table */}
          <div className="database-table-wrapper overflow-x-auto rounded border border-subtle">
            <table className="database-table w-full text-left border-collapse">
              <thead>
                <tr className="bg-secondary border-b border-subtle text-xs text-muted font-bold">
                  <th className="p-md">SKU Designation</th>
                  <th className="p-md">Batch No.</th>
                  <th className="p-md">Mfg. Date</th>
                  <th className="p-md">Expiry Date</th>
                  <th className="p-md">MRP</th>
                  <th className="p-md">Shelf Life</th>
                  <th className="p-md">Intake Time</th>
                  <th className="p-md text-center">Status</th>
                  <th className="p-md text-center">Action</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {filteredHistory.length > 0 ? (
                  filteredHistory.map(item => (
                    <tr key={item.id} className="border-b border-subtle hover:bg-secondary transition-colors">
                      <td className="p-md font-semibold text-primary">{item.productName}</td>
                      <td className="p-md text-mono text-xs">{item.batchNumber}</td>
                      <td className="p-md text-mono text-xs">{item.mfgDate}</td>
                      <td className="p-md text-mono text-xs">{item.expDate}</td>
                      <td className="p-md font-medium text-cyan">{item.mrp}</td>
                      <td className="p-md text-xs">{item.shelfLife}</td>
                      <td className="p-md text-xs text-muted">{item.timestamp}</td>
                      <td className="p-md text-center">
                        <span className={`badge ${getExpiryStatus(item.expDate).cls} badge-sm`}>
                          {getExpiryStatus(item.expDate).label}
                        </span>
                      </td>
                      <td className="p-md text-center">
                        <button 
                          className="btn btn-icon text-red hover:bg-red-dim p-xs rounded"
                          onClick={() => handleDeleteItem(item.id)}
                          title="Delete Intake Record"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="9" className="p-xl text-center text-muted">
                      No stock intake records matching search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Toast Alerts Overlay */}
      {toast.show && (
        <div className={`ocr-toast fixed bottom-md right-md p-md rounded-md border shadow-lg z-50 animate-slide-in flex items-center gap-sm ${
          toast.type === 'fresh' ? 'bg-green-dim border-green text-green' :
          toast.type === 'expiring' ? 'bg-amber-dim border-amber text-amber' :
          toast.type === 'expired' ? 'bg-red-dim border-red text-red' : 'bg-cyan-dim border-cyan text-cyan'
        }`} style={{ position: 'fixed', bottom: '24px', right: '24px', animation: 'fadeInUp 0.3s ease-out' }}>
          {toast.type === 'fresh' && <CheckCircle size={18} />}
          {toast.type === 'expiring' && <Clock size={18} />}
          {toast.type === 'expired' && <AlertTriangle size={18} />}
          {toast.type === 'unknown' && <Info size={18} />}
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
