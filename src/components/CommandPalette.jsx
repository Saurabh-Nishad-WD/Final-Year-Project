import { useState } from 'react';
import {
  Search,
  AlertTriangle,
  ShieldAlert,
  Radar,
  Bot,
  Sparkles,
  Zap,
  FileText,
  LayoutDashboard,
} from 'lucide-react';
import { useSoc } from '../context/SocContext';

function CommandPaletteDialog() {
  const {
    state,
    setCommandOpen,
    setActiveView,
    setSelectedAlertId,
    setSelectedIncidentId,
    setSimulateOpen,
    setCopilotOpen,
    sendAssistantMessage,
  } = useSoc();

  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const navActions = [
    { label: 'Go to Dashboard', icon: LayoutDashboard, run: () => setActiveView('dashboard') },
    { label: 'Open Alerts Queue', icon: AlertTriangle, run: () => setActiveView('alerts') },
    { label: 'Open Incidents', icon: ShieldAlert, run: () => setActiveView('incidents') },
    { label: 'Open Threat Intel & MITRE Matrix', icon: Radar, run: () => setActiveView('intel') },
    { label: 'Manage AI Agents Fleet', icon: Bot, run: () => setActiveView('agents') },
    { label: 'Generate Executive Report', icon: FileText, run: () => setActiveView('reports') },
    { label: 'Simulate Live Cyberattack', icon: Zap, run: () => setSimulateOpen(true) },
  ].filter((item) => !q || item.label.toLowerCase().includes(q));

  const matchedAlerts = state.alerts
    .filter(
      (a) =>
        !q ||
        a.id.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.host.toLowerCase().includes(q) ||
        a.mitreId.toLowerCase().includes(q)
    )
    .slice(0, 4);

  const matchedIncidents = state.incidents
    .filter(
      (inc) =>
        !q ||
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q)
    )
    .slice(0, 3);

  const runAndClose = (fn) => {
    fn();
    setCommandOpen(false);
  };

  return (
    <div className="modal-backdrop" onClick={() => setCommandOpen(false)}>
      <div className="command-modal" onClick={(e) => e.stopPropagation()}>
        <div className="command-input-wrap">
          <Search size={18} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search alerts, hosts, MITRE IDs, or ask Sentinel AI..."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                runAndClose(() => {
                  setCopilotOpen(true);
                  sendAssistantMessage(query.trim());
                });
              }
            }}
          />
          <kbd>ESC</kbd>
        </div>

        <div className="command-results">
          {query.trim() && (
            <button
              type="button"
              className="command-item ask-ai"
              onClick={() =>
                runAndClose(() => {
                  setCopilotOpen(true);
                  sendAssistantMessage(query.trim());
                })
              }
            >
              <Sparkles size={16} />
              <span>Ask Sentinel AI Copilot: &ldquo;{query.trim()}&rdquo;</span>
            </button>
          )}

          {matchedAlerts.length > 0 && (
            <div className="command-group">
              <p>ALERTS</p>
              {matchedAlerts.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  className="command-item"
                  onClick={() => runAndClose(() => setSelectedAlertId(a.id))}
                >
                  <AlertTriangle size={15} />
                  <span>
                    <b className="mono-id">{a.id}</b> {a.title}
                  </span>
                  <small className={`severity ${a.severity.toLowerCase()}`}>{a.severity}</small>
                </button>
              ))}
            </div>
          )}

          {matchedIncidents.length > 0 && (
            <div className="command-group">
              <p>INCIDENTS</p>
              {matchedIncidents.map((inc) => (
                <button
                  type="button"
                  key={inc.id}
                  className="command-item"
                  onClick={() =>
                    runAndClose(() => {
                      setSelectedIncidentId(inc.id);
                      setActiveView('incidents');
                    })
                  }
                >
                  <ShieldAlert size={15} />
                  <span>
                    <b className="mono-id">{inc.id}</b> {inc.title}
                  </span>
                  <small className="meta-pill">{inc.status}</small>
                </button>
              ))}
            </div>
          )}

          {navActions.length > 0 && (
            <div className="command-group">
              <p>QUICK ACTIONS</p>
              {navActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    type="button"
                    key={act.label}
                    className="command-item"
                    onClick={() => runAndClose(act.run)}
                  >
                    <Icon size={15} />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CommandPalette() {
  const { commandOpen } = useSoc();
  if (!commandOpen) return null;
  return <CommandPaletteDialog />;
}

export default CommandPalette;
