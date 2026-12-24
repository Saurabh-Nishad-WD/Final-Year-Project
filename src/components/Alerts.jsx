import { AlertTriangle, Clock3, ChevronRight, Sparkles } from 'lucide-react';
import { useSoc } from '../context/SocContext';
import { timeAgo } from '../utils/format';

function Alerts() {
  const { state, setSelectedAlertId, setActiveView, runInvestigation } = useSoc();

  const recentAlerts = state.alerts.slice(0, 5);

  return (
    <div className="panel alerts-panel">
      <div className="panel-title">
        <div>
          <h3>Recent Alerts</h3>
          <p>Click any alert to run AI triage</p>
        </div>

        <button
          type="button"
          className="view-all"
          onClick={() => setActiveView('alerts')}
        >
          View all ({state.alerts.length})
        </button>
      </div>

      <div className="alerts-list">
        {recentAlerts.map((alert) => (
          <div
            className="alert-item clickable"
            key={alert.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelectedAlertId(alert.id)}
            onKeyDown={(e) => e.key === 'Enter' && setSelectedAlertId(alert.id)}
          >
            <div className={`alert-icon ${alert.severity.toLowerCase()}`}>
              <AlertTriangle size={17} />
            </div>

            <div className="alert-content">
              <strong>
                <span className="mono-id">{alert.id}</span> {alert.title}
              </strong>
              <div className="alert-meta">
                <span className={`severity ${alert.severity.toLowerCase()}`}>
                  {alert.severity}
                </span>
                <span className="meta-pill">{alert.host}</span>
                <span className="meta-pill status-mini">{alert.status}</span>
                <span className="time">
                  <Clock3 size={12} />
                  {timeAgo(alert.timestamp)}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="mini-ai-btn"
              title="Run AI investigation"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedAlertId(alert.id);
                runInvestigation(alert.id);
              }}
            >
              <Sparkles size={13} />
              AI Triage
            </button>

            <ChevronRight size={16} className="arrow" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default Alerts;
