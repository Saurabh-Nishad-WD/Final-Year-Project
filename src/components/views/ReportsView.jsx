import { useMemo, useState } from 'react';
import { Printer, Download, FileCode, FileText } from 'lucide-react';
import { useSoc } from '../../context/SocContext';
import { downloadFile } from '../../utils/format';

function ReportsView() {
  const { state, addToast } = useSoc();
  const [reportType, setReportType] = useState('executive');

  const openAlerts = state.alerts.filter((a) => a.status !== 'Resolved');
  const criticalAlerts = openAlerts.filter((a) => a.severity === 'Critical');
  const activeIncidents = state.incidents.filter((i) => i.status !== 'Resolved');

  const generatedAt = new Date().toLocaleString();

  const markdownReport = useMemo(() => {
    if (reportType === 'executive') {
      return [
        `# Sentinel AI — Executive SOC Briefing`,
        `Generated: ${generatedAt}`,
        `Prepared by: ${state.settings.analystName} (${state.settings.analystRole})`,
        ``,
        `## 1. Security Posture Snapshot`,
        `- Open Alerts: **${openAlerts.length}** (${criticalAlerts.length} Critical)`,
        `- Active Incidents: **${activeIncidents.length}**`,
        `- Blocked Malicious IOCs: **${state.blockedIps.length}**`,
        `- Isolated Endpoints: **${state.isolatedHosts.length}**`,
        ``,
        `## 2. Priority Active Threats`,
        ...openAlerts
          .slice(0, 6)
          .map(
            (a) =>
              `- **${a.id}** [${a.severity}] ${a.title} | Host: \`${a.host}\` | MITRE: \`${a.mitreId}\` | Status: ${a.status}`
          ),
        ``,
        `## 3. Recommended Actions`,
        `1. Approve firewall blocks for uncontained C2 and brute-force IPs.`,
        `2. Rotate credentials for accounts linked to Credential Access alerts.`,
        `3. Complete forensic review of isolated hosts prior to VLAN restoration.`,
      ].join('\n');
    }

    if (reportType === 'mitre') {
      const grouped = {};
      state.alerts.forEach((a) => {
        grouped[a.mitreTactic] = [...(grouped[a.mitreTactic] || []), a];
      });
      return [
        `# MITRE ATT&CK Coverage Audit`,
        `Generated: ${generatedAt}`,
        ``,
        ...Object.entries(grouped).flatMap(([tactic, list]) => [
          `## ${tactic} (${list.length})`,
          ...list.map((a) => `- \`${a.mitreId}\` ${a.mitreName} — **${a.id}** (${a.severity}, ${a.host})`),
          ``,
        ]),
      ].join('\n');
    }

    return [
      `# AI Agent Audit Trail Report`,
      `Generated: ${generatedAt}`,
      ``,
      `## Agent Fleet Summary`,
      ...state.agents.map(
        (ag) => `- **${ag.name}** | Mode: ${ag.mode.toUpperCase()} | Tasks: ${ag.tasksCompleted} | Accuracy: ${ag.accuracy}%`
      ),
      ``,
      `## Recent Execution Trace`,
      ...state.agentLogs.slice(0, 15).map((l) => `- [${l.time}] **${l.agent}** \`${l.tool}\`: ${l.message}`),
    ].join('\n');
  }, [reportType, state, openAlerts, criticalAlerts, activeIncidents, generatedAt]);

  const handleExportMd = () => {
    downloadFile(`sentinel-ai-${reportType}-report.md`, markdownReport, 'text/markdown');
    addToast('Downloaded Markdown report', 'success');
  };

  const handleExportJson = () => {
    const payload = {
      generatedAt,
      reportType,
      summary: {
        openAlerts: openAlerts.length,
        criticalAlerts: criticalAlerts.length,
        activeIncidents: activeIncidents.length,
        blockedIps: state.blockedIps,
        isolatedHosts: state.isolatedHosts,
      },
      alerts: state.alerts,
      incidents: state.incidents,
      agentLogs: state.agentLogs,
    };
    downloadFile(`sentinel-ai-${reportType}.json`, JSON.stringify(payload, null, 2), 'application/json');
    addToast('Exported JSON telemetry bundle', 'success');
  };

  return (
    <section className="view-section">
      <div className="page-heading no-print">
        <div>
          <p className="heading-label">REPORTING &amp; COMPLIANCE</p>
          <h1>SOC Reports Generator</h1>
          <p className="heading-subtitle">
            Auto-compiled briefings built directly from live alerts, incidents &amp; AI audit logs
          </p>
        </div>
        <div className="heading-actions">
          <button type="button" className="btn-secondary sm" onClick={handleExportJson}>
            <FileCode size={14} /> Export JSON
          </button>
          <button type="button" className="btn-secondary sm" onClick={handleExportMd}>
            <Download size={14} /> Download .MD
          </button>
          <button
            type="button"
            className="btn-primary sm"
            onClick={() => window.print()}
          >
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Selector */}
      <div className="report-tabs no-print">
        {[
          { id: 'executive', label: 'Executive SOC Briefing' },
          { id: 'mitre', label: 'MITRE ATT&CK Audit' },
          { id: 'agents', label: 'AI Agent Audit Trail' },
        ].map((t) => (
          <button
            type="button"
            key={t.id}
            className={`report-tab ${reportType === t.id ? 'active' : ''}`}
            onClick={() => setReportType(t.id)}
          >
            <FileText size={15} /> {t.label}
          </button>
        ))}
      </div>

      {/* Printable Preview Sheet */}
      <article className="panel report-sheet">
        <header className="report-header">
          <div>
            <p className="heading-label">SENTINEL AI · SECURITY OPERATIONS REPORT</p>
            <h2>
              {reportType === 'executive'
                ? 'Executive SOC Briefing'
                : reportType === 'mitre'
                ? 'MITRE ATT&CK Coverage Audit'
                : 'AI Agent Decision Audit Trail'}
            </h2>
            <p className="muted">
              Generated {generatedAt} · Prepared by {state.settings.analystName} ({state.settings.analystRole})
            </p>
          </div>
          <span className="meta-pill cyan-pill">CONFIDENTIAL</span>
        </header>

        <div className="report-kpi-row">
          <div>
            <small>Open Alerts</small>
            <strong>{openAlerts.length}</strong>
          </div>
          <div>
            <small>Critical</small>
            <strong className="danger-text">{criticalAlerts.length}</strong>
          </div>
          <div>
            <small>Active Incidents</small>
            <strong className="warn-text">{activeIncidents.length}</strong>
          </div>
          <div>
            <small>Blocked IOCs</small>
            <strong className="success-text">{state.blockedIps.length}</strong>
          </div>
          <div>
            <small>Isolated Hosts</small>
            <strong className="cyan-text">{state.isolatedHosts.length}</strong>
          </div>
        </div>

        {reportType === 'executive' && (
          <>
            <div className="report-block">
              <h3>Priority Threat Summary</h3>
              <table className="soc-table compact">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Severity</th>
                    <th>Host</th>
                    <th>MITRE</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {openAlerts.slice(0, 7).map((a) => (
                    <tr key={a.id}>
                      <td className="mono-id">{a.id}</td>
                      <td>{a.title}</td>
                      <td>
                        <span className={`severity ${a.severity.toLowerCase()}`}>{a.severity}</span>
                      </td>
                      <td>{a.host}</td>
                      <td><code>{a.mitreId}</code></td>
                      <td>{a.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="report-block">
              <h3>Containment &amp; Next-Step Recommendations</h3>
              <ul className="report-list">
                <li>Enforce edge firewall denies for malicious C2 and SSH brute-force IOCs identified by Threat Intel Agent.</li>
                <li>Rotate credentials and invalidate active SSO tokens for accounts linked to Credential Access alerts.</li>
                <li>Keep isolated hosts quarantined until EDR forensic sweeps confirm zero persistence artifacts.</li>
              </ul>
            </div>
          </>
        )}

        {reportType === 'mitre' && (
          <div className="report-block">
            <h3>Detected Techniques Mapped to Alerts</h3>
            <table className="soc-table compact">
              <thead>
                <tr>
                  <th>Tactic</th>
                  <th>Technique ID</th>
                  <th>Technique</th>
                  <th>Alert</th>
                  <th>Host</th>
                  <th>Severity</th>
                </tr>
              </thead>
              <tbody>
                {state.alerts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.mitreTactic}</td>
                    <td><code>{a.mitreId}</code></td>
                    <td>{a.mitreName}</td>
                    <td className="mono-id">{a.id}</td>
                    <td>{a.host}</td>
                    <td>
                      <span className={`severity ${a.severity.toLowerCase()}`}>{a.severity}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportType === 'agents' && (
          <div className="report-block">
            <h3>Autonomous Agent Actions Audit Log</h3>
            <table className="soc-table compact">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Agent</th>
                  <th>Tool</th>
                  <th>Alert</th>
                  <th>Decision / Finding</th>
                </tr>
              </thead>
              <tbody>
                {state.agentLogs.slice(0, 15).map((log) => (
                  <tr key={log.id}>
                    <td className="mono-time">{log.time}</td>
                    <td><strong>{log.agent}</strong></td>
                    <td><code className="tool-pill">{log.tool}</code></td>
                    <td className="mono-id">{log.alertId || '—'}</td>
                    <td>{log.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}

export default ReportsView;
