import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import LoadingSpinner from './components/LoadingSpinner';

// Lazy load pages for code splitting
const Landing = lazy(() => import('./pages/Landing'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const LaserOCR = lazy(() => import('./pages/LaserOCR'));
const QualityGrading = lazy(() => import('./pages/QualityGrading'));
const EnvironmentMonitor = lazy(() => import('./pages/EnvironmentMonitor'));
const SpoilagePrediction = lazy(() => import('./pages/SpoilagePrediction'));
const ContaminationDetector = lazy(() => import('./pages/ContaminationDetector'));
const Analytics = lazy(() => import('./pages/Analytics'));

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        <Suspense fallback={
          <div className="page-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
            <LoadingSpinner message="Loading module..." size="lg" />
          </div>
        }>
          {children}
        </Suspense>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing page has its own layout */}
        <Route path="/" element={
          <Suspense fallback={<LoadingSpinner message="Loading..." size="lg" />}>
            <Landing />
          </Suspense>
        } />

        {/* App pages with sidebar + header layout */}
        <Route path="/dashboard" element={<AppLayout><Dashboard /></AppLayout>} />
        <Route path="/laser-ocr" element={<AppLayout><LaserOCR /></AppLayout>} />
        <Route path="/quality-grading" element={<AppLayout><QualityGrading /></AppLayout>} />
        <Route path="/environment" element={<AppLayout><EnvironmentMonitor /></AppLayout>} />
        <Route path="/spoilage" element={<AppLayout><SpoilagePrediction /></AppLayout>} />
        <Route path="/contamination" element={<AppLayout><ContaminationDetector /></AppLayout>} />
        <Route path="/analytics" element={<AppLayout><Analytics /></AppLayout>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
