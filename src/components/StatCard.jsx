import {
  AlertTriangle,
  ShieldAlert,
  Activity,
  BrainCircuit,
  ShieldCheck,
} from 'lucide-react';

function StatCard({ title, value, change, type = 'blue', tone, onClick }) {
  const icons = {
    blue: <AlertTriangle size={20} />,
    red: <ShieldAlert size={20} />,
    orange: <Activity size={20} />,
    green: <BrainCircuit size={20} />,
    cyan: <ShieldCheck size={20} />,
  };

  const trendClass =
    tone === 'danger'
      ? 'danger-text'
      : tone === 'warn'
      ? 'warn-text'
      : type === 'red'
      ? 'danger-text'
      : 'success-text';

  return (
    <button
      type="button"
      className={`stat-card ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
    >
      <div className={`stat-icon ${type}`}>{icons[type] || icons.blue}</div>
      <div className="stat-content">
        <span className="stat-label">{title}</span>
        <h2>{value}</h2>
        <small className={trendClass}>{change}</small>
      </div>
    </button>
  );
}

export default StatCard;
