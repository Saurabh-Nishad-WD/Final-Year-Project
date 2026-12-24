import { Zap, Sparkles, ShieldCheck, Activity } from 'lucide-react';
import StatCard from '../StatCard';
import ThreatActivity from '../ThreatActivity';
import Alerts from '../Alerts';
import AIAgents from '../AIAgents';
import { useSoc } from '../../context/SocContext';

function DashboardView() {
  const {
    state,
    setActiveView,
    setSimulateOpen,
    setCopilotOpen,
    sendAssistantMessage,
    setSelectedAlertId,
  } = useSoc();

  const openAlerts = state.alerts.filter((a) => a.status !== 'Resolved');
  const criticalCount = openAlerts.filter((a) => a.severity === 'Critical').length;
  const activeIncidents = state.incidents.filter((i) => i.status !== 'Resolved');
  const avgAccuracy = (
    state.agents.reduce((sum, ag) => sum + ag.accuracy, 0) / state.agents.length
  ).toFixed(1);

  const healthMetrics = [
    { name: 'SIEM Ingestion', value: 96 },
    { name: 'EDR Sensors', value: 99 },
    { name: 'Network / NDR', value: 94 },
    { name: 'AI Agent Engine', value: 98 },
  ];

  const recentLogs = state.agentLogs.slice(0, 4);

  return (
    <section className="view-section">
      <div className="page-heading">
        <div>
          <p className="heading-label">SECURITY OPERATIONS CENTER</p>
          <h1>Agentic AI SOC Dashboard</h1>
          <p className="heading-subtitle">
            Autonomous threat detection, multi-agent investigation &amp; Human-in-the-Loop response
          </p>
        </div>

        <div className="heading-actions">
          <div className="soc-online">
            <span></span>
            SOC STATUS: ONLINE
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setSimulateOpen(true)}
          >
            <Zap size={15} /> Simulate Attack
          </button>
        </div>
      </div>

      {/* Live KPI Cards */}
      <div className="stats-grid">
        <StatCard
          title="Open Alerts"
          value={openAlerts.length}
          change={`${state.alerts.length} total tracked`}
          type="blue"
          onClick={() => setActiveView('alerts')}
        />
        <StatCard
          title="Critical Threats"
          value={criticalCount}
          change={criticalCount > 0 ? 'Requires immediate triage' : 'Zero uncontained criticals'}
          type="red"
          tone={criticalCount > 0 ? 'danger' : 'success'}
          onClick={() => setActiveView('alerts')}
        />
        <StatCard
          title="Active Incidents"
          value={activeIncidents.length}
          change={`${state.isolatedHosts.length} isolated host(s)`}
          type="orange"
          tone="warn"
          onClick={() => setActiveView('incidents')}
        />
        <StatCard
          title="AI Fleet Accuracy"
          value={`${avgAccuracy}%`}
          change={`${state.blockedIps.length} IOCs blocked`}
          type="green"
          onClick={() => setActiveView('agents')}
        />
      </div>

      {/* Quick AI Prompt Strip */}
      <div className="quick-ai-strip">
        <div className="quick-ai-label">
          <Sparkles size={16} />
          <span>Quick AI Assistant</span>
        </div>
        <div className="quick-ai-chips">
          {[
            'Summarize critical alerts',
            'Investigate ALT-1048',
            'What should I contain first?',
            'Show MITRE tactics',
          ].map((prompt) => (
            <button
              type="button"
              key={prompt}
              className="prompt-chip"
              onClick={() => {
                setCopilotOpen(true);
                sendAssistantMessage(prompt);
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Main Dashboard Grid */}
      <div className="dashboard-grid">
        <ThreatActivity />

        <div className="panel system-panel">
          <div className="panel-title">
            <div>
              <h3>System Health</h3>
              <p>Infrastructure &amp; containment posture</p>
            </div>
            <span className="health-status">● HEALTHY</span>
          </div>

          <div className="health-list">
            {healthMetrics.map((m) => (
              <div className="health-item" key={m.name}>
                <div className="health-name">
                  <span>{m.name}</span>
                  <b>{m.value}%</b>
                </div>
                <div className="progress">
                  <span style={{ width: `${m.value}%` }}></span>
                </div>
              </div>
            ))}
          </div>

          <div className="posture-mini-grid">
            <div>
              <ShieldCheck size={15} />
              <span><b>{state.blockedIps.length}</b> Blocked IOCs</span>
            </div>
            <div>
              <Activity size={15} />
              <span><b>{state.isolatedHosts.length}</b> Isolated Hosts</span>
            </div>
          </div>
        </div>

        <Alerts />
        <AIAgents />
      </div>

      {/* Live Agent Activity Feed */}
      <div className="panel feed-panel">
        <div className="panel-title">
          <div>
            <h3>Live Agent Decision Stream</h3>
            <p>Recent autonomous tool calls &amp; containment actions</p>
          </div>
          <button
            type="button"
            className="view-all"
            onClick={() => setActiveView('agents')}
          >
            Full Audit Log
          </button>
        </div>
        <div className="feed-list">
          {recentLogs.map((log) => (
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

export default DashboardView;
