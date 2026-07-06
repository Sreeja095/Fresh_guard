import { useEffect, useRef, useState } from 'react';
import './GaugeChart.css';

export default function GaugeChart({ value, min, max, unit, label, thresholds, color = 'cyan', size = 160 }) {
  const [animatedValue, setAnimatedValue] = useState(min);
  const canvasRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedValue(value), 100);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * 0.7 * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size * 0.6;
    const radius = size * 0.38;
    const lineWidth = size * 0.06;

    // Clear
    ctx.clearRect(0, 0, size, size);

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, 2 * Math.PI, false);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Value arc
    const pct = Math.min(Math.max((animatedValue - min) / (max - min), 0), 1);
    const endAngle = Math.PI + pct * Math.PI;

    let arcColor = color === 'cyan' ? '#06d6a0' : color === 'blue' ? '#3b82f6' : color === 'amber' ? '#fbbf24' : '#ef4444';

    if (thresholds) {
      if (animatedValue >= thresholds.critical) arcColor = '#ef4444';
      else if (animatedValue >= thresholds.warning) arcColor = '#fbbf24';
      else arcColor = '#06d6a0';
    }

    const gradient = ctx.createLinearGradient(0, cy, size, cy);
    gradient.addColorStop(0, arcColor + '88');
    gradient.addColorStop(1, arcColor);

    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, endAngle, false);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glow
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, endAngle, false);
    ctx.strokeStyle = arcColor + '30';
    ctx.lineWidth = lineWidth + 6;
    ctx.lineCap = 'round';
    ctx.stroke();

  }, [animatedValue, min, max, size, color, thresholds]);

  let displayColor = 'var(--accent-cyan)';
  if (thresholds) {
    if (animatedValue >= thresholds.critical) displayColor = 'var(--accent-red)';
    else if (animatedValue >= thresholds.warning) displayColor = 'var(--accent-amber)';
  }

  return (
    <div className="gauge-container">
      <canvas ref={canvasRef} style={{ width: size, height: size * 0.7 }} />
      <div className="gauge-value" style={{ color: displayColor }}>
        <span className="gauge-number text-mono">{animatedValue.toFixed(1)}</span>
        <span className="gauge-unit">{unit}</span>
      </div>
      <div className="gauge-label">{label}</div>
    </div>
  );
}
