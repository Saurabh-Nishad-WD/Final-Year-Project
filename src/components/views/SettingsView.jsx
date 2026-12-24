import { RotateCcw, ShieldCheck, KeyRound, Activity, User } from 'lucide-react';
import { useSoc } from '../../context/SocContext';

function SettingsView() {
  const { state, dispatch, resetDemoData, addToast } = useSoc();
  const s = state.settings;

  const update = (patch) => {
    dispatch({ type: 'UPDATE_SETTINGS', payload: patch });
  };

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">SYSTEM CONFIGURATION</p>
          <h1>Settings &amp; Safeguards</h1>
          <p className="heading-subtitle">
            Configure Human-in-the-Loop approval gates, demo telemetry simulation &amp; optional LLM API
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={resetDemoData}
        >
          <RotateCcw size={15} /> Reset Demo Data
        </button>
      </div>

      <div className="settings-grid">
        {/* HITL Policy */}
        <div className="panel settings-card">
          <div className="settings-head">
            <ShieldCheck size={19} className="cyan-text" />
            <div>
              <h3>Human-in-the-Loop Safeguards</h3>
              <p>Require analyst approval before high-impact containment actions</p>
            </div>
          </div>

          <label className="setting-toggle">
            <div>
              <strong>Require approval to block IPs / Domains</strong>
              <small>When enabled, firewall rules stage for analyst approval in the investigation drawer.</small>
            </div>
            <input
              type="checkbox"
              checked={s.requireApprovalForBlock}
              onChange={(e) => {
                update({ requireApprovalForBlock: e.target.checked });
                addToast('Updated IP block approval policy', 'info');
              }}
            />
          </label>

          <label className="setting-toggle">
            <div>
              <strong>Require approval to isolate endpoints</strong>
              <small>Prevents accidental VLAN quarantine on production servers.</small>
            </div>
            <input
              type="checkbox"
              checked={s.requireApprovalForIsolate}
              onChange={(e) => {
                update({ requireApprovalForIsolate: e.target.checked });
                addToast('Updated host isolation approval policy', 'info');
              }}
            />
          </label>
        </div>

        {/* Demo Simulation Controls */}
        <div className="panel settings-card">
          <div className="settings-head">
            <Activity size={19} className="success-text" />
            <div>
              <h3>Live Demo Telemetry</h3>
              <p>Control how simulated SIEM/EDR alerts stream in</p>
            </div>
          </div>

          <label className="setting-toggle">
            <div>
              <strong>Auto-simulate incoming alerts</strong>
              <small>Injects a new realistic attack alert every ~28 seconds during your presentation.</small>
            </div>
            <input
              type="checkbox"
              checked={s.autoSimulate}
              onChange={(e) => {
                update({ autoSimulate: e.target.checked });
                addToast(
                  e.target.checked ? 'Auto-simulation enabled' : 'Auto-simulation paused',
                  'info'
                );
              }}
            />
          </label>

          <div className="info-note">
            <strong>Local Simulation Mode:</strong> By default, Sentinel AI runs 100% offline in the browser with
            deterministic multi-agent tool calls and <code>localStorage</code> persistence—no backend or API key required.
          </div>
        </div>

        {/* Analyst Profile */}
        <div className="panel settings-card">
          <div className="settings-head">
            <User size={19} className="cyan-text" />
            <div>
              <h3>Analyst Profile</h3>
              <p>Displayed in topbar, audit logs, and generated reports</p>
            </div>
          </div>

          <label className="form-field">
            <span>Analyst Name</span>
            <input
              type="text"
              value={s.analystName}
              onChange={(e) => update({ analystName: e.target.value })}
            />
          </label>

          <label className="form-field">
            <span>Role / Title</span>
            <input
              type="text"
              value={s.analystRole}
              onChange={(e) => update({ analystRole: e.target.value })}
            />
          </label>
        </div>

        {/* Optional LLM Integration */}
        <div className="panel settings-card">
          <div className="settings-head">
            <KeyRound size={19} className="warn-text" />
            <div>
              <h3>Optional Live LLM Engine</h3>
              <p>Connect any OpenAI-compatible API endpoint (stored only in your browser)</p>
            </div>
          </div>

          <label className="form-field">
            <span>Inference Provider</span>
            <select
              value={s.llmProvider}
              onChange={(e) => update({ llmProvider: e.target.value })}
            >
              <option value="local">Built-in Local Agent Engine (Recommended for Offline Demo)</option>
              <option value="openai">OpenAI-Compatible Chat Completions API</option>
            </select>
          </label>

          {s.llmProvider === 'openai' && (
            <>
              <label className="form-field">
                <span>API Endpoint URL</span>
                <input
                  type="text"
                  value={s.llmEndpoint}
                  onChange={(e) => update({ llmEndpoint: e.target.value })}
                  placeholder="https://api.openai.com/v1/chat/completions"
                />
              </label>
              <div className="form-row-2">
                <label className="form-field">
                  <span>Model</span>
                  <input
                    type="text"
                    value={s.llmModel}
                    onChange={(e) => update({ llmModel: e.target.value })}
                    placeholder="gpt-4o-mini"
                  />
                </label>
                <label className="form-field">
                  <span>API Key</span>
                  <input
                    type="password"
                    value={s.llmApiKey}
                    onChange={(e) => update({ llmApiKey: e.target.value })}
                    placeholder="sk-..."
                  />
                </label>
              </div>
              <small className="muted">
                Note: Keys are saved strictly in browser localStorage and automatically fall back to the local agent engine if unreachable.
              </small>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default SettingsView;
