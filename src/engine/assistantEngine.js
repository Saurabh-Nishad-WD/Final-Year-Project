/**
 * Live-state Agentic SOC Assistant engine.
 * Reads the current React SOC state directly so answers are grounded in real alerts,
 * incidents, IOCs, blocked IPs, isolated hosts, and agent policies.
 */
export function runLocalAssistant(query, state) {
  const q = query.trim();
  const lower = q.toLowerCase();

  const openAlerts = state.alerts.filter((a) => a.status !== 'Resolved');
  const criticalAlerts = openAlerts.filter((a) => a.severity === 'Critical');
  const highAlerts = openAlerts.filter((a) => a.severity === 'High');
  const activeIncidents = state.incidents.filter((i) => i.status !== 'Resolved');

  // 1. Specific alert investigation query (e.g., ALT-1048)
  const alertMatch = q.match(/ALT-\d{3,5}/i);
  if (alertMatch) {
    const id = alertMatch[0].toUpperCase();
    const alert = state.alerts.find((a) => a.id === id);
    if (!alert) {
      return {
        content: `I searched the live SIEM queue but couldn't find **${id}**. Open alerts currently include: ${openAlerts.slice(0, 5).map((a) => `\`${a.id}\``).join(', ')}.`,
        steps: [
          { agent: 'Detection Agent', tool: 'siem.lookup_alert', detail: `Queried ${id} — 0 results` },
        ],
        actions: [],
      };
    }

    const externalIoc = alert.iocs.find((i) => i.type === 'IP' || i.type === 'Domain');
    const actions = [
      { type: 'investigate', label: `Run Full AI Trace on ${alert.id}`, alertId: alert.id },
      { type: 'open_alert', label: `Open ${alert.id} Drawer`, alertId: alert.id },
    ];
    if (externalIoc && !state.blockedIps.includes(externalIoc.value)) {
      actions.push({
        type: 'block_ioc',
        label: `Block ${externalIoc.value}`,
        target: externalIoc.value,
      });
    }
    if (alert.severity === 'Critical' && !state.isolatedHosts.includes(alert.host)) {
      actions.push({
        type: 'isolate_host',
        label: `Isolate ${alert.host}`,
        target: alert.host,
      });
    }

    return {
      content: [
        `### Alert Assessment: \`${alert.id}\` — ${alert.title}`,
        `- **Severity / Status:** ${alert.severity} · ${alert.status} (Risk Score: **${alert.riskScore}/100**, AI Confidence: **${alert.confidence}%**)`,
        `- **Affected Asset:** \`${alert.host}\` · User: \`${alert.user}\``,
        `- **MITRE ATT&CK:** \`${alert.mitreId}\` — ${alert.mitreName} (*${alert.mitreTactic}*)`,
        `- **Summary:** ${alert.summary}`,
        alert.iocs.length
          ? `- **IOCs:** ${alert.iocs.map((i) => `\`${i.value}\` (${i.verdict}, ${i.score}/100)`).join(', ')}`
          : '- **IOCs:** None attached',
      ].join('\n'),
      steps: [
        { agent: 'Detection Agent', tool: 'siem.lookup_alert', detail: `Fetched ${alert.id} (${alert.source})` },
        { agent: 'Threat Intel Agent', tool: 'mitre.map_technique', detail: `Mapped to ${alert.mitreId} · ${alert.iocs.length} IOCs enriched` },
        { agent: 'Response Agent', tool: 'soar.check_playbooks', detail: `Generated ${actions.length} actionable next steps` },
      ],
      actions,
    };
  }

  // 2. Summarize / overview / critical alerts
  if (
    lower.includes('summar') ||
    lower.includes('critical') ||
    lower.includes('status') ||
    lower.includes('overview') ||
    lower.includes('brief')
  ) {
    const top = [...criticalAlerts, ...highAlerts].slice(0, 4);
    return {
      content: [
        `### Live SOC Situation Brief`,
        `Currently tracking **${openAlerts.length} open alerts** (**${criticalAlerts.length} Critical**, **${highAlerts.length} High**) and **${activeIncidents.length} active incidents**.`,
        `**Containment posture:** ${state.blockedIps.length} blocked IOCs · ${state.isolatedHosts.length} isolated hosts.`,
        '',
        top.length
          ? '**Highest-Priority Alerts:**\n' +
            top
              .map(
                (a) =>
                  `- **${a.id}** [${a.severity}] — ${a.title} (*${a.host}*, \`${a.mitreId}\`)`
              )
              .join('\n')
          : 'All high and critical threats are currently resolved!',
      ].join('\n'),
      steps: [
        { agent: 'Detection Agent', tool: 'siem.aggregate_stats', detail: `${openAlerts.length} open alerts, ${criticalAlerts.length} critical` },
        { agent: 'Correlation Agent', tool: 'incident.list_active', detail: `${activeIncidents.length} active incidents reviewed` },
      ],
      actions: [
        ...(top[0]
          ? [{ type: 'investigate', label: `Investigate ${top[0].id}`, alertId: top[0].id }]
          : []),
        { type: 'navigate', label: 'Open Alerts Queue', view: 'alerts' },
        { type: 'navigate', label: 'Generate Executive Report', view: 'reports' },
      ],
    };
  }

  // 3. Containment recommendation / block / isolate
  if (
    lower.includes('contain') ||
    lower.includes('block') ||
    lower.includes('isolate') ||
    lower.includes('respond') ||
    lower.includes('first')
  ) {
    const ipMatch = q.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
    if (ipMatch) {
      const ip = ipMatch[0];
      const ioc = state.iocs.find((i) => i.value === ip);
      const isBlocked = state.blockedIps.includes(ip);
      return {
        content: isBlocked
          ? `IP \`${ip}\` is **already blocked** on the edge firewall.`
          : `I evaluated IP \`${ip}\`: ${
              ioc
                ? `**${ioc.verdict}** (reputation score **${ioc.score}/100**, source: ${ioc.source}, hits: ${ioc.hits}).`
                : 'Not yet in local Threat Intel feed; can still be added to the edge blocklist.'
            } Recommend applying a firewall deny rule with human approval.`,
        steps: [
          { agent: 'Threat Intel Agent', tool: 'abuseipdb.check_ip', detail: `Looked up ${ip}` },
          { agent: 'Response Agent', tool: 'firewall.check_rule', detail: isBlocked ? 'Already blocked' : 'Rule ready for HITL approval' },
        ],
        actions: isBlocked
          ? []
          : [{ type: 'block_ioc', label: `Approve Block: ${ip}`, target: ip }],
      };
    }

    const unblockedCritical = state.iocs
      .filter((i) => (i.type === 'IP' || i.type === 'Domain') && i.verdict === 'Malicious' && !state.blockedIps.includes(i.value))
      .slice(0, 2);
    const unisolatedCritical = criticalAlerts
      .filter((a) => !state.isolatedHosts.includes(a.host) && !a.host.includes('portal'))
      .slice(0, 2);

    const actions = [
      ...unblockedCritical.map((i) => ({
        type: 'block_ioc',
        label: `Block ${i.value}`,
        target: i.value,
      })),
      ...unisolatedCritical.map((a) => ({
        type: 'isolate_host',
        label: `Isolate ${a.host}`,
        target: a.host,
      })),
    ];

    return {
      content: [
        `### Recommended Containment Priority`,
        actions.length > 0
          ? `Based on live risk scores and kill-chain proximity, I recommend executing these **Human-in-the-Loop** containment actions first:`
          : `All known critical IOCs are blocked and high-risk endpoints are isolated. Nice work!`,
        ...unblockedCritical.map(
          (i) => `- **Block ${i.type}** \`${i.value}\` — score **${i.score}/100** (${i.tags.join(', ')})`
        ),
        ...unisolatedCritical.map(
          (a) => `- **Isolate host** \`${a.host}\` — linked to **${a.id}** (*${a.mitreId}*)`
        ),
      ].join('\n'),
      steps: [
        { agent: 'Correlation Agent', tool: 'graph.blast_radius', detail: 'Ranked exposed hosts & unblocked C2 IOCs' },
        { agent: 'Response Agent', tool: 'soar.propose_containment', detail: `${actions.length} actions staged for approval` },
      ],
      actions,
    };
  }

  // 4. MITRE mapping
  const mitreMatch = q.match(/T\d{4}(?:\.\d{3})?/i);
  if (lower.includes('mitre') || lower.includes('att&ck') || lower.includes('tactic') || mitreMatch) {
    if (mitreMatch) {
      const code = mitreMatch[0].toUpperCase();
      const matched = state.alerts.filter((a) => a.mitreId.toUpperCase() === code);
      return {
        content: matched.length
          ? `### MITRE Technique \`${code}\`\nFound **${matched.length} matching alert(s)** in live telemetry:\n` +
            matched.map((a) => `- **${a.id}** (${a.severity}) — ${a.title} on \`${a.host}\``).join('\n')
          : `Technique \`${code}\` currently has **0 detected alerts** in your active telemetry queue.`,
        steps: [
          { agent: 'Threat Intel Agent', tool: 'mitre.search_coverage', detail: `Scanned live alerts for ${code}` },
        ],
        actions: [{ type: 'navigate', label: 'Open MITRE Matrix', view: 'intel' }],
      };
    }

    const tacticCounts = {};
    openAlerts.forEach((a) => {
      tacticCounts[a.mitreTactic] = (tacticCounts[a.mitreTactic] || 0) + 1;
    });
    return {
      content: [
        `### Active MITRE ATT&CK Coverage`,
        ...Object.entries(tacticCounts)
          .sort((a, b) => b[1] - a[1])
          .map(([tactic, count]) => `- **${tactic}:** ${count} open alert${count > 1 ? 's' : ''}`),
      ].join('\n'),
      steps: [
        { agent: 'Threat Intel Agent', tool: 'mitre.aggregate_tactics', detail: `Mapped ${openAlerts.length} alerts across tactics` },
      ],
      actions: [{ type: 'navigate', label: 'View MITRE Heatmap', view: 'intel' }],
    };
  }

  // 5. Reports / executive summary
  if (lower.includes('report') || lower.includes('pdf') || lower.includes('export') || lower.includes('post-mortem')) {
    return {
      content: `I have prepared live telemetry for your **Executive SOC Briefing**, **Incident Post-Mortem**, and **MITRE Audit**. Open the Reports module to preview, print to PDF, or export Markdown/JSON.`,
      steps: [
        { agent: 'Response Agent', tool: 'ticket.draft_report', detail: `Compiled ${state.alerts.length} alerts & ${state.incidents.length} incidents` },
      ],
      actions: [{ type: 'navigate', label: 'Open Reports Generator', view: 'reports' }],
    };
  }

  // 6. Agent status
  if (lower.includes('agent') || lower.includes('autonomous') || lower.includes('pipeline') || lower.includes('hitl')) {
    return {
      content: [
        `### Multi-Agent Fleet Status`,
        ...state.agents.map(
          (ag) =>
            `- **${ag.name}** — ${ag.status} · Mode: \`${ag.mode.toUpperCase()}\` · ${ag.tasksCompleted} tasks (${ag.accuracy}% acc)`
        ),
      ].join('\n'),
      steps: [
        { agent: 'Detection Agent', tool: 'fleet.health_check', detail: `Queried ${state.agents.length} autonomous agents` },
      ],
      actions: [{ type: 'navigate', label: 'Open AI Agents Console', view: 'agents' }],
    };
  }

  // 7. Specific host check
  const hostMatch = state.alerts.find((a) => lower.includes(a.host.toLowerCase()));
  if (hostMatch) {
    const related = state.alerts.filter((a) => a.host === hostMatch.host);
    const isolated = state.isolatedHosts.includes(hostMatch.host);
    return {
      content: [
        `### Endpoint Posture: \`${hostMatch.host}\``,
        `- **Containment State:** ${isolated ? 'ISOLATED (Quarantined)' : 'Connected to Network'}`,
        `- **Total Alerts:** ${related.length}`,
        ...related.map((a) => `- **${a.id}** [${a.severity}] — ${a.title}`),
      ].join('\n'),
      steps: [
        { agent: 'Correlation Agent', tool: 'edr.host_profile', detail: `Pulled ${related.length} events for ${hostMatch.host}` },
      ],
      actions: isolated
        ? []
        : [{ type: 'isolate_host', label: `Isolate ${hostMatch.host}`, target: hostMatch.host }],
    };
  }

  // 8. Default helpful guidance
  return {
    content: [
      `I analyzed your request against **${openAlerts.length} open alerts**, **${activeIncidents.length} active incidents**, and **${state.iocs.length} Threat Intel IOCs**.`,
      '',
      'Here are concrete things I can do right now:',
      '- **Summarize critical alerts** or check live SOC posture',
      '- **Investigate any alert** by ID (e.g. `Investigate ALT-1048` or `ALT-1046`)',
      '- **Check a host or IP** (e.g. `Check FIN-WS-042` or `Block 185.220.101.44`)',
      '- **Map MITRE ATT&CK** coverage (e.g. `Show MITRE tactics` or `T1059.001`)',
      '- **Recommend containment** actions or open the Reports module',
    ].join('\n'),
    steps: [
      { agent: 'Detection Agent', tool: 'nlp.intent_router', detail: `Parsed query against live SOC context` },
    ],
    actions: [
      { type: 'prompt', label: 'Summarize Critical Threats', prompt: 'Summarize critical alerts' },
      { type: 'prompt', label: 'What to Contain First?', prompt: 'What should I contain first?' },
      { type: 'prompt', label: 'Show MITRE Tactics', prompt: 'Show MITRE tactics' },
    ],
  };
}
