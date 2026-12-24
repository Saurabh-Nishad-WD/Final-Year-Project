/**
 * Deterministic multi-agent investigation builder.
 * Simulates the real 4-agent SOC pipeline:
 * Detection & Triage -> Threat Intel -> Correlation & Forensics -> Response & Containment
 */
export function buildInvestigationPlan(alert, state) {
  const existingIncident = state.incidents.find(
    (inc) => inc.id === alert.incidentId || inc.alertIds.includes(alert.id)
  );
  const externalIoc =
    alert.iocs.find((i) => i.type === 'IP' && !i.value.startsWith('10.')) ||
    alert.iocs.find((i) => i.type === 'Domain') ||
    alert.iocs[0];

  const isInternalHost = alert.host && !alert.host.includes('portal') && !alert.host.includes('gateway');
  const alreadyBlocked = externalIoc
    ? state.blockedIps.includes(externalIoc.value)
    : false;
  const alreadyIsolated = state.isolatedHosts.includes(alert.host);

  const isHighRisk = alert.severity === 'Critical' || alert.severity === 'High';

  const steps = [
    {
      agent: 'Detection & Triage Agent',
      agentId: 'detection',
      tool: alert.source.includes('EDR') ? 'edr.get_process_tree' : 'siem.query_logs',
      latencyMs: 620,
      finding: `Validated telemetry for ${alert.id} on host ${alert.host} (user: ${alert.user}). Rule confidence ${alert.confidence}% with risk score ${alert.riskScore}/100.`,
      evidence: `MITRE ${alert.mitreId} (${alert.mitreName}) · ${alert.source}`,
    },
    {
      agent: 'Threat Intel Agent',
      agentId: 'intel',
      tool: externalIoc?.type === 'Domain' ? 'dns.passive_history' : 'abuseipdb.check_ip',
      latencyMs: 880,
      finding: externalIoc
        ? `IOC ${externalIoc.value} rated ${externalIoc.verdict.toUpperCase()} (${externalIoc.score}/100) across threat feeds. Mapped to tactic "${alert.mitreTactic}".`
        : `No external malicious IOC present; behavioral anomaly mapped to "${alert.mitreTactic}" (${alert.mitreId}).`,
      evidence: externalIoc ? `${externalIoc.type}: ${externalIoc.value} (${externalIoc.score}/100)` : 'Behavioral heuristic match',
    },
    {
      agent: 'Correlation & Forensics Agent',
      agentId: 'correlation',
      tool: 'graph.correlate_entities',
      latencyMs: 1020,
      finding: existingIncident
        ? `Correlated with active incident ${existingIncident.id} ("${existingIncident.title}") affecting ${existingIncident.affectedHosts.join(', ')}.`
        : `Checked 24h entity graph for ${alert.host} and ${alert.user}. ${
            isHighRisk
              ? 'No duplicate incident found — recommending escalation to a new tracked incident.'
              : 'Isolated low-to-medium event; recommend analyst acknowledgement or monitoring.'
          }`,
      evidence: existingIncident ? `Linked to ${existingIncident.id}` : 'Entity graph scan complete',
    },
  ];

  const proposedActions = [];

  if (externalIoc && (externalIoc.type === 'IP' || externalIoc.type === 'Domain') && !alreadyBlocked) {
    proposedActions.push({
      id: `ACT-${alert.id}-BLK`,
      type: 'block_ioc',
      label: `Block ${externalIoc.type} ${externalIoc.value}`,
      detail: 'Push deny rule to Edge Firewall & DNS Sinkhole',
      target: externalIoc.value,
      riskLevel: 'high',
      status: 'pending',
    });
  }

  if (isInternalHost && isHighRisk && !alreadyIsolated) {
    proposedActions.push({
      id: `ACT-${alert.id}-ISO`,
      type: 'isolate_host',
      label: `Isolate host ${alert.host}`,
      detail: 'Quarantine endpoint from corporate VLAN while preserving EDR tunnel',
      target: alert.host,
      riskLevel: 'high',
      status: 'pending',
    });
  }

  if (alert.source.includes('IAM') || alert.mitreId === 'T1078.004') {
    proposedActions.push({
      id: `ACT-${alert.id}-REV`,
      type: 'revoke_session',
      label: `Revoke SSO tokens for ${alert.user}`,
      detail: 'Invalidate active refresh tokens and force MFA re-enrollment',
      target: alert.user,
      riskLevel: 'medium',
      status: 'pending',
    });
  }

  if (!existingIncident && isHighRisk) {
    proposedActions.push({
      id: `ACT-${alert.id}-ESC`,
      type: 'escalate',
      label: `Escalate ${alert.id} to Incident`,
      detail: 'Create tracked incident with full agent timeline & evidence',
      target: alert.id,
      riskLevel: 'low',
      status: 'pending',
    });
  }

  steps.push({
    agent: 'Response & Containment Agent',
    agentId: 'response',
    tool: proposedActions.length > 0 ? 'soar.propose_containment' : 'ticket.draft_summary',
    latencyMs: 590,
    finding:
      proposedActions.length > 0
        ? `Prepared ${proposedActions.length} containment action${proposedActions.length > 1 ? 's' : ''} (${proposedActions.map((a) => a.label).join('; ')}). Respects HITL policy before execution.`
        : `No destructive containment required; existing safeguards cover ${alert.host}.`,
    evidence: proposedActions.length > 0 ? 'Playbook generated' : 'Monitor & close',
  });

  const verdict =
    alert.severity === 'Critical'
      ? 'True Positive — Critical Containment Needed'
      : alert.severity === 'High'
      ? 'Likely True Positive — Investigate & Contain'
      : alert.severity === 'Medium'
      ? 'Suspicious — Monitor & Validate'
      : 'Benign / Authorized Activity Likely';

  return {
    verdict,
    steps,
    proposedActions,
  };
}
