import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Thermometer,
  Droplets,
  AlertTriangle,
  Bell,
  RefreshCw,
  Wifi,
  WifiOff,
  MapPin,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Area,
  AreaChart,
} from 'recharts';
import {
  generateSensorReading,
  generateHistoricalData,
  getZoneConfigs,
  getAlertLevel,
} from '../utils/sensorSimulator';
import GaugeChart from '../components/GaugeChart';
import './EnvironmentMonitor.css';

/* ── Constants ─────────────────────────────────────── */

const ZONE_KEYS = ['coldStorage', 'refrigeration', 'dryStorage', 'loadingDock'];
const ZONE_COLORS = {
  coldStorage: '#3b82f6',
  refrigeration: '#06d6a0',
  dryStorage: '#fbbf24',
  loadingDock: '#8b5cf6',
};
const MAX_HISTORY = 50;
const SPARKLINE_COUNT = 20;
const MAX_ALERTS = 20;
const UPDATE_INTERVAL = 3000;

/* ── Helpers ───────────────────────────────────────── */

function formatTimestamp(iso) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getStatusBadge(level) {
  if (level === 'critical') return { cls: 'badge-danger', text: 'Critical' };
  if (level === 'warning') return { cls: 'badge-warning', text: 'Warning' };
  return { cls: 'badge-success', text: 'Normal' };
}

/* ── Custom Tooltip ────────────────────────────────── */

function EnvTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="custom-tooltip env-tooltip">
      <p className="label">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="value" style={{ color: p.color }}>
          {p.name}: {p.value}°C
        </p>
      ))}
    </div>
  );
}

/* ── Component ─────────────────────────────────────── */

export default function EnvironmentMonitor() {
  const configs = getZoneConfigs();

  /* ---- State ---- */
  const [history, setHistory] = useState({});
  const [readings, setReadings] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [visibleZones, setVisibleZones] = useState(
    () => Object.fromEntries(ZONE_KEYS.map((k) => [k, true]))
  );

  const prevReadingsRef = useRef({});

  /* ---- Initialize historical data on mount ---- */
  useEffect(() => {
    const initialHistory = {};
    const initialReadings = {};

    ZONE_KEYS.forEach((zone) => {
      const hist = generateHistoricalData(zone, MAX_HISTORY);
      initialHistory[zone] = hist;
      const lastPoint = hist[hist.length - 1];
      initialReadings[zone] = lastPoint;
      prevReadingsRef.current[zone] = lastPoint;
    });

    setHistory(initialHistory);
    setReadings(initialReadings);
    setLastUpdated(new Date().toISOString());
  }, []);

  /* ---- Tick — generate new readings every 3s ---- */
  const tick = useCallback(() => {
    const newReadings = {};
    const newAlerts = [];

    ZONE_KEYS.forEach((zone) => {
      const prev = prevReadingsRef.current[zone] || null;
      const reading = generateSensorReading(zone, prev);
      newReadings[zone] = reading;
      prevReadingsRef.current[zone] = reading;

      const level = getAlertLevel(reading);
      if (level !== 'normal') {
        newAlerts.push({
          id: Date.now() + zone,
          zone: reading.zoneName,
          zoneKey: zone,
          level,
          message:
            level === 'critical'
              ? `${reading.zoneName} — ${reading.tempStatus === 'critical' ? `Temp ${reading.temp}°C` : `Humidity ${reading.humidity}%`} exceeded critical threshold`
              : `${reading.zoneName} — ${reading.tempStatus === 'warning' ? `Temp ${reading.temp}°C` : `Humidity ${reading.humidity}%`} above warning threshold`,
          timestamp: reading.timestamp,
        });
      }
    });

    setReadings(newReadings);
    setLastUpdated(new Date().toISOString());

    setHistory((prev) => {
      const next = { ...prev };
      ZONE_KEYS.forEach((zone) => {
        const r = newReadings[zone];
        const entry = {
          ...r,
          time: new Date(r.timestamp).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
        next[zone] = [...(prev[zone] || []).slice(-(MAX_HISTORY - 1)), entry];
      });
      return next;
    });

    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev].slice(0, MAX_ALERTS));
    }
  }, []);

  useEffect(() => {
    const id = setInterval(tick, UPDATE_INTERVAL);
    return () => clearInterval(id);
  }, [tick]);

  /* ---- Refresh handler ---- */
  const handleRefresh = () => tick();

  /* ---- Toggle zone visibility ---- */
  const toggleZone = (zone) =>
    setVisibleZones((prev) => ({ ...prev, [zone]: !prev[zone] }));

  /* ---- System status ---- */
  const hasWarning = Object.values(readings).some(
    (r) => r && getAlertLevel(r) !== 'normal'
  );

  /* ---- Build merged chart data ---- */
  const mergedChartData = [];
  if (history[ZONE_KEYS[0]]?.length) {
    const len = history[ZONE_KEYS[0]].length;
    for (let i = 0; i < len; i++) {
      const point = { time: history[ZONE_KEYS[0]][i]?.time || '' };
      ZONE_KEYS.forEach((zone) => {
        point[zone] = history[zone]?.[i]?.temp ?? null;
      });
      mergedChartData.push(point);
    }
  }

  /* ---- Render ---- */
  return (
    <div className="page-container">
      {/* Header */}
      <header className="page-header">
        <h1 className="page-title">Environment Monitor</h1>
        <p className="page-subtitle">
          Real-time temperature and humidity monitoring across all storage zones
        </p>
      </header>

      {/* Top Status Bar */}
      <section className="env-status-bar glass-card no-hover">
        <div className="env-status-left">
          <div className="env-status-item">
            <span className={`status-dot ${hasWarning ? 'warning' : 'online'}`} />
            <span className="env-status-text">
              {hasWarning ? 'Alerts Active' : 'All Sensors Online'}
            </span>
          </div>
          <div className="env-status-divider" />
          <div className="env-status-item">
            <Wifi size={15} className="text-cyan" />
            <span className="env-status-text text-mono">8 Active Sensors</span>
          </div>
        </div>

        <div className="env-status-right">
          {lastUpdated && (
            <span className="env-status-timestamp text-muted text-mono">
              Updated {formatTimestamp(lastUpdated)}
            </span>
          )}
          <button className="btn btn-secondary btn-sm" onClick={handleRefresh}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </section>

      {/* Zone Cards */}
      <section className="grid-2 mb-lg env-zones stagger-children">
        {ZONE_KEYS.map((zoneKey) => {
          const config = configs[zoneKey];
          const reading = readings[zoneKey];
          if (!reading) return null;

          const level = getAlertLevel(reading);
          const badge = getStatusBadge(level);
          const zoneHistory = (history[zoneKey] || []).slice(-SPARKLINE_COUNT);
          const zoneColor = ZONE_COLORS[zoneKey];

          return (
            <div key={zoneKey} className="glass-card no-hover env-zone-card">
              {/* Zone Header */}
              <div className="env-zone-header">
                <div className="env-zone-name">
                  <MapPin size={16} style={{ color: zoneColor }} />
                  <span>{config.name}</span>
                </div>
                <span className={`badge ${badge.cls}`}>{badge.text}</span>
              </div>

              {/* Gauge Charts */}
              <div className="env-gauges">
                <div className="env-gauge-wrap">
                  <GaugeChart
                    value={reading.temp}
                    min={config.temp.base - config.temp.range * 2}
                    max={config.temp.base + config.temp.range * 3}
                    unit="°C"
                    label="Temperature"
                    thresholds={config.thresholds.temp}
                    size={140}
                  />
                </div>
                <div className="env-gauge-wrap">
                  <GaugeChart
                    value={reading.humidity}
                    min={0}
                    max={100}
                    unit="%"
                    label="Humidity"
                    thresholds={config.thresholds.humidity}
                    color="blue"
                    size={140}
                  />
                </div>
              </div>

              {/* Sparkline */}
              <div className="env-sparkline">
                <ResponsiveContainer width="100%" height={56} minWidth={0}>
                  <AreaChart data={zoneHistory} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
                    <defs>
                      <linearGradient id={`spark-${zoneKey}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={zoneColor} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={zoneColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area
                      type="monotone"
                      dataKey="temp"
                      stroke={zoneColor}
                      strokeWidth={1.5}
                      fill={`url(#spark-${zoneKey})`}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        })}
      </section>

      {/* Live Chart */}
      <section className="glass-card no-hover mb-lg env-live-chart">
        <div className="env-live-header">
          <h3 className="env-section-title">
            <Thermometer size={18} className="text-cyan" />
            Temperature Timeline
          </h3>
          <div className="env-zone-toggles">
            {ZONE_KEYS.map((zoneKey) => (
              <button
                key={zoneKey}
                className={`env-toggle-btn ${visibleZones[zoneKey] ? 'active' : ''}`}
                style={{
                  '--toggle-color': ZONE_COLORS[zoneKey],
                }}
                onClick={() => toggleZone(zoneKey)}
              >
                <span
                  className="env-toggle-dot"
                  style={{ background: ZONE_COLORS[zoneKey] }}
                />
                {configs[zoneKey].name}
              </button>
            ))}
          </div>
        </div>

        <div className="env-chart-wrap">
          <ResponsiveContainer width="100%" height={320} minWidth={0}>
            <AreaChart data={mergedChartData} margin={{ top: 12, right: 12, left: -10, bottom: 0 }}>
              <defs>
                {ZONE_KEYS.map((zoneKey) => (
                  <linearGradient key={zoneKey} id={`area-${zoneKey}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ZONE_COLORS[zoneKey]} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={ZONE_COLORS[zoneKey]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<EnvTooltip />} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" label={{ value: '0°C', fill: '#64748b', fontSize: 10 }} />
              {ZONE_KEYS.map(
                (zoneKey) =>
                  visibleZones[zoneKey] && (
                    <Area
                      key={zoneKey}
                      type="monotone"
                      dataKey={zoneKey}
                      name={configs[zoneKey].name}
                      stroke={ZONE_COLORS[zoneKey]}
                      strokeWidth={2}
                      fill={`url(#area-${zoneKey})`}
                      dot={false}
                      activeDot={{ r: 4, fill: ZONE_COLORS[zoneKey], stroke: '#0a0e1a', strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  )
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Alert Log */}
      <section className="glass-card no-hover env-alert-section">
        <div className="env-alert-header">
          <h3 className="env-section-title">
            <Bell size={18} className="text-amber" />
            Alert Log
          </h3>
          <span className="badge badge-warning">{alerts.length} Alerts</span>
        </div>

        <div className="env-alert-list">
          {alerts.length === 0 ? (
            <div className="env-alert-empty">
              <Wifi size={28} className="text-cyan" />
              <p>No alerts — all zones within safe thresholds</p>
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className={`env-alert-item env-alert--${alert.level}`}
              >
                <div className={`env-alert-icon env-alert-icon--${alert.level}`}>
                  <AlertTriangle size={14} />
                </div>
                <div className="env-alert-body">
                  <span className="env-alert-msg">{alert.message}</span>
                  <span className="env-alert-time text-mono">
                    {formatTimestamp(alert.timestamp)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
