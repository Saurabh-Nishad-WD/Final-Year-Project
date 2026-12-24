import { useMemo, useState } from 'react';
import { Search, ShieldBan, Plus, Radar, CheckCircle2 } from 'lucide-react';
import { MITRE_TACTICS } from '../../data/initialData';
import { useSoc } from '../../context/SocContext';

function ThreatIntelView() {
  const { state, dispatch, setSelectedAlertId, addToast } = useSoc();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [newIocVal, setNewIocVal] = useState('');
  const [newIocType, setNewIocType] = useState('IP');
  const [selectedTech, setSelectedTech] = useState(null);

  const filteredIocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.iocs
      .filter((i) => (typeFilter === 'All' ? true : i.type === typeFilter))
      .filter(
        (i) =>
          !q ||
          i.value.toLowerCase().includes(q) ||
          i.source.toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q))
      );
  }, [state.iocs, query, typeFilter]);

  const alertCountsByMitre = useMemo(() => {
    const map = {};
    state.alerts.forEach((a) => {
      map[a.mitreId] = [...(map[a.mitreId] || []), a];
    });
    return map;
  }, [state.alerts]);

  const handleAddIoc = (e) => {
    e.preventDefault();
    if (!newIocVal.trim()) return;
    dispatch({
      type: 'ADD_IOC',
      payload: {
        type: newIocType,
        value: newIocVal.trim(),
        verdict: 'Suspicious',
        score: 75,
        source: 'Manual Analyst Feed',
        tags: ['Custom', 'Watchlist'],
      },
    });
    setNewIocVal('');
    addToast(`Added ${newIocType} IOC to feed`, 'success');
  };

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">THREAT INTELLIGENCE</p>
          <h1>IOC Feed &amp; MITRE ATT&amp;CK Matrix</h1>
          <p className="heading-subtitle">
            Reputation tracking, active blocklist controls &amp; live attack-technique heatmap
          </p>
        </div>
      </div>

      {/* Add IOC Bar */}
      <div className="panel ioc-add-panel">
        <form className="ioc-add-form" onSubmit={handleAddIoc}>
          <div className="input-icon-wrap" style={{ flex: 2 }}>
            <Search size={16} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Lookup IP, domain, hash, tag, or feed source..."
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="All">All Types</option>
            <option value="IP">IP</option>
            <option value="Domain">Domain</option>
            <option value="Hash">Hash</option>
          </select>
          <div className="divider-v"></div>
          <select value={newIocType} onChange={(e) => setNewIocType(e.target.value)}>
            <option value="IP">IP</option>
            <option value="Domain">Domain</option>
            <option value="Hash">Hash</option>
          </select>
          <input
            type="text"
            className="text-input"
            value={newIocVal}
            onChange={(e) => setNewIocVal(e.target.value)}
            placeholder="Add custom IOC..."
          />
          <button type="submit" className="btn-primary sm" disabled={!newIocVal.trim()}>
            <Plus size={14} /> Add IOC
          </button>
        </form>
      </div>

      {/* IOC Table */}
      <div className="panel table-panel">
        <div className="panel-title">
          <div>
            <h3>Indicator Feed ({filteredIocs.length})</h3>
            <p>{state.blockedIps.length} indicators actively blocked on firewall/sinkhole</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="soc-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Indicator Value</th>
                <th>Verdict</th>
                <th>Score</th>
                <th>Source &amp; Tags</th>
                <th>Hits</th>
                <th style={{ textAlign: 'right' }}>Blocklist</th>
              </tr>
            </thead>
            <tbody>
              {filteredIocs.map((ioc) => {
                const blocked = state.blockedIps.includes(ioc.value);
                return (
                  <tr key={ioc.id}>
                    <td>
                      <span className="ioc-type">{ioc.type}</span>
                    </td>
                    <td>
                      <code className="mono-sm ioc-val-cell">{ioc.value}</code>
                    </td>
                    <td>
                      <span className={`verdict-tag ${ioc.verdict.toLowerCase()}`}>
                        {ioc.verdict}
                      </span>
                    </td>
                    <td>
                      <strong className={ioc.score >= 85 ? 'danger-text' : 'warn-text'}>
                        {ioc.score}/100
                      </strong>
                    </td>
                    <td>
                      <div className="cell-stack">
                        <small className="muted">{ioc.source}</small>
                        <div className="tag-row">
                          {ioc.tags.map((t) => (
                            <span key={t} className="meta-pill">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </td>
                    <td>{ioc.hits}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className={`chip-action ${blocked ? 'blocked' : ''}`}
                        onClick={() => {
                          if (blocked) {
                            dispatch({ type: 'UNBLOCK_IOC', value: ioc.value });
                            addToast(`Removed ${ioc.value} from blocklist`, 'info');
                          } else {
                            dispatch({ type: 'BLOCK_IOC', value: ioc.value });
                            addToast(`Blocked ${ioc.value} at edge firewall`, 'success');
                          }
                        }}
                      >
                        {blocked ? <CheckCircle2 size={13} /> : <ShieldBan size={13} />}
                        {blocked ? 'Blocked' : 'Block'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MITRE ATT&CK Heatmap */}
      <div className="panel mitre-panel">
        <div className="panel-title">
          <div>
            <h3>MITRE ATT&amp;CK Live Coverage Matrix</h3>
            <p>Click any highlighted technique to inspect matching alerts</p>
          </div>
          <Radar size={18} className="cyan-text" />
        </div>

        <div className="mitre-grid">
          {MITRE_TACTICS.map((tactic) => (
            <div key={tactic.name} className="mitre-col">
              <div className="mitre-col-head">{tactic.name}</div>
              {tactic.techniques.map((tech) => {
                const matches = alertCountsByMitre[tech.id] || [];
                const active = matches.length > 0;
                const isSelected = selectedTech?.id === tech.id;
                return (
                  <button
                    type="button"
                    key={tech.id}
                    className={`mitre-cell ${active ? 'hit' : ''} ${
                      matches.some((m) => m.severity === 'Critical') ? 'critical' : ''
                    } ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedTech({ ...tech, tactic: tactic.name, matches })}
                  >
                    <code className="mono-xs">{tech.id}</code>
                    <span>{tech.name}</span>
                    {active && <b>{matches.length}</b>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {selectedTech && (
          <div className="mitre-detail-bar">
            <div>
              <strong>
                {selectedTech.id} — {selectedTech.name}
              </strong>
              <small>
                Tactic: {selectedTech.tactic} · {selectedTech.matches.length} alert(s) detected
              </small>
            </div>
            <div className="linked-alerts-row">
              {selectedTech.matches.length === 0 ? (
                <span className="muted">No active alerts mapped to this technique.</span>
              ) : (
                selectedTech.matches.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    className="linked-alert-pill"
                    onClick={() => setSelectedAlertId(a.id)}
                  >
                    <span className="mono-id">{a.id}</span>
                    <span>{a.title}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default ThreatIntelView;
