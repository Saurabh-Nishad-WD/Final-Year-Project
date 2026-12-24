import { Radar, Zap, BrainCircuit, GitBranch, Bot } from 'lucide-react';
import { useSoc } from '../context/SocContext';

const ICONS = {
  detection: Radar,
  intel: BrainCircuit,
  correlation: GitBranch,
  response: Zap,
};

function AIAgents() {
  const { state, setActiveView } = useSoc();

  return (
    <div className="panel agents-panel">
      <div className="panel-title">
        <div>
          <h3>Autonomous AI Agents</h3>
          <p>Multi-agent SOC pipeline</p>
        </div>
        <button
          type="button"
          className="view-all"
          onClick={() => setActiveView('agents')}
        >
          Manage Fleet
        </button>
      </div>

      <div className="agents-list">
        {state.agents.map((agent) => {
          const Icon = ICONS[agent.id] || Bot;
          return (
            <div className="agent-item" key={agent.id}>
              <div className="agent-icon">
                <Icon size={18} />
              </div>

              <div className="agent-content">
                <strong>{agent.name}</strong>
                <span>
                  <i className={`agent-dot ${agent.mode === 'paused' ? 'paused' : ''}`}></i>
                  {agent.status} · <em className="mode-tag">{agent.mode.toUpperCase()}</em> · {agent.tasksCompleted} tasks
                </span>
              </div>

              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setActiveView('agents')}
              >
                Open
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default AIAgents;
