import { useState } from 'react';
import { X, Zap, Play } from 'lucide-react';
import { ATTACK_SCENARIOS } from '../data/initialData';
import { useSoc } from '../context/SocContext';

function SimulateModal() {
  const { simulateOpen, setSimulateOpen, simulateScenario } = useSoc();
  const [autoInvestigate, setAutoInvestigate] = useState(true);

  if (!simulateOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setSimulateOpen(false)}>
      <div className="sim-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="heading-label">LIVE DEMO SIMULATOR</p>
            <h3>Inject Simulated Cyberattack</h3>
          </div>
          <button
            type="button"
            className="icon-close"
            onClick={() => setSimulateOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <p className="modal-desc">
          Pick an attack scenario to inject a live SIEM/EDR alert and watch the 4 autonomous AI agents
          investigate, map MITRE ATT&amp;CK, and propose Human-in-the-Loop containment.
        </p>

        <label className="toggle-line">
          <input
            type="checkbox"
            checked={autoInvestigate}
            onChange={(e) => setAutoInvestigate(e.target.checked)}
          />
          <span>Automatically launch Multi-Agent AI investigation drawer</span>
        </label>

        <div className="scenario-grid">
          {ATTACK_SCENARIOS.map((sc) => (
            <div key={sc.id} className="scenario-card">
              <div className="scenario-top">
                <span className={`severity ${sc.severity.toLowerCase()}`}>{sc.severity}</span>
                <span className="meta-pill">{sc.mitreId}</span>
              </div>
              <h4>{sc.name}</h4>
              <p>{sc.summary}</p>
              <div className="scenario-foot">
                <small>
                  Host: <code>{sc.host}</code>
                </small>
                <button
                  type="button"
                  className="btn-primary sm"
                  onClick={() =>
                    simulateScenario(sc.id, { openDrawer: true, autoInvestigate })
                  }
                >
                  <Play size={13} /> Launch
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="modal-footer-note">
          <Zap size={14} /> Safe local simulation — zero real network or system actions are executed.
        </div>
      </div>
    </div>
  );
}

export default SimulateModal;
