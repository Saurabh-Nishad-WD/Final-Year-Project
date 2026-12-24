import { useState } from 'react';
import {
  X,
  Sparkles,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Terminal,
  Server,
  User,
  Globe,
  Clock3,
  Loader2,
  ShieldBan,
  ArrowUpRight,
  Copy,
  Check,
} from 'lucide-react';
import { useSoc } from '../context/SocContext';
import { timeAgo } from '../utils/format';

function AlertDrawer() {
  const {
    state,
    dispatch,
    selectedAlertId,
    setSelectedAlertId,
    investigatingId,
    runInvestigation,
    executeContainment,
    rejectProposedAction,
    setCopilotOpen,
    sendAssistantMessage,
    setActiveView,
    setSelectedIncidentId,
    addToast,
  } = useSoc();

  const [tab, setTab] = useState('trace'); // trace | raw
  const [copied, setCopied] = useState(false);

  const alert = state.alerts.find((a) => a.id === selectedAlertId);
  if (!alert) return null;

  const isRunning = investigatingId === alert.id;
  const isHostIsolated = state.isolatedHosts.includes(alert.host);
  const steps = alert.investigation?.steps || [];
  const proposed = alert.investigation?.proposedActions || [];

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(JSON.stringify(alert.rawLog, null, 2));
    setCopied(true);
    addToast('Raw SIEM event JSON copied', 'info');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="drawer-backdrop" onClick={() => setSelectedAlertId(null)}>
      <aside className="drawer alert-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <div className="drawer-kicker">
              <span className={`severity ${alert.severity.toLowerCase()}`}>{alert.severity}</span>
              <span className="mono-id">{alert.id}</span>
              <span className="meta-pill">{alert.mitreId}</span>
              <span className="meta-pill status-mini">{alert.status}</span>
            </div>
            <h2>{alert.title}</h2>
            <p className="drawer-sub">
              <Clock3 size={13} /> Detected {timeAgo(alert.timestamp)} via {alert.source}
            </p>
          </div>
          <button
            type="button"
            className="icon-close"
            aria-label="Close drawer"
            onClick={() => setSelectedAlertId(null)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Quick Metadata */}
          <div className="meta-grid">
            <div className="meta-box">
              <Server size={14} />
              <div>
                <small>Host / Asset</small>
                <strong>
                  {alert.host}{' '}
                  {isHostIsolated && <span className="pill-isolated">ISOLATED</span>}
                </strong>
              </div>
            </div>
            <div className="meta-box">
              <User size={14} />
              <div>
                <small>User Account</small>
                <strong>{alert.user}</strong>
              </div>
            </div>
            <div className="meta-box">
              <Globe size={14} />
              <div>
                <small>Source → Destination</small>
                <strong className="mono-sm">
                  {alert.srcIp} → {alert.dstIp}
                </strong>
              </div>
            </div>
            <div className="meta-box">
              <ShieldAlert size={14} />
              <div>
                <small>Risk / AI Confidence</small>
                <strong>
                  {alert.riskScore}/100 · {alert.confidence}%
                </strong>
              </div>
            </div>
          </div>

          <p className="alert-summary-text">{alert.summary}</p>

          {/* Action Toolbar */}
          <div className="drawer-action-bar">
            <button
              type="button"
              className="btn-primary"
              disabled={isRunning}
              onClick={() => {
                setTab('trace');
                runInvestigation(alert.id);
              }}
            >
              {isRunning ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
              {isRunning
                ? 'Agents Investigating...'
                : alert.investigation?.completed
                ? 'Re-run AI Investigation'
                : 'Run AI Investigation'}
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setCopilotOpen(true);
                sendAssistantMessage(`Investigate ${alert.id}`);
              }}
            >
              Ask Copilot
            </button>

            <select
              className="inline-select"
              value={alert.status}
              onChange={(e) => {
                dispatch({ type: 'UPDATE_ALERT_STATUS', ids: [alert.id], status: e.target.value });
                addToast(`${alert.id} marked as ${e.target.value}`, 'info');
              }}
              aria-label="Update status"
            >
              <option value="New">Status: New</option>
              <option value="Investigating">Status: Investigating</option>
              <option value="Acknowledged">Status: Acknowledged</option>
              <option value="Contained">Status: Contained</option>
              <option value="Resolved">Status: Resolved</option>
            </select>
          </div>

          {/* Linked Incident */}
          {alert.incidentId && (
            <div className="linked-banner">
              <span>
                Linked to incident <strong>{alert.incidentId}</strong>
              </span>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setSelectedIncidentId(alert.incidentId);
                  setActiveView('incidents');
                  setSelectedAlertId(null);
                }}
              >
                Open Incident <ArrowUpRight size={14} />
              </button>
            </div>
          )}

          {/* IOCs */}
          {alert.iocs.length > 0 && (
            <div className="drawer-section">
              <h4>Indicators of Compromise (IOCs)</h4>
              <div className="ioc-chip-list">
                {alert.iocs.map((ioc) => {
                  const blocked = state.blockedIps.includes(ioc.value);
                  return (
                    <div key={ioc.value} className="ioc-chip">
                      <span className="ioc-type">{ioc.type}</span>
                      <code className="mono-sm">{ioc.value}</code>
                      <span className={`verdict-tag ${ioc.verdict.toLowerCase()}`}>
                        {ioc.verdict} {ioc.score}
                      </span>
                      {(ioc.type === 'IP' || ioc.type === 'Domain') && (
                        <button
                          type="button"
                          className={`chip-action ${blocked ? 'blocked' : ''}`}
                          onClick={() => {
                            if (blocked) {
                              dispatch({ type: 'UNBLOCK_IOC', value: ioc.value });
                              addToast(`Unblocked ${ioc.value}`, 'info');
                            } else {
                              executeContainment(alert.id, {
                                type: 'block_ioc',
                                target: ioc.value,
                                label: `Block ${ioc.value}`,
                              });
                            }
                          }}
                        >
                          <ShieldBan size={12} /> {blocked ? 'Blocked' : 'Block'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tabs: Trace vs Raw Log */}
          <div className="sub-tabs">
            <button
              type="button"
              className={tab === 'trace' ? 'active' : ''}
              onClick={() => setTab('trace')}
            >
              <Sparkles size={14} /> Multi-Agent Investigation ({steps.length})
            </button>
            <button
              type="button"
              className={tab === 'raw' ? 'active' : ''}
              onClick={() => setTab('raw')}
            >
              <Terminal size={14} /> Raw SIEM Event JSON
            </button>
          </div>

          {tab === 'trace' ? (
            <div className="trace-panel">
              {alert.investigation?.verdict && (
                <div className="verdict-banner">
                  <strong>AI Verdict:</strong> {alert.investigation.verdict}
                </div>
              )}

              {steps.length === 0 && !isRunning && (
                <div className="empty-box">
                  <Sparkles size={26} />
                  <strong>No investigation trace yet</strong>
                  <p>
                    Click <b>Run AI Investigation</b> above to watch Detection, Threat Intel, Correlation,
                    and Response agents analyze this alert step-by-step.
                  </p>
                </div>
              )}

              <div className="timeline-steps">
                {steps.map((st, idx) => (
                  <div className="trace-step" key={idx}>
                    <div className="trace-step-icon">
                      <CheckCircle2 size={16} />
                    </div>
                    <div className="trace-step-body">
                      <div className="trace-step-head">
                        <strong>{st.agent}</strong>
                        <code className="tool-pill">{st.tool}</code>
                        <span className="time-pill">+{st.timeOffset}</span>
                      </div>
                      <p>{st.finding}</p>
                      {st.evidence && <small className="evidence-line">{st.evidence}</small>}
                    </div>
                  </div>
                ))}

                {isRunning && (
                  <div className="trace-step running">
                    <div className="trace-step-icon">
                      <Loader2 size={16} className="spin" />
                    </div>
                    <div className="trace-step-body">
                      <strong>Next agent executing tool call...</strong>
                      <p>Querying telemetry graph and validating threat intelligence feeds.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Human-in-the-Loop Containment Approvals */}
              {proposed.length > 0 && (
                <div className="hitl-box">
                  <div className="hitl-head">
                    <ShieldAlert size={16} />
                    <div>
                      <strong>Human-in-the-Loop Containment Plan</strong>
                      <small>Approve or decline actions proposed by the Response Agent</small>
                    </div>
                  </div>
                  <div className="hitl-list">
                    {proposed.map((act) => (
                      <div key={act.id} className={`hitl-item ${act.status}`}>
                        <div>
                          <strong>{act.label}</strong>
                          <small>{act.detail}</small>
                        </div>
                        {act.status === 'pending' ? (
                          <div className="hitl-btns">
                            <button
                              type="button"
                              className="btn-approve"
                              onClick={() => executeContainment(alert.id, act, false)}
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn-decline"
                              onClick={() => rejectProposedAction(alert.id, act)}
                            >
                              <XCircle size={14} /> Decline
                            </button>
                          </div>
                        ) : (
                          <span className={`hitl-status ${act.status}`}>
                            {act.status === 'auto-executed'
                              ? 'AUTO-EXECUTED'
                              : act.status.toUpperCase()}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="raw-json-wrap">
              <button type="button" className="copy-json-btn" onClick={handleCopyJson}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
              <pre>{JSON.stringify(alert.rawLog, null, 2)}</pre>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

export default AlertDrawer;
