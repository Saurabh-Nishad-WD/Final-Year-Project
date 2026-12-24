import { useState } from 'react';
import {
  Plus,
  ShieldAlert,
  Server,
  Clock3,
  FileText,
  Send,
  X,
} from 'lucide-react';
import { useSoc } from '../../context/SocContext';
import { timeAgo } from '../../utils/format';

function IncidentsView() {
  const {
    state,
    dispatch,
    selectedIncidentId,
    setSelectedIncidentId,
    setSelectedAlertId,
    setActiveView,
    addToast,
  } = useSoc();

  const [noteText, setNoteText] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSeverity, setNewSeverity] = useState('High');
  const [newHost, setNewHost] = useState('');
  const [newSummary, setNewSummary] = useState('');

  const selected =
    state.incidents.find((i) => i.id === selectedIncidentId) || state.incidents[0];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    dispatch({
      type: 'CREATE_INCIDENT',
      actor: state.settings.analystName,
      payload: {
        title: newTitle.trim(),
        severity: newSeverity,
        summary: newSummary.trim() || 'Analyst-opened incident pending multi-agent enrichment.',
        affectedHosts: newHost.trim() ? [newHost.trim()] : [],
        mitreIds: [],
        alertIds: [],
        owner: state.settings.analystName,
      },
    });
    setNewTitle('');
    setNewHost('');
    setNewSummary('');
    setCreateOpen(false);
    addToast('New incident created', 'success');
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!noteText.trim() || !selected) return;
    dispatch({
      type: 'ADD_INCIDENT_NOTE',
      incidentId: selected.id,
      author: state.settings.analystName,
      text: noteText.trim(),
    });
    setNoteText('');
    addToast('Analyst note added', 'info');
  };

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">CASE MANAGEMENT</p>
          <h1>Security Incidents</h1>
          <p className="heading-subtitle">
            Correlated multi-alert campaigns, kill-chain timelines &amp; containment tracking
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setActiveView('reports')}
          >
            <FileText size={15} /> Export Report
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={16} /> New Incident
          </button>
        </div>
      </div>

      <div className="incidents-layout">
        {/* List */}
        <div className="panel incident-list-panel">
          <div className="panel-title">
            <h3>Active Cases ({state.incidents.length})</h3>
          </div>
          <div className="incident-list">
            {state.incidents.map((inc) => (
              <button
                type="button"
                key={inc.id}
                className={`incident-card ${selected?.id === inc.id ? 'active' : ''}`}
                onClick={() => setSelectedIncidentId(inc.id)}
              >
                <div className="inc-card-top">
                  <span className="mono-id">{inc.id}</span>
                  <span className={`severity ${inc.severity.toLowerCase()}`}>{inc.severity}</span>
                </div>
                <strong>{inc.title}</strong>
                <div className="inc-card-meta">
                  <span className={`status-badge ${inc.status.toLowerCase()}`}>{inc.status}</span>
                  <small>{inc.alertIds.length} alerts</small>
                  <small>{timeAgo(inc.updatedAt)}</small>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail */}
        {selected ? (
          <div className="panel incident-detail-panel">
            <div className="panel-title">
              <div>
                <div className="drawer-kicker">
                  <span className="mono-id">{selected.id}</span>
                  <span className={`severity ${selected.severity.toLowerCase()}`}>
                    {selected.severity}
                  </span>
                  <span className={`status-badge ${selected.status.toLowerCase()}`}>
                    {selected.status}
                  </span>
                </div>
                <h2 className="inc-title">{selected.title}</h2>
                <p>Owner: {selected.owner} · Updated {timeAgo(selected.updatedAt)}</p>
              </div>
              <select
                className="inline-select"
                value={selected.status}
                onChange={(e) => {
                  dispatch({
                    type: 'UPDATE_INCIDENT_STATUS',
                    incidentId: selected.id,
                    status: e.target.value,
                    actor: state.settings.analystName,
                  });
                  addToast(`${selected.id} updated to ${e.target.value}`, 'success');
                }}
              >
                <option value="New">New</option>
                <option value="Investigating">Investigating</option>
                <option value="Contained">Contained</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            <div className="incident-detail-body">
              <p className="alert-summary-text">{selected.summary}</p>

              {/* Affected Hosts & Containment */}
              <div className="inc-section">
                <h4>
                  <Server size={15} /> Affected Assets &amp; Containment
                </h4>
                <div className="asset-chip-row">
                  {selected.affectedHosts.length === 0 ? (
                    <span className="muted">No hosts attached yet.</span>
                  ) : (
                    selected.affectedHosts.map((host) => {
                      const iso = state.isolatedHosts.includes(host);
                      return (
                        <div key={host} className="asset-card">
                          <code>{host}</code>
                          <button
                            type="button"
                            className={`chip-action ${iso ? 'blocked' : ''}`}
                            onClick={() => {
                              if (iso) {
                                dispatch({ type: 'UNISOLATE_HOST', host });
                                addToast(`Released isolation on ${host}`, 'info');
                              } else {
                                dispatch({ type: 'ISOLATE_HOST', host });
                                addToast(`Isolated ${host} from network`, 'success');
                              }
                            }}
                          >
                            {iso ? 'Isolated (Release)' : 'Isolate Host'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Linked Alerts */}
              {selected.alertIds.length > 0 && (
                <div className="inc-section">
                  <h4>
                    <ShieldAlert size={15} /> Linked Alerts ({selected.alertIds.length})
                  </h4>
                  <div className="linked-alerts-row">
                    {selected.alertIds.map((aid) => {
                      const a = state.alerts.find((x) => x.id === aid);
                      return (
                        <button
                          type="button"
                          key={aid}
                          className="linked-alert-pill"
                          onClick={() => setSelectedAlertId(aid)}
                        >
                          <span className="mono-id">{aid}</span>
                          <span>{a ? a.title : 'Alert'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Kill-chain Timeline */}
              <div className="inc-section">
                <h4>
                  <Clock3 size={15} /> Attack &amp; Response Timeline
                </h4>
                <div className="timeline-steps compact">
                  {selected.timeline.map((ev, i) => (
                    <div className="trace-step" key={i}>
                      <div className="trace-dot"></div>
                      <div className="trace-step-body">
                        <div className="trace-step-head">
                          <span className="mono-time">{ev.time}</span>
                          <strong>{ev.actor}</strong>
                        </div>
                        <p>{ev.event}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Analyst Notes */}
              <div className="inc-section">
                <h4>Investigation Notes</h4>
                <div className="notes-list">
                  {selected.notes.length === 0 ? (
                    <p className="muted">No analyst notes yet.</p>
                  ) : (
                    selected.notes.map((n, i) => (
                      <div className="note-item" key={i}>
                        <div className="note-head">
                          <strong>{n.author}</strong>
                          <span className="mono-time">{n.time}</span>
                        </div>
                        <p>{n.text}</p>
                      </div>
                    ))
                  )}
                </div>
                <form className="note-form" onSubmit={handleAddNote}>
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add remediation update or forensic observation..."
                  />
                  <button type="submit" className="btn-primary sm" disabled={!noteText.trim()}>
                    <Send size={14} /> Add Note
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="panel empty-box">Select an incident to inspect.</div>
        )}
      </div>

      {/* Create Incident Modal */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <form
            className="sim-modal narrow"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
          >
            <div className="modal-head">
              <h3>Create Security Incident</h3>
              <button
                type="button"
                className="icon-close"
                onClick={() => setCreateOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <label className="form-field">
              <span>Incident Title</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Suspected Credential Stuffing on VPN"
              />
            </label>
            <div className="form-row-2">
              <label className="form-field">
                <span>Severity</span>
                <select value={newSeverity} onChange={(e) => setNewSeverity(e.target.value)}>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </label>
              <label className="form-field">
                <span>Primary Host</span>
                <input
                  type="text"
                  value={newHost}
                  onChange={(e) => setNewHost(e.target.value)}
                  placeholder="e.g. vpn-gw-01"
                />
              </label>
            </div>
            <label className="form-field">
              <span>Summary</span>
              <textarea
                rows={3}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Describe scope, impact, and initial evidence..."
              />
            </label>
            <div className="modal-actions-end">
              <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Create Incident
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default IncidentsView;
