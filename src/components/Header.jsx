import { useLocation } from 'react-router-dom';
import { Bell, Search, User } from 'lucide-react';
import { useState, useEffect } from 'react';
import './Header.css';

const pageTitles = {
  '/': 'Welcome',
  '/dashboard': 'Dashboard',
  '/laser-ocr': 'LaserOCR Scanner',
  '/quality-grading': 'Quality Grading',
  '/environment': 'Environment Monitor',
  '/spoilage': 'Spoilage Prediction',
  '/contamination': 'Contamination Detection',
  '/analytics': 'Analytics & Reports',
};

export default function Header() {
  const location = useLocation();
  const [notifications] = useState(3);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const title = pageTitles[location.pathname] || 'FreshGuard AI';

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="header-title">{title}</h1>
      </div>

      <div className="header-right">
        <div className="header-time text-mono">
          {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </div>

        <div className="header-search">
          <Search size={16} />
          <input type="text" placeholder="Search modules..." />
        </div>

        <button className="header-notification">
          <Bell size={18} />
          {notifications > 0 && (
            <span className="notification-badge">{notifications}</span>
          )}
        </button>

        <div className="header-profile">
          <div className="profile-avatar">
            <User size={16} />
          </div>
        </div>
      </div>
    </header>
  );
}
