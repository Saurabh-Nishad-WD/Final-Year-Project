import { useMemo, useState } from 'react';
import {
  Search,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  ArrowUpDown,
  Zap,
} from 'lucide-react';
import { useSoc } from '../../context/SocContext';
import { severityRank, timeAgo } from '../../utils/format';

function AlertsView() {
  const {
    state,
    dispatch,
    setSelectedAlertId,
    runInvestigation,
    setSimulateOpen,
    addToast,
  } = useSoc();

  const [query, setQuery] = useState('');
  const [sevFilter, setSevFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('time'); // time | severity | risk
  const [selectedIds, setSelectedIds] = useState([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.alerts]
      .filter((a) => (sevFilter === 'All' ? true : a.severity === sevFilter))
      .filter((a) => (statusFilter === 'All' ? true : a.status === statusFilter))
      .filter(
        (a) =>
          !q ||
          a.id.toLowerCase().includes(q) ||
          a.title.toLowerCase().includes(q) ||
          a.host.toLowerCase().includes(q) ||
          a.user.toLowerCase().includes(q) ||
          a.mitreId.toLowerCase().includes(q) ||
          a.source.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'severity') return severityRank(b.severity) - severityRank(a.severity);
        if (sortBy === 'risk') return b.riskScore - a.riskScore;
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      });
  }, [state.alerts, query, sevFilter, statusFilter, sortBy]);

  const toggleAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((a) => a.id));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const bulkStatus = (status) => {
    if (selectedIds.length === 0) return;
    dispatch({ type: 'UPDATE_ALERT_STATUS', ids: selectedIds, status });
    addToast(`Updated ${selectedIds.length} alert(s) to ${status}`, 'success');
    setSelectedIds([]);
  };

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">TRIAGE QUEUE</p>
          <h1>Security Alerts</h1>
          <p className="heading-subtitle">
            {filtered.length} matching of {state.alerts.length} total alerts · Click any row to investigate with AI agents
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setSimulateOpen(true)}
          >
            <Zap size={15} /> Inject Test Alert
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="toolbar-panel">
        <div className="input-icon-wrap">
          <Search size={16} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by ID, host, user, MITRE, source..."
          />
        </div>

        <select value={sevFilter} onChange={(e) => setSevFilter(e.target.value)} aria-label="Severity filter">
          <option value="All">Severity: All</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status filter">
          <option value="All">Status: All</option>
          <option value="New">New</option>
          <option value="Investigating">Investigating</option>
          <option value="Acknowledged">Acknowledged</option>
          <option value="Contained">Contained</option>
          <option value="Resolved">Resolved</option>
        </select>

        <button
          type="button"
          className="btn-secondary sm"
          onClick={() =>
            setSortBy((s) => (s === 'time' ? 'severity' : s === 'severity' ? 'risk' : 'time'))
          }
        >
          <ArrowUpDown size={14} /> Sort: {sortBy}
        </button>
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="bulk-bar">
          <span>
            <strong>{selectedIds.length}</strong> selected
          </span>
          <div className="bulk-actions">
            <button type="button" className="btn-secondary sm" onClick={() => bulkStatus('Acknowledged')}>
              <CheckCircle2 size={14} /> Acknowledge
            </button>
            <button type="button" className="btn-secondary sm" onClick={() => bulkStatus('Resolved')}>
              Mark Resolved
            </button>
            <button
              type="button"
              className="btn-primary sm"
              onClick={() => {
                const first = selectedIds[0];
                setSelectedAlertId(first);
                runInvestigation(first);
                setSelectedIds([]);
              }}
            >
              <Sparkles size={14} /> Investigate First
            </button>
          </div>
        </div>
      )}

      {/* Alerts Table */}
      <div className="panel table-panel">
        <div className="table-scroll">
          <table className="soc-table">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={toggleAll}
                    aria-label="Select all alerts"
                  />
                </th>
                <th>Alert</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Host / User</th>
                <th>MITRE</th>
                <th>Risk</th>
                <th>Time</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-table">
                    <ShieldAlert size={24} />
                    <span>No alerts match your current filters.</span>
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr
                    key={a.id}
                    className="clickable-row"
                    onClick={() => setSelectedAlertId(a.id)}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(a.id)}
                        onChange={() => toggleOne(a.id)}
                        aria-label={`Select ${a.id}`}
                      />
                    </td>
                    <td>
                      <div className="cell-title">
                        <span className="mono-id">{a.id}</span>
                        <strong>{a.title}</strong>
                        <small>{a.source}</small>
                      </div>
                    </td>
                    <td>
                      <span className={`severity ${a.severity.toLowerCase()}`}>{a.severity}</span>
                    </td>
                    <td>
                      <span className={`status-badge ${a.status.toLowerCase()}`}>{a.status}</span>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <strong>
                          {a.host}{' '}
                          {state.isolatedHosts.includes(a.host) && (
                            <span className="pill-isolated">ISO</span>
                          )}
                        </strong>
                        <small>{a.user}</small>
                      </div>
                    </td>
                    <td>
                      <span className="meta-pill mono-sm">{a.mitreId}</span>
                    </td>
                    <td>
                      <div className="risk-cell">
                        <span className={a.riskScore >= 85 ? 'danger-text' : a.riskScore >= 60 ? 'warn-text' : 'success-text'}>
                          {a.riskScore}
                        </span>
                        <div className="mini-bar">
                          <span
                            style={{ width: `${a.riskScore}%` }}
                            className={a.riskScore >= 85 ? 'red' : a.riskScore >= 60 ? 'orange' : 'green'}
                          ></span>
                        </div>
                      </div>
                    </td>
                    <td className="nowrap muted">{timeAgo(a.timestamp)}</td>
                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="mini-ai-btn"
                        onClick={() => {
                          setSelectedAlertId(a.id);
                          runInvestigation(a.id);
                        }}
                      >
                        <Sparkles size={13} />
                        {a.investigation?.completed ? 'Re-run' : 'AI Triage'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default AlertsView;
