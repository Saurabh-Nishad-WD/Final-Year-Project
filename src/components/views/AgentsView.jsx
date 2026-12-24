import {
  Radar,
  BrainCircuit,
  GitBranch,
  Zap,
  ArrowRight,
  Activity,
  Terminal,
} from 'lucide-react';
import { useSoc } from '../../context/SocContext';

const ICONS = {
  detection: Radar,
  intel: BrainCircuit,
  correlation: GitBranch,
  response: Zap,
};

function AgentsView() {
  const { state, dispatch, setSelectedAlertId, setSimulateOpen, addToast } = useSoc();

  const handleMode = (agentId, mode, name) => {
    dispatch({ type: 'SET_AGENT_MODE', agentId, mode });
    addToast(`${name} set to ${mode.toUpperCase()} mode`, 'info');
  };

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">MULTI-AGENT ORCHESTRATION</p>
          <h1>Autonomous AI Agents</h1>
          <p className="heading-subtitle">
            Inspect the 4-stage agent pipeline, tool registries &amp; Human-in-the-Loop autonomy policies
          </p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setSimulateOpen(true)}
          >
            <Zap size={15} /> Test Pipeline Live
          </button>
        </div>
      </div>

      {/* Pipeline Architecture Strip */}
      <div className="panel pipeline-panel">
        <div className="panel-title">
          <div>
            <h3>Agentic Investigation Pipeline</h3>
            <p>Sequential tool-calling handoff from raw telemetry to verified containment</p>
          </div>
          <span className="meta-pill cyan-pill">ORCHESTRATOR: ACTIVE</span>
        </div>

        <div className="pipeline-flow">
          {state.agents.map((ag, idx) => {
            const Icon = ICONS[ag.id] || Activity;
            return (
              <div key={ag.id} className="pipeline-stage-wrap">
                <div className={`pipeline-stage ${ag.mode === 'paused' ? 'paused' : ''}`}>
                  <div className="stage-num">0{idx + 1}</div>
                  <div className="stage-icon">
                    <Icon size={20} />
                  </div>
                  <strong>{ag.name.replace(' & ', ' / ').split(' Agent')[0]}</strong>
                  <small>{ag.mode === 'hitl' ? 'Human Approval' : ag.mode.toUpperCase()}</small>
                </div>
                {idx < state.agents.length - 1 && (
                  <ArrowRight className="pipeline-arrow" size={18} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Agent Cards Grid */}
      <div className="agents-detail-grid">
        {state.agents.map((ag) => {
          const Icon = ICONS[ag.id] || Activity;
          return (
            <div key={ag.id} className="panel agent-card-lg">
              <div className="agent-card-top">
                <div className="agent-icon lg">
                  <Icon size={21} />
                </div>
                <div className="agent-card-head">
                  <h3>{ag.name}</h3>
                  <span>
                    <i className={`agent-dot ${ag.mode === 'paused' ? 'paused' : ''}`}></i>
                    {ag.status} · <code className="mono-xs">{ag.model}</code>
                  </span>
                </div>
              </div>

              <p className="agent-role-desc">{ag.role}</p>

              <div className="agent-kpis">
                <div>
                  <small>Tasks Run</small>
                  <strong>{ag.tasksCompleted}</strong>
                </div>
                <div>
                  <small>Avg Latency</small>
                  <strong>{ag.avgLatencyMs}ms</strong>
                </div>
                <div>
                  <small>Accuracy</small>
                  <strong className="success-text">{ag.accuracy}%</strong>
                </div>
              </div>

              <div className="tool-registry">
                <small>Registered Tools</small>
                <div className="tag-row">
                  {ag.tools.map((t) => (
                    <code key={t} className="tool-pill">
                      {t}
                    </code>
                  ))}
                </div>
              </div>

              <div className="autonomy-switch">
                <small>Autonomy Mode:</small>
                <div className="segmented">
                  {['auto', 'hitl', 'paused'].map((m) => (
                    <button
                      type="button"
                      key={m}
                      className={ag.mode === m ? 'active' : ''}
                      onClick={() => handleMode(ag.id, m, ag.name)}
                    >
                      {m === 'auto' ? 'Auto' : m === 'hitl' ? 'HITL' : 'Paused'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Execution Log */}
      <div className="panel table-panel">
        <div className="panel-title">
          <div>
            <h3>Agent Execution Trace Log</h3>
            <p>{state.agentLogs.length} recorded tool invocations in current session</p>
          </div>
          <Terminal size={18} className="cyan-text" />
        </div>

        <div className="feed-list scrollable-log">
          {state.agentLogs.map((log) => (
            <div className="feed-row" key={log.id}>
              <span className="mono-time">{log.time}</span>
              <strong className="feed-agent">{log.agent}</strong>
              <code className="tool-pill">{log.tool}</code>
              <span className="feed-msg">{log.message}</span>
              {log.alertId && (
                <button
                  type="button"
                  className="text-link mono-id"
                  onClick={() => setSelectedAlertId(log.alertId)}
                >
                  {log.alertId}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default AgentsView;
