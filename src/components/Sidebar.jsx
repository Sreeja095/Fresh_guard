import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanLine,
  Award,
  Thermometer,
  Clock,
  ShieldAlert,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Shield,
  Home,
  Menu,
  X
} from 'lucide-react';
import './Sidebar.css';

const navItems = [
  { path: '/', icon: Home, label: 'Home', exact: true },
  { path: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/laser-ocr', icon: ScanLine, label: 'LaserOCR' },
  { path: '/quality-grading', icon: Award, label: 'Quality Grading' },
  { path: '/environment', icon: Thermometer, label: 'Environment' },
  { path: '/spoilage', icon: Clock, label: 'Spoilage AI' },
  { path: '/contamination', icon: ShieldAlert, label: 'Contamination' },
  { path: '/analytics', icon: BarChart3, label: 'Analytics' },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <>
      {/* Mobile Toggle */}
      <button className="mobile-menu-btn" onClick={() => setMobileOpen(!mobileOpen)}>
        {mobileOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Overlay */}
      {mobileOpen && <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />}

      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="logo-icon">
            <Shield size={24} />
          </div>
          {!collapsed && (
            <div className="logo-text">
              <span className="logo-name">FreshGuard</span>
              <span className="logo-badge">AI</span>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) =>
                `nav-item ${isActive ? 'active' : ''}`
              }
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={20} className="nav-icon" />
              {!collapsed && <span className="nav-label">{item.label}</span>}
              {!collapsed && (
                <span className={`nav-indicator ${location.pathname === item.path ? 'visible' : ''}`} />
              )}
            </NavLink>
          ))}
        </nav>

        {/* Collapse Toggle */}
        <button className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </aside>
    </>
  );
}
