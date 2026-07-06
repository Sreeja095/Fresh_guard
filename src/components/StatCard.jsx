import './StatCard.css';

export default function StatCard({ icon: Icon, label, value, trend, trendUp, color = 'cyan', suffix = '' }) {
  return (
    <div className={`stat-card stat-card--${color}`}>
      <div className="stat-card-header">
        <div className={`stat-card-icon stat-icon--${color}`}>
          <Icon size={20} />
        </div>
        {trend !== undefined && (
          <span className={`stat-trend ${trendUp ? 'up' : 'down'}`}>
            {trendUp ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="stat-card-value text-mono">
        {value}{suffix}
      </div>
      <div className="stat-card-label">{label}</div>
    </div>
  );
}
