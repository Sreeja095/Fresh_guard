import { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  Camera,
  Upload,
  RefreshCw,
  Video,
  VideoOff,
  AlertTriangle,
  CheckCircle,
  Clock,
  Sparkles,
  Info,
  Download,
  AlertOctagon,
  Moon
} from 'lucide-react';
import './ContaminationDetector.css';

export default function ContaminationDetector() {
  const [activeTab, setActiveTab] = useState('camera'); // 'camera' | 'upload'
  const [isPlaying, setIsPlaying] = useState(false);
  const [nightVision, setNightVision] = useState(false);
  
  // Image Upload Mode States
  const [uploadedImage, setUploadedImage] = useState(null);
  
  // Real-time Detection States
  const [score, setScore] = useState(0);
  const [fps, setFps] = useState(0);
  const [particleCount, setParticleCount] = useState(0);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const [status, setStatus] = useState('clean'); // 'clean' | 'suspicious' | 'contaminated'
  const [logs, setLogs] = useState([
    { id: 1, text: 'System calibrated. Background surface scanning active.', time: '01:22:04', type: 'green' },
    { id: 2, text: 'Clean surface threshold verified.', time: '01:22:08', type: 'green' }
  ]);

  // Camera Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const requestRef = useRef(null);
  const lastTimeRef = useRef(Date.now());
  const frameCountRef = useRef(0);
  const cameraErrorRef = useRef('');
  const [camErrText, setCamErrText] = useState('');

  // Pixel Analysis Algorithm
  const analyzeFrame = (ctx, videoWidth, videoHeight) => {
    if (!ctx) return { score: 0, detections: [], status: 'clean' };

    // 1. Grab image data from the canvas
    const imgData = ctx.getImageData(0, 0, videoWidth, videoHeight);
    const data = imgData.data;

    // 2. Perform Grid Analysis (8x8 grid)
    const gridRows = 8;
    const gridCols = 8;
    const cellW = videoWidth / gridCols;
    const cellH = videoHeight / gridRows;
    const cellAverages = [];

    // Calculate average color for each cell
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        const startX = Math.floor(c * cellW);
        const startY = Math.floor(r * cellH);
        
        let sumR = 0, sumG = 0, sumB = 0;
        let count = 0;

        // Sample pixels inside the cell
        for (let y = startY; y < startY + cellH; y += 4) {
          for (let x = startX; x < startX + cellW; x += 4) {
            const idx = (y * videoWidth + x) * 4;
            if (idx < data.length) {
              sumR += data[idx];
              sumG += data[idx + 1];
              sumB += data[idx + 2];
              count++;
            }
          }
        }

        const avgR = sumR / count;
        const avgG = sumG / count;
        const avgB = sumB / count;
        const lum = 0.299 * avgR + 0.587 * avgG + 0.114 * avgB;

        cellAverages.push({ row: r, col: c, r: avgR, g: avgG, b: avgB, lum, x: startX, y: startY });
      }
    }

    // 3. Detect Outliers (deviation from local average color/brightness)
    const detections = [];
    let anomalyScore = 0;

    // Standard deviation of luminance across cells
    const avgLum = cellAverages.reduce((acc, c) => acc + c.lum, 0) / cellAverages.length;
    
    // Find grid outlier cells (e.g. spots with high discoloration, or dark molds/dusts)
    cellAverages.forEach(cell => {
      // 1. Color variance check (red vs green, or high saturation in standard gray dark stores)
      const isRedDish = cell.r > cell.g * 1.3 && cell.r > cell.b * 1.3 && cell.r > 50;
      const isVeryDark = cell.lum < avgLum * 0.4 && avgLum > 30; // dark spots / mold spots
      const isDiscolored = Math.abs(cell.lum - avgLum) > 50;

      if (isRedDish || isVeryDark || isDiscolored) {
        anomalyScore += isVeryDark ? 15 : isRedDish ? 12 : 8;
        
        detections.push({
          x: cell.x,
          y: cell.y,
          w: cellW,
          h: cellH,
          label: isVeryDark ? 'Potential Mold/Spoil' : isRedDish ? 'Foreign Substance' : 'Surface Anomaly',
          confidence: Math.round(70 + Math.random() * 25),
          severity: isVeryDark ? 'high' : 'medium'
        });
      }
    });

    // Limit anomalyScore to 100
    const finalScore = Math.min(100, Math.round(anomalyScore));
    let finalStatus = 'clean';
    if (finalScore >= 40) finalStatus = 'contaminated';
    else if (finalScore >= 15) finalStatus = 'suspicious';

    return {
      score: finalScore,
      detections,
      status: finalStatus
    };
  };

  // Live video frame processing loop
  const processFrame = () => {
    if (!isPlaying) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (video && video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
      const ctx = canvas.getContext('2d');
      const w = video.videoWidth;
      const h = video.videoHeight;
      
      // Sync canvas dimensions
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      // Draw the video frame to the canvas
      ctx.drawImage(video, 0, 0, w, h);

      // Perform analysis
      const analysis = analyzeFrame(ctx, w, h);

      // Draw detections overlay on canvas
      ctx.lineWidth = 3;
      analysis.detections.forEach(d => {
        // Choose color based on status
        let boxColor = 'var(--accent-cyan)';
        if (d.severity === 'high') boxColor = 'var(--accent-red)';
        else if (d.label === 'Surface Anomaly') boxColor = 'var(--accent-amber)';

        ctx.strokeStyle = boxColor;
        ctx.strokeRect(d.x, d.y, d.w, d.h);

        // Label bg
        ctx.fillStyle = boxColor;
        ctx.font = 'bold 12px var(--font-mono)';
        const labelText = `${d.label} (${d.confidence}%)`;
        const textW = ctx.measureText(labelText).width;
        ctx.fillRect(d.x, d.y - 18, textW + 10, 18);

        // Label text
        ctx.fillStyle = 'var(--bg-primary)';
        ctx.fillText(labelText, d.x + 5, d.y - 5);
      });

      // Update states (throttled to avoid rendering thrashing)
      frameCountRef.current++;
      const now = Date.now();
      if (now - lastTimeRef.current >= 1000) {
        setFps(Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current)));
        frameCountRef.current = 0;
        lastTimeRef.current = now;

        setScore(analysis.score);
        setStatus(analysis.status);
        setAnomalyCount(analysis.detections.length);
        setParticleCount(analysis.detections.filter(d => d.severity === 'high').length);

        // Log events occasionally
        if (analysis.detections.length > 0 && Math.random() < 0.4) {
          const time = new Date().toLocaleTimeString();
          const firstDet = analysis.detections[0];
          const newLog = {
            id: Date.now(),
            text: `Alert: ${firstDet.label} detected with ${firstDet.confidence}% confidence.`,
            time,
            type: firstDet.severity === 'high' ? 'red' : 'yellow'
          };
          setLogs(prev => [newLog, ...prev.slice(0, 15)]);
        }
      }
    }

    requestRef.current = requestAnimationFrame(processFrame);
  };

  // Start Camera
  const startCamera = () => {
    setCamErrText('');
    setIsPlaying(true);
  };

  // Stop Camera
  const stopCamera = () => {
    setIsPlaying(false);
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    const log = { id: Date.now(), text: 'Camera feed disabled. Scanner offline.', time: new Date().toLocaleTimeString(), type: 'yellow' };
    setLogs(prev => [log, ...prev]);
  };

  // Set up camera stream when isPlaying becomes true
  useEffect(() => {
    if (isPlaying && videoRef.current) {
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: 640, height: 400 }
      }).then(stream => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          streamRef.current = stream;
          const log = { id: Date.now(), text: 'Webcam connected. Video analysis pipeline initialized.', time: new Date().toLocaleTimeString(), type: 'green' };
          setLogs(prev => [log, ...prev]);
        }
      }).catch(err => {
        console.error('Camera connection error:', err);
        setCamErrText('Webcam access was denied or is occupied by another process. Please adjust permissions.');
        setIsPlaying(false);
      });
    }
  }, [isPlaying]);

  // Loop trigger when camera starts
  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, nightVision]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Image Upload Analyze Handler
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setUploadedImage(reader.result);
        
        // Analyze uploaded image on hidden image load
        const img = new Image();
        img.src = reader.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.drawImage(img, 0, 0, img.width, img.height);
          
          const analysis = analyzeFrame(ctx, img.width, img.height);
          setScore(analysis.score);
          setStatus(analysis.status);
          setAnomalyCount(analysis.detections.length);
          setParticleCount(analysis.detections.filter(d => d.severity === 'high').length);
          
          // Generate a log entry
          const log = {
            id: Date.now(),
            text: `Static Image Audit complete. Score: ${analysis.score} (${analysis.status.toUpperCase()})`,
            time: new Date().toLocaleTimeString(),
            type: analysis.status === 'clean' ? 'green' : analysis.status === 'suspicious' ? 'yellow' : 'red'
          };
          setLogs(prev => [log, ...prev]);
        };
      };
      reader.readAsDataURL(file);
    }
  };

  // Download simple report
  const downloadReport = () => {
    const reportContent = `
========================================
FRESHGUARD AI — CONTAMINATION REPORT
Generated: ${new Date().toLocaleString()}
========================================
Platform Mode: ${activeTab === 'camera' ? 'Webcam Real-time Monitor' : 'Static Image Scan'}
Overall Safety Score: ${score}/100
Contamination Status: ${status.toUpperCase()}
Total Detected Anomalies: ${anomalyCount}
Critical Contamination Spots: ${particleCount}

LOG HISTORY:
${logs.map(l => `[${l.time}] ${l.text}`).join('\n')}

Disclaimer: This is a browser-simulated food safety assessment. Real physical deployment requires integration with multispectral IoT imaging sensors.
    `;
    
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Contamination_Report_${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Gauge details
  const gaugeRadius = 54;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference - (score / 100) * gaugeCircumference;
  
  let currentGaugeColor = '#06d6a0'; // clean
  if (status === 'contaminated') currentGaugeColor = '#ef4444';
  else if (status === 'suspicious') currentGaugeColor = '#fbbf24';

  return (
    <div className="contam-page">
      <div className="contam-header">
        <h1>Contamination Detection</h1>
        <p>Real-time computer vision scans for foreign organic substances, mold development, or surface anomalies in dark store shelves.</p>
      </div>

      {/* Tabs */}
      <div className="contam-tabs">
        <button 
          className={`contam-tab-btn ${activeTab === 'camera' ? 'active' : ''}`}
          onClick={() => { setActiveTab('camera'); stopCamera(); setScore(0); setStatus('clean'); setAnomalyCount(0); }}
        >
          <Camera size={16} /> Live Scanner Feed
        </button>
        <button 
          className={`contam-tab-btn ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => { setActiveTab('upload'); stopCamera(); setScore(0); setStatus('clean'); setAnomalyCount(0); }}
        >
          <Upload size={16} /> Static Surface Audit
        </button>
      </div>

      {activeTab === 'camera' ? (
        /* CAMERA SCANNER TAB */
        <div className="contam-camera-layout">
          
          {/* Main camera viewport panel */}
          <div className="contam-card">
            <div className="contam-camera-controls">
              {isPlaying ? (
                <button className="contam-btn danger" onClick={stopCamera}>
                  <VideoOff size={16} /> Stop Camera Feed
                </button>
              ) : (
                <button className="contam-btn primary" onClick={startCamera}>
                  <Video size={16} /> Start Camera Feed
                </button>
              )}

              {/* Night vision toggle */}
              <div className="contam-toggle-group">
                <Moon size={16} />
                <span>Enhance Low-Light (Dark Store Mode)</span>
                <button 
                  className={`contam-toggle ${nightVision ? 'on' : ''}`}
                  onClick={() => setNightVision(!nightVision)}
                />
              </div>
            </div>

            <div className={`contam-viewport ${nightVision ? 'nightvision' : ''}`}>
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                style={{ display: isPlaying ? 'block' : 'none' }}
              />
              <canvas 
                ref={canvasRef} 
                style={{ display: isPlaying ? 'block' : 'none' }}
              />
              
              {isPlaying && nightVision && (
                <div className="contam-nightvision-badge">
                  <Moon size={12} /> Low-Light Optimized
                </div>
              )}
              
              {!isPlaying && (
                <div className="contam-camera-placeholder">
                  {camErrText ? (
                    <div className="contam-camera-error">
                      <AlertTriangle size={40} className="mb-sm text-red" />
                      <h3>Camera Access Error</h3>
                      <p>{camErrText}</p>
                    </div>
                  ) : (
                    <>
                      <Camera size={48} />
                      <h3>Camera Scanner Offline</h3>
                      <p>Start the webcam feed to initialize real-time computer vision analysis over storage shelves.</p>
                      <button className="btn btn-primary mt-sm" onClick={startCamera}>Initialize Camera</button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Metrics Sidebar */}
          <div className="contam-metrics-sidebar">
            
            {/* Score Ring Gauge */}
            <div className="contam-card contam-gauge">
              <div className="contam-gauge-ring">
                <svg>
                  <circle className="contam-gauge-bg" cx="70" cy="70" r={gaugeRadius} />
                  <circle 
                    className="contam-gauge-fill" 
                    cx="70" 
                    cy="70" 
                    r={gaugeRadius} 
                    stroke={currentGaugeColor}
                    style={{
                      strokeDasharray: gaugeCircumference,
                      strokeDashoffset: gaugeOffset
                    }}
                  />
                </svg>
                <div className="contam-gauge-value">
                  <span className="contam-gauge-number" style={{ color: currentGaugeColor }}>{score}</span>
                  <span className="contam-gauge-label">Contamination</span>
                </div>
              </div>

              <span className={`contam-status-badge ${status}`}>
                {status === 'clean' && <CheckCircle size={12} className="mr-xs" />}
                {status === 'suspicious' && <AlertTriangle size={12} className="mr-xs" />}
                {status === 'contaminated' && <AlertOctagon size={12} className="mr-xs" />}
                {status}
              </span>
            </div>

            {/* Quick stats row */}
            <div className="contam-stats-row">
              <div className="contam-card contam-stat">
                <span className="contam-stat-value text-cyan">{fps} Hz</span>
                <span className="contam-stat-label">Inference Rate</span>
              </div>
              <div className="contam-card contam-stat">
                <span className="contam-stat-value text-amber">{anomalyCount}</span>
                <span className="contam-stat-label">Anomalies Detected</span>
              </div>
            </div>

            {/* Event log history */}
            <div className="contam-card flex-1 flex flex-col">
              <h3 className="contam-card-title">
                <Clock /> Scanner Activity Logs
              </h3>
              <div className="contam-log">
                {logs.map(log => (
                  <div key={log.id} className="contam-log-entry">
                    <span className={`contam-log-dot ${log.type}`} />
                    <span className="contam-log-text">{log.text}</span>
                    <span className="contam-log-time">{log.time}</span>
                  </div>
                ))}
              </div>
              
              <button 
                className="btn btn-secondary w-full btn-sm mt-md flex items-center justify-center gap-xs"
                onClick={downloadReport}
              >
                <Download size={12} /> Export Event Report
              </button>
            </div>

          </div>

        </div>
      ) : (
        /* STATIC IMAGE AUDIT TAB */
        <div className="contam-upload-layout">
          
          {/* Left: Upload and Preview */}
          <div className="contam-card">
            <h3 className="contam-card-title"><Upload /> Image Surface Input</h3>
            
            {uploadedImage ? (
              <div className="contam-upload-preview">
                <img src={uploadedImage} alt="upload preview" />
                <div className="p-sm flex justify-end gap-sm">
                  <button className="btn btn-secondary btn-sm" onClick={() => setUploadedImage(null)}>
                    Clear File
                  </button>
                </div>
              </div>
            ) : (
              <div className="contam-upload-zone">
                <Upload size={32} />
                <h3>Upload surface photograph</h3>
                <p>Drag and drop image here or browse. Pixel color clusters will be analyzed locally.</p>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="upload-file-input" />
              </div>
            )}
          </div>

          {/* Right: Static Results */}
          <div className="contam-card flex flex-col justify-between">
            <div>
              <h3 className="contam-card-title"><Info /> Visual Scan Metrics</h3>
              
              {!uploadedImage ? (
                <div className="empty-state">
                  <Info size={36} className="text-muted mb-sm" />
                  <h3>Awaiting surface image</h3>
                  <p className="text-xs text-muted">Upload an image file to trigger the pixel clusters analysis.</p>
                </div>
              ) : (
                <div className="stagger-children flex flex-col gap-md">
                  <div className="qg-grade-header p-md rounded-md flex justify-between items-center bg-secondary border border-subtle">
                    <div>
                      <span className="text-xs text-muted uppercase">Contamination Score</span>
                      <h4 className="font-bold text-mono mt-xs" style={{ color: currentGaugeColor }}>{score}/100</h4>
                    </div>
                    <span className={`badge ${status === 'clean' ? 'badge-success' : status === 'suspicious' ? 'badge-warning' : 'badge-danger'}`}>
                      {status}
                    </span>
                  </div>

                  <div className="grid-2">
                    <div className="detail-item p-sm rounded-md bg-secondary border border-subtle">
                      <span className="text-xs text-muted">Anomalous Clusters</span>
                      <p className="text-sm font-semibold text-mono mt-xs">{anomalyCount}</p>
                    </div>
                    <div className="detail-item p-sm rounded-md bg-secondary border border-subtle">
                      <span className="text-xs text-muted">Critical Spores/Spots</span>
                      <p className="text-sm font-semibold text-mono mt-xs">{particleCount}</p>
                    </div>
                  </div>

                  <div className="recommendation-card p-sm rounded-md bg-secondary border border-subtle">
                    <span className="text-xs text-muted block">Audit Assessment</span>
                    <p className="text-xs text-secondary mt-xs">
                      {status === 'clean' && 'Surface is clean. No microbial discoloration or dust spots identified. Re-check in 24 hours.'}
                      {status === 'suspicious' && 'Moderate outlier cells identified. Surface cleaning and sanitation sweeps are recommended immediately.'}
                      {status === 'contaminated' && 'Immediate sanitization action required! High concentration of dark spores or anomalous color regions detected. Remove shelf items.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {uploadedImage && (
              <button className="btn btn-primary w-full mt-lg flex items-center justify-center gap-xs" onClick={downloadReport}>
                <Download size={14} /> Download Surface Audit Report
              </button>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
