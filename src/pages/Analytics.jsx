import { useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';
import {
  ScanLine,
  Award,
  ShieldCheck,
  Leaf,
  Calendar,
  Download,
  AlertTriangle,
  FileSpreadsheet,
  Clock,
  TrendingUp,
  Activity,
  Heart,
  ExternalLink
} from 'lucide-react';
import StatCard from '../components/StatCard';
import './Analytics.css';

/* ── Inline Data Generation ────────────────────────── */

const activityData = [
  { day: 'Day 1', scans: 310, alerts: 12 },
  { day: 'Day 2', scans: 330, alerts: 8 },
  { day: 'Day 3', scans: 320, alerts: 15 },
  { day: 'Day 4', scans: 410, alerts: 20 },
  { day: 'Day 5', scans: 390, alerts: 14 },
  { day: 'Day 6', scans: 440, alerts: 9 },
  { day: 'Day 7', scans: 460, alerts: 18 },
  { day: 'Day 8', scans: 380, alerts: 22 },
  { day: 'Day 9', scans: 450, alerts: 11 },
  { day: 'Day 10', scans: 490, alerts: 14 },
  { day: 'Day 11', scans: 520, alerts: 7 },
  { day: 'Day 12', scans: 480, alerts: 19 },
  { day: 'Day 13', scans: 510, alerts: 16 },
  { day: 'Day 14', scans: 530, alerts: 10 },
  { day: 'Day 15', scans: 560, alerts: 25 },
];

const gradeData = [
  { name: 'Grade A', value: 6500, fill: '#06d6a0' },
  { name: 'Grade B', value: 3200, fill: '#3b82f6' },
  { name: 'Grade C', value: 1800, fill: '#fbbf24' },
  { name: 'Rejected', value: 347, fill: '#ef4444' },
];

const moduleUsageData = [
  { name: 'LaserOCR', scans: 4250 },
  { name: 'Quality Grading', scans: 3100 },
  { name: 'Spoilage Prediction', scans: 2840 },
  { name: 'Contamination', scans: 1560 },
  { name: 'Environment', scans: 1200 },
];

const alertTrendsData = [
  { name: 'Mon', Temp: 4, Quality: 8, Contam: 2, Expiry: 6 },
  { name: 'Tue', Temp: 7, Quality: 5, Contam: 3, Expiry: 4 },
  { name: 'Wed', Temp: 5, Quality: 9, Contam: 1, Expiry: 8 },
  { name: 'Thu', Temp: 12, Quality: 6, Contam: 4, Expiry: 5 },
  { name: 'Fri', Temp: 8, Quality: 11, Contam: 2, Expiry: 9 },
  { name: 'Sat', Temp: 3, Quality: 4, Contam: 0, Expiry: 3 },
  { name: 'Sun', Temp: 6, Quality: 7, Contam: 1, Expiry: 4 },
];

const environmentalComplianceData = [
  { name: 'In Compliance', value: 94.2 },
  { name: 'Minor Deviation', value: 4.1 },
  { name: 'Critical Violation', value: 1.7 },
];

const COMPLIANCE_COLORS = ['#06d6a0', '#fbbf24', '#ef4444'];

const sampleReports = [
  { id: 'R-9821', name: 'Cold Storage Compliance Audit', date: '2026-06-18', module: 'Environment', score: '98%', status: 'Complete' },
  { id: 'R-9820', name: 'Fresh Produce Quality Audit', date: '2026-06-18', module: 'Quality Grading', score: '91.2%', status: 'Complete' },
  { id: 'R-9819', name: 'Expiry Risk Mitigation Log', date: '2026-06-17', module: 'Spoilage Prediction', score: '87%', status: 'Complete' },
  { id: 'R-9818', name: 'Microbial Surface Scan B-12', date: '2026-06-17', module: 'Contamination', score: '100% Clean', status: 'Complete' },
  { id: 'R-9817', name: 'Laser Label Ingestion Report', date: '2026-06-16', module: 'LaserOCR', score: '99.2% Conf', status: 'Complete' },
  { id: 'R-9816', name: 'Weekly Spoilage Risk Matrix', date: '2026-06-15', module: 'Spoilage Prediction', score: '94%', status: 'Complete' },
  { id: 'R-9815', name: 'Loading Dock Temp Deviation Log', date: '2026-06-15', module: 'Environment', score: '78% Breach', status: 'Complete' },
  { id: 'R-9814', name: 'Dark Store Sanitization Check', date: '2026-06-14', module: 'Contamination', score: '98.5% Clean', status: 'Complete' },
];

export default function Analytics() {
  const [dateRange, setDateRange] = useState('7d');
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  // CSV Exporter
  const exportCSV = () => {
    const headers = 'Report ID,Report Name,Date,Module,Score,Status\n';
    const rows = sampleReports.map(r => `${r.id},"${r.name}",${r.date},${r.module},${r.score},${r.status}`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FreshGuard_Platform_Analytics_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Platform audit logs exported as CSV.');
  };

  return (
    <div className="page-container an-layout">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-sm px-md rounded-md bg-cyan border border-cyan text-bg-primary text-xs font-semibold fixed bottom-md right-md z-50 shadow-lg animate-scale-in">
          {toastMessage}
        </div>
      )}

      {/* Header and selector */}
      <div className="an-header-row">
        <div>
          <h1 className="page-title">Analytics & Reports</h1>
          <p className="page-subtitle">
            Historical operational metrics, safety audit summaries, and predictive waste insights across all sensors and scan channels.
          </p>
        </div>
        
        <div className="flex gap-sm items-center">
          <div className="an-date-selector">
            <button className={`an-date-btn ${dateRange === 'today' ? 'active' : ''}`} onClick={() => setDateRange('today')}>Today</button>
            <button className={`an-date-btn ${dateRange === '7d' ? 'active' : ''}`} onClick={() => setDateRange('7d')}>7 Days</button>
            <button className={`an-date-btn ${dateRange === '30d' ? 'active' : ''}`} onClick={() => setDateRange('30d')}>30 Days</button>
            <button className={`an-date-btn ${dateRange === '90d' ? 'active' : ''}`} onClick={() => setDateRange('90d')}>90 Days</button>
          </div>
          <button className="btn btn-primary btn-sm flex items-center gap-xs" onClick={exportCSV}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="an-kpi-grid stagger-children">
        <StatCard icon={ScanLine} label="Total Scans" value="12,847" trend={15} trendUp={true} color="cyan" />
        <StatCard icon={Award} label="Avg Quality Score" value="91.3%" trend={4.2} trendUp={true} color="violet" />
        <StatCard icon={ShieldCheck} label="Compliance Rate" value="98.7%" trend={1.5} trendUp={true} color="blue" />
        <StatCard icon={Leaf} label="Waste Prevented" value="1,234" suffix=" kg" trend={22} trendUp={true} color="cyan" />
      </div>

      {/* Bento Charts Grid */}
      <div className="an-charts-grid stagger-children">
        
        {/* Scanning Activity Chart */}
        <div className="glass-card an-chart-card an-span-2">
          <div className="an-chart-title">
            <Activity /> Platform Scanning Trends
          </div>
          <div className="an-chart-wrap">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart data={activityData}>
                <defs>
                  <linearGradient id="scansGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="alertsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-red)" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="var(--accent-red)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Area type="monotone" name="Total Scans" dataKey="scans" stroke="var(--accent-cyan)" fillOpacity={1} fill="url(#scansGrad)" strokeWidth={2} />
                <Area type="monotone" name="Anomalies/Alerts" dataKey="alerts" stroke="var(--accent-red)" fillOpacity={1} fill="url(#alertsGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quality Distribution */}
        <div className="glass-card an-chart-card an-span-2">
          <div className="an-chart-title">
            <Award /> Quality Grade Allocations
          </div>
          <div className="an-chart-wrap">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={gradeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {gradeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module Usage */}
        <div className="glass-card an-chart-card an-span-2">
          <div className="an-chart-title">
            <Activity /> Scanning Load By Module
          </div>
          <div className="an-chart-wrap">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={moduleUsageData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={110} />
                <Tooltip />
                <Bar dataKey="scans" fill="var(--accent-blue)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Alert Trends */}
        <div className="glass-card an-chart-card an-span-2">
          <div className="an-chart-title">
            <AlertTriangle /> Weekly Alert Classifications
          </div>
          <div className="an-chart-wrap">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={alertTrendsData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="Temp" stroke="var(--accent-blue)" strokeWidth={2} />
                <Line type="monotone" dataKey="Quality" stroke="var(--accent-violet)" strokeWidth={2} />
                <Line type="monotone" dataKey="Contam" stroke="var(--accent-red)" strokeWidth={2} />
                <Line type="monotone" dataKey="Expiry" stroke="var(--accent-amber)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Environmental compliance */}
        <div className="glass-card an-chart-card an-span-2">
          <div className="an-chart-title">
            <ShieldCheck /> Climate Sensor Compliance
          </div>
          <div className="an-chart-wrap flex justify-center items-center">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={environmentalComplianceData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {environmentalComplianceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COMPLIANCE_COLORS[index % COMPLIANCE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Waste Prevention Card */}
        <div className="glass-card an-waste-card an-span-2 flex flex-col">
          <div className="an-chart-title">
            <Leaf /> Environmental & Waste Impact Summary
          </div>
          <div className="an-waste-stats">
            <div className="an-waste-item">
              <div className="an-waste-icon-box green"><Leaf size={20} /></div>
              <div className="an-waste-info">
                <span className="an-waste-value">1,234 kg</span>
                <span className="an-waste-label">Total Produce Preserved</span>
              </div>
            </div>
            <div className="an-waste-item">
              <div className="an-waste-icon-box yellow"><TrendingUp size={20} /></div>
              <div className="an-waste-info">
                <span className="an-waste-value">₹87,600</span>
                <span className="an-waste-label">Estimated Value Preserved</span>
              </div>
            </div>
            <div className="an-waste-item">
              <div className="an-waste-icon-box blue"><Heart size={20} /></div>
              <div className="an-waste-info">
                <span className="an-waste-value">456 kg</span>
                <span className="an-waste-label">CO2 Footprint Prevented</span>
              </div>
            </div>
            <div className="an-waste-item">
              <div className="an-waste-icon-box red"><Clock size={20} /></div>
              <div className="an-waste-info">
                <span className="an-waste-value">12.4 hrs</span>
                <span className="an-waste-label">Early Intervention Buffer</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Reports Table Section */}
      <div className="glass-card an-table-card mt-md">
        <div className="an-table-header">
          <div>
            <h3>Generated Safety Audit Logs</h3>
            <p className="text-xs text-muted mt-xs">Download or inspect digital reports generated by each scanning node.</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => showToast('PDF export is coming soon. Please use CSV export.')}>
            Compile Weekly PDF
          </button>
        </div>

        <div className="an-table-wrapper">
          <table className="an-table">
            <thead>
              <tr>
                <th>Report ID</th>
                <th>Report Name</th>
                <th>Scan Date</th>
                <th>Audit Module</th>
                <th>Aggregate Rating</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {sampleReports.map(report => (
                <tr key={report.id}>
                  <td className="text-mono text-cyan font-bold">{report.id}</td>
                  <td className="font-semibold">{report.name}</td>
                  <td className="text-mono">{report.date}</td>
                  <td>{report.module}</td>
                  <td className="text-mono font-bold text-cyan">{report.score}</td>
                  <td>
                    <span className="badge badge-success">{report.status}</span>
                  </td>
                  <td>
                    <div className="an-table-action-cell">
                      <button className="btn btn-ghost btn-icon" onClick={() => showToast(`Opening preview for ${report.id}`)}>
                        <ExternalLink size={14} className="text-cyan" />
                      </button>
                      <button className="btn btn-ghost btn-icon" onClick={() => showToast(`Initiating download for ${report.id}`)}>
                        <Download size={14} className="text-muted" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
