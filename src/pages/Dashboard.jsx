import { Link } from 'react-router-dom';
import {
  ScanLine,
  Award,
  AlertTriangle,
  Leaf,
  Activity,
  Thermometer,
  Droplets,
  Clock,
  ShieldAlert,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Star,
  Package,
  LayoutDashboard,
  Zap,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import StatCard from '../components/StatCard';
import './Dashboard.css';

/* ── Static data ───────────────────────────────────── */

const zones = [
  { name: 'Cold Storage A', status: 'online', temp: '2.4°C', humidity: '89%' },
  { name: 'Processing Unit', status: 'online', temp: '18.1°C', humidity: '52%' },
  { name: 'Loading Dock', status: 'warning', temp: '24.7°C', humidity: '63%' },
  { name: 'Warehouse B', status: 'online', temp: '15.3°C', humidity: '45%' },
];

const activityEvents = [
  { id: 1, icon: ScanLine, text: 'Product scanned — Batch #2847', time: '2 min ago', color: 'cyan' },
  { id: 2, icon: AlertTriangle, text: 'Temperature alert — Cold Storage', time: '5 min ago', color: 'amber' },
  { id: 3, icon: Star, text: 'Quality grade: A — Fresh Produce', time: '12 min ago', color: 'violet' },
  { id: 4, icon: Package, text: 'Shipment received — Order #1092', time: '18 min ago', color: 'blue' },
  { id: 5, icon: ShieldAlert, text: 'Contamination clear — Zone 3', time: '25 min ago', color: 'cyan' },
  { id: 6, icon: XCircle, text: 'Expiry flagged — Dairy Lot #443', time: '31 min ago', color: 'red' },
  { id: 7, icon: CheckCircle2, text: 'Calibration complete — Sensor 7', time: '44 min ago', color: 'cyan' },
  { id: 8, icon: Zap, text: 'AI model updated — Spoilage v2.4', time: '1 hr ago', color: 'violet' },
];

const modules = [
  {
    path: '/laser-ocr',
    icon: ScanLine,
    title: 'LaserOCR',
    desc: 'Scan labels & extract data with AI-powered OCR',
    gradient: 'var(--gradient-primary)',
  },
  {
    path: '/quality-grading',
    icon: Award,
    title: 'Quality Grading',
    desc: 'AI visual inspection and produce quality scoring',
    gradient: 'var(--gradient-ai)',
  },
  {
    path: '/environment',
    icon: Thermometer,
    title: 'Environment',
    desc: 'Real-time temperature & humidity monitoring',
    gradient: 'var(--gradient-cool)',
  },
  {
    path: '/spoilage',
    icon: Clock,
    title: 'Spoilage AI',
    desc: 'Predictive shelf-life and freshness estimation',
    gradient: 'var(--gradient-warning)',
  },
  {
    path: '/contamination',
    icon: ShieldAlert,
    title: 'Contamination',
    desc: 'Surface contamination detection & alerts',
    gradient: 'var(--gradient-danger)',
  },
  {
    path: '/analytics',
    icon: BarChart3,
    title: 'Analytics',
    desc: 'Reports, trends, and operational insights',
    gradient: 'var(--gradient-primary)',
  },
];

const weeklyData = [
  { day: 'Mon', scans: 150 },
  { day: 'Tue', scans: 230 },
  { day: 'Wed', scans: 180 },
  { day: 'Thu', scans: 290 },
  { day: 'Fri', scans: 245 },
  { day: 'Sat', scans: 310 },
  { day: 'Sun', scans: 275 },
];

const alertDistribution = [
  { name: 'Temperature', value: 35, color: '#ef4444' },
  { name: 'Quality', value: 25, color: '#8b5cf6' },
  { name: 'Contamination', value: 15, color: '#3b82f6' },
  { name: 'Expiry', value: 25, color: '#fbbf24' },
];

/* ── Custom Recharts Tooltip ───────────────────────── */

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip">
      <p className="label">{label}</p>
      <p className="value">{payload[0].value} scans</p>
    </div>
  );
}

/* ── Helpers ───────────────────────────────────────── */

function formatDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/* ── Dashboard Component ──────────────────────────── */

export default function Dashboard() {
  return (
    <div className="page-container">
      {/* Header */}
      <header className="page-header dash-header">
        <div>
          <h1 className="page-title">Command Center</h1>
          <p className="page-subtitle">{formatDate()}</p>
        </div>
        <div className="dash-header-badge">
          <Activity size={16} />
          <span>Live</span>
        </div>
      </header>

      {/* Stat Cards */}
      <section className="grid-4 mb-lg stagger-children">
        <StatCard icon={ScanLine}   label="Items Scanned"   value="1,247"  trend={12} trendUp={true}  color="cyan" />
        <StatCard icon={Award}      label="Quality Score"   value="94.2"   trend={3}  trendUp={true}  color="violet" suffix="%" />
        <StatCard icon={AlertTriangle} label="Active Alerts" value="7"     trend={5}  trendUp={false} color="amber" />
        <StatCard icon={Leaf}       label="Waste Prevented" value="342"    trend={18} trendUp={true}  color="cyan" suffix="kg" />
      </section>

      {/* Bento Grid */}
      <section className="bento-grid stagger-children">
        {/* ── System Status (span-2) ──────────────── */}
        <div className="glass-card no-hover span-2 dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">
              <Activity size={18} className="text-cyan" /> System Status
            </h3>
            <span className="badge badge-success">All Systems</span>
          </div>

          <div className="zone-list">
            {zones.map((z) => (
              <div key={z.name} className="zone-row">
                <div className="zone-info">
                  <span className={`status-dot ${z.status}`} />
                  <span className="zone-name">{z.name}</span>
                </div>
                <div className="zone-readings">
                  <span className="zone-reading">
                    <Thermometer size={13} /> {z.temp}
                  </span>
                  <span className="zone-reading">
                    <Droplets size={13} /> {z.humidity}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Activity Feed (span-2) ──────────────── */}
        <div className="glass-card no-hover span-2 dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">
              <Clock size={18} className="text-cyan" /> Activity Feed
            </h3>
            <span className="text-muted" style={{ fontSize: 'var(--font-size-xs)' }}>Last 1 hr</span>
          </div>

          <div className="feed-list">
            {activityEvents.map((e) => (
              <div key={e.id} className={`feed-item feed-border--${e.color}`}>
                <div className={`feed-icon feed-icon--${e.color}`}>
                  <e.icon size={14} />
                </div>
                <div className="feed-body">
                  <span className="feed-text">{e.text}</span>
                  <span className="feed-time">{e.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Module Quick Access (span-full) ─────── */}
        <div className="glass-card no-hover span-full dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">
              <LayoutDashboard size={18} className="text-cyan" /> Module Quick Access
            </h3>
          </div>

          <div className="grid-3 module-grid">
            {modules.map((m) => (
              <Link key={m.path} to={m.path} className="module-card">
                <div className="module-icon" style={{ background: m.gradient }}>
                  <m.icon size={22} />
                </div>
                <div className="module-info">
                  <span className="module-title">{m.title}</span>
                  <span className="module-desc">{m.desc}</span>
                </div>
                <ArrowRight size={18} className="module-arrow" />
              </Link>
            ))}
          </div>
        </div>

        {/* ── Weekly Overview Chart (span-2) ──────── */}
        <div className="glass-card no-hover span-2 dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">
              <BarChart3 size={18} className="text-cyan" /> Weekly Overview
            </h3>
            <span className="badge badge-info">This Week</span>
          </div>

          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <AreaChart data={weeklyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#06d6a0" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#06d6a0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="scans"
                  stroke="#06d6a0"
                  strokeWidth={2.5}
                  fill="url(#scanGrad)"
                  dot={{ r: 4, fill: '#06d6a0', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#06d6a0', stroke: '#0a0e1a', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Alert Distribution Donut (span-2) ───── */}
        <div className="glass-card no-hover span-2 dash-card">
          <div className="dash-card-head">
            <h3 className="dash-card-title">
              <AlertTriangle size={18} className="text-amber" /> Alert Distribution
            </h3>
          </div>

          <div className="donut-wrap">
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height={200} minWidth={0}>
                <PieChart>
                  <Pie
                    data={alertDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={4}
                    dataKey="value"
                    strokeWidth={0}
                  >
                    {alertDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value}%`, name]}
                    contentStyle={{
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--glass-border)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '13px',
                    }}
                    itemStyle={{ color: 'var(--text-primary)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="donut-legend">
              {alertDistribution.map((d) => (
                <div key={d.name} className="legend-item">
                  <span className="legend-dot" style={{ background: d.color }} />
                  <span className="legend-label">{d.name}</span>
                  <span className="legend-value text-mono">{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
