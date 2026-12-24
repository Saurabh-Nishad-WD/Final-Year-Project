import {
  LayoutDashboard,
  AlertTriangle,
  ShieldAlert,
  Radar,
  Bot,
  Sparkles,
  FileText,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSoc } from '../context/SocContext';

function Sidebar({ sidebarOpen, setSidebarOpen }) {
  const { state, activeView, setActiveView } = useSoc();

  const openAlertCount = state.alerts.filter((a) => a.status !== 'Resolved').length;
  const activeIncidentCount = state.incidents.filter((i) => i.status !== 'Resolved').length;
  const activeAgentCount = state.agents.filter((ag) => ag.mode !== 'paused').length;

  const mainNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: openAlertCount },
    { id: 'incidents', label: 'Incidents', icon: ShieldAlert, badge: activeIncidentCount, badgeType: 'red' },
    { id: 'intel', label: 'Threat Intel', icon: Radar },
    { id: 'agents', label: 'AI Agents', icon: Bot, badge: `${activeAgentCount}/${state.agents.length}`, badgeType: 'cyan' },
    { id: 'assistant', label: 'SOC Copilot', icon: Sparkles },
  ];

  const systemNav = [
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleSelect = (id) => {
    setActiveView(id);
    setSidebarOpen(false);
  };

  return (
    <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
      <div className="logo">
        <div className="logo-icon">
          <ShieldCheck size={22} />
        </div>
        <div className="logo-text">
          <h2>SENTINEL AI</h2>
          <span>AGENTIC SOC ASSISTANT</span>
        </div>
        <button
          type="button"
          className="close-sidebar"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={20} />
        </button>
      </div>

      <nav>
        <p className="menu-label">OPERATIONS</p>
        {mainNav.map(({ id, label, icon: Icon, badge, badgeType }) => (
          <button
            type="button"
            key={id}
            className={`menu-item ${activeView === id ? 'active' : ''}`}
            onClick={() => handleSelect(id)}
          >
            <Icon size={18} />
            <span>{label}</span>
            {badge !== undefined && (
              <span className={`badge ${badgeType || ''}`}>{badge}</span>
            )}
          </button>
        ))}

        <p className="menu-label system-label">SYSTEM</p>
        {systemNav.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={`menu-item ${activeView === id ? 'active' : ''}`}
            onClick={() => handleSelect(id)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="system-online">
          <span className="online-dot"></span>
          <div>
            <strong>Agents Online ({activeAgentCount}/{state.agents.length})</strong>
            <small>
              {state.settings.llmProvider === 'openai' && state.settings.llmApiKey
                ? 'Live LLM Connected'
                : 'Local Sim Engine Active'}
            </small>
          </div>
        </div>
        <p className="version">SENTINEL AI v2.0 · DEMO MODE</p>
      </div>
    </aside>
  );
}

export default Sidebar;
