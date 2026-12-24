import { createContext, useContext, useEffect, useReducer, useRef, useState } from 'react';
import {
  ATTACK_SCENARIOS,
  DEFAULT_SETTINGS,
  INITIAL_AGENTS,
  INITIAL_AGENT_LOGS,
  INITIAL_ALERTS,
  INITIAL_INCIDENTS,
  INITIAL_IOCS,
  INITIAL_MESSAGES,
} from '../data/initialData';
import { buildInvestigationPlan } from '../engine/agentEngine';
import { runLocalAssistant } from '../engine/assistantEngine';
import { clockTime, shortTime } from '../utils/format';

const STORAGE_KEY = 'sentinel_ai_soc_state_v1';

const SocContext = createContext(null);

function createInitialState() {
  return {
    alerts: INITIAL_ALERTS,
    incidents: INITIAL_INCIDENTS,
    iocs: INITIAL_IOCS,
    agents: INITIAL_AGENTS,
    agentLogs: INITIAL_AGENT_LOGS,
    blockedIps: ['4d186321c1a7f0f354b297e8914ab240e5c8f112', '9b74c9897bac770ffc029102a200c5de0b90fa41'],
    isolatedHosts: ['HR-LAP-019'],
    revokedUsers: [],
    messages: INITIAL_MESSAGES,
    notifications: [
      {
        id: 'NOT-1',
        title: 'Critical alert ALT-1048 awaiting AI triage',
        time: '2m ago',
        read: false,
        alertId: 'ALT-1048',
        level: 'Critical',
      },
      {
        id: 'NOT-2',
        title: 'Cobalt Strike beacon detected on APP-SRV-11',
        time: '11m ago',
        read: false,
        alertId: 'ALT-1046',
        level: 'Critical',
      },
      {
        id: 'NOT-3',
        title: 'Response Agent isolated HR-LAP-019 automatically',
        time: '58m ago',
        read: true,
        alertId: 'ALT-1042',
        level: 'Info',
      },
    ],
    settings: DEFAULT_SETTINGS,
    nextAlertNum: 1049,
    nextIncidentNum: 207,
    nextIocNum: 10,
    activityDelta: 0,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return {
      ...createInitialState(),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return createInitialState();
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'RESET_DEMO':
      return createInitialState();

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
      };

    case 'ADD_LOG':
      return {
        ...state,
        agentLogs: [
          {
            id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            time: clockTime(),
            ...action.payload,
          },
          ...state.agentLogs,
        ].slice(0, 80),
      };

    case 'INCREMENT_AGENT_TASK':
      return {
        ...state,
        agents: state.agents.map((ag) =>
          ag.id === action.agentId
            ? {
                ...ag,
                tasksCompleted: ag.tasksCompleted + 1,
                status: action.status || ag.status,
              }
            : ag
        ),
      };

    case 'SET_AGENT_STATUS':
      return {
        ...state,
        agents: state.agents.map((ag) =>
          ag.id === action.agentId ? { ...ag, status: action.status } : ag
        ),
      };

    case 'SET_AGENT_MODE':
      return {
        ...state,
        agents: state.agents.map((ag) =>
          ag.id === action.agentId
            ? {
                ...ag,
                mode: action.mode,
                status: action.mode === 'paused' ? 'Paused' : ag.id === 'intel' ? 'Monitoring' : 'Active',
              }
            : ag
        ),
      };

    case 'UPDATE_ALERT_STATUS':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          action.ids.includes(a.id) ? { ...a, status: action.status } : a
        ),
      };

    case 'UPDATE_ALERT_INVESTIGATION':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          a.id === action.alertId
            ? {
                ...a,
                status: action.alertStatus || a.status,
                investigation: {
                  ...a.investigation,
                  ...action.investigation,
                },
              }
            : a
        ),
      };

    case 'APPEND_INVESTIGATION_STEP':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          a.id === action.alertId
            ? {
                ...a,
                status: a.status === 'New' ? 'Investigating' : a.status,
                investigation: {
                  ...a.investigation,
                  steps: [...(a.investigation?.steps || []), action.step],
                },
              }
            : a
        ),
      };

    case 'UPDATE_PROPOSED_ACTION':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          a.id === action.alertId
            ? {
                ...a,
                investigation: {
                  ...a.investigation,
                  proposedActions: (a.investigation?.proposedActions || []).map((act) =>
                    act.id === action.actionId ? { ...act, status: action.status } : act
                  ),
                },
              }
            : a
        ),
      };

    case 'BLOCK_IOC': {
      const value = action.value;
      const blockedIps = state.blockedIps.includes(value)
        ? state.blockedIps
        : [value, ...state.blockedIps];
      const iocs = state.iocs.map((ioc) =>
        ioc.value === value ? { ...ioc, blocked: true } : ioc
      );
      return { ...state, blockedIps, iocs };
    }

    case 'UNBLOCK_IOC': {
      const value = action.value;
      return {
        ...state,
        blockedIps: state.blockedIps.filter((v) => v !== value),
        iocs: state.iocs.map((ioc) =>
          ioc.value === value ? { ...ioc, blocked: false } : ioc
        ),
      };
    }

    case 'ADD_IOC':
      return {
        ...state,
        iocs: [
          {
            id: `IOC-${String(state.nextIocNum).padStart(2, '0')}`,
            firstSeen: new Date().toISOString().slice(0, 10),
            hits: 1,
            relatedAlerts: [],
            blocked: false,
            ...action.payload,
          },
          ...state.iocs,
        ],
        nextIocNum: state.nextIocNum + 1,
      };

    case 'ISOLATE_HOST':
      return {
        ...state,
        isolatedHosts: state.isolatedHosts.includes(action.host)
          ? state.isolatedHosts
          : [action.host, ...state.isolatedHosts],
      };

    case 'UNISOLATE_HOST':
      return {
        ...state,
        isolatedHosts: state.isolatedHosts.filter((h) => h !== action.host),
      };

    case 'REVOKE_USER':
      return {
        ...state,
        revokedUsers: state.revokedUsers.includes(action.user)
          ? state.revokedUsers
          : [action.user, ...state.revokedUsers],
      };

    case 'CREATE_INCIDENT': {
      const id = `INC-${state.nextIncidentNum}`;
      const newInc = {
        id,
        status: 'New',
        owner: 'Analyst',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        affectedHosts: [],
        mitreIds: [],
        alertIds: [],
        timeline: [
          { time: shortTime(), actor: action.actor || 'Analyst', event: `Incident ${id} created: ${action.payload.title}` },
        ],
        notes: [],
        ...action.payload,
      };
      const alerts = state.alerts.map((a) =>
        newInc.alertIds.includes(a.id) ? { ...a, incidentId: id, status: 'Investigating' } : a
      );
      return {
        ...state,
        incidents: [newInc, ...state.incidents],
        alerts,
        nextIncidentNum: state.nextIncidentNum + 1,
      };
    }

    case 'UPDATE_INCIDENT_STATUS':
      return {
        ...state,
        incidents: state.incidents.map((inc) =>
          inc.id === action.incidentId
            ? {
                ...inc,
                status: action.status,
                updatedAt: new Date().toISOString(),
                timeline: [
                  ...inc.timeline,
                  {
                    time: shortTime(),
                    actor: action.actor || 'Analyst',
                    event: `Status updated to ${action.status}.`,
                  },
                ],
              }
            : inc
        ),
      };

    case 'ADD_INCIDENT_NOTE':
      return {
        ...state,
        incidents: state.incidents.map((inc) =>
          inc.id === action.incidentId
            ? {
                ...inc,
                updatedAt: new Date().toISOString(),
                notes: [
                  ...inc.notes,
                  { author: action.author, time: shortTime(), text: action.text },
                ],
              }
            : inc
        ),
      };

    case 'INJECT_ALERT': {
      const alert = action.alert;
      const newIoc = alert.iocs?.[0];
      const existingIoc = newIoc && state.iocs.some((i) => i.value === newIoc.value);
      const iocs =
        newIoc && !existingIoc
          ? [
              {
                id: `IOC-${String(state.nextIocNum).padStart(2, '0')}`,
                ...newIoc,
                source: 'Live Simulation Feed',
                tags: ['Simulated', alert.mitreId],
                hits: 1,
                blocked: false,
                firstSeen: new Date().toISOString().slice(0, 10),
                relatedAlerts: [alert.id],
              },
              ...state.iocs,
            ]
          : state.iocs;
      return {
        ...state,
        alerts: [alert, ...state.alerts],
        iocs,
        nextAlertNum: state.nextAlertNum + 1,
        nextIocNum: newIoc && !existingIoc ? state.nextIocNum + 1 : state.nextIocNum,
        activityDelta: state.activityDelta + 14,
        notifications: [
          {
            id: `NOT-${Date.now()}`,
            title: `${alert.severity} alert ${alert.id}: ${alert.title}`,
            time: 'Just now',
            read: false,
            alertId: alert.id,
            level: alert.severity,
          },
          ...state.notifications,
        ].slice(0, 20),
      };
    }

    case 'ADD_NOTIFICATION':
      return {
        ...state,
        notifications: [
          {
            id: `NOT-${Date.now()}`,
            time: 'Just now',
            read: false,
            ...action.payload,
          },
          ...state.notifications,
        ].slice(0, 20),
      };

    case 'MARK_ALL_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, read: true })),
      };

    case 'ADD_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.message],
      };

    case 'CLEAR_MESSAGES':
      return {
        ...state,
        messages: INITIAL_MESSAGES,
      };

    default:
      return state;
  }
}

export function SocProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, loadState);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // UI state (not persisted)
  const [activeView, setActiveView] = useState('dashboard');
  const [selectedAlertId, setSelectedAlertId] = useState(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState('INC-204');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [simulateOpen, setSimulateOpen] = useState(false);
  const [investigatingId, setInvestigatingId] = useState(null);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [searchSeed, setSearchSeed] = useState('');
  const timersRef = useRef([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in demo mode
    }
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setSimulateOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
    };
  }, []);

  const addToast = (message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const executeContainment = (alertId, act, autoApproved = false) => {
    const current = stateRef.current;
    const alert = current.alerts.find((a) => a.id === alertId);
    const actor = autoApproved ? 'Response Agent (Auto)' : current.settings.analystName;

    if (act.type === 'block_ioc') {
      dispatch({ type: 'BLOCK_IOC', value: act.target });
      dispatch({
        type: 'ADD_LOG',
        payload: {
          agent: 'Response & Containment Agent',
          tool: 'firewall.block_ip',
          alertId,
          message: `${actor} blocked ${act.target} on edge firewall & DNS sinkhole.`,
          status: 'done',
        },
      });
      addToast(`Blocked ${act.target} on edge firewall`, 'success');
    } else if (act.type === 'isolate_host') {
      dispatch({ type: 'ISOLATE_HOST', host: act.target });
      if (alertId) {
        dispatch({ type: 'UPDATE_ALERT_STATUS', ids: [alertId], status: 'Contained' });
      }
      dispatch({
        type: 'ADD_LOG',
        payload: {
          agent: 'Response & Containment Agent',
          tool: 'edr.isolate_host',
          alertId,
          message: `${actor} quarantined endpoint ${act.target} from corporate VLAN.`,
          status: 'done',
        },
      });
      addToast(`Host ${act.target} isolated from network`, 'success');
    } else if (act.type === 'revoke_session') {
      dispatch({ type: 'REVOKE_USER', user: act.target });
      dispatch({
        type: 'ADD_LOG',
        payload: {
          agent: 'Response & Containment Agent',
          tool: 'iam.revoke_sessions',
          alertId,
          message: `${actor} revoked active SSO tokens for ${act.target} & enforced MFA.`,
          status: 'done',
        },
      });
      addToast(`SSO sessions revoked for ${act.target}`, 'success');
    } else if (act.type === 'escalate' && alert) {
      dispatch({
        type: 'CREATE_INCIDENT',
        actor,
        payload: {
          title: alert.title,
          severity: alert.severity,
          summary: alert.summary,
          affectedHosts: [alert.host],
          mitreIds: [alert.mitreId],
          alertIds: [alert.id],
          owner: autoApproved ? 'Response Agent' : current.settings.analystName,
        },
      });
      dispatch({
        type: 'ADD_LOG',
        payload: {
          agent: 'Correlation & Forensics Agent',
          tool: 'incident.create',
          alertId,
          message: `${actor} escalated ${alert.id} into a tracked incident.`,
          status: 'done',
        },
      });
      addToast(`Escalated ${alert.id} to tracked incident`, 'info');
    }

    if (alertId && act.id) {
      dispatch({
        type: 'UPDATE_PROPOSED_ACTION',
        alertId,
        actionId: act.id,
        status: autoApproved ? 'auto-executed' : 'approved',
      });
    }
  };

  const rejectProposedAction = (alertId, action) => {
    dispatch({
      type: 'UPDATE_PROPOSED_ACTION',
      alertId,
      actionId: action.id,
      status: 'rejected',
    });
    dispatch({
      type: 'ADD_LOG',
      payload: {
        agent: 'Response & Containment Agent',
        tool: 'hitl.override',
        alertId,
        message: `${stateRef.current.settings.analystName} declined proposed action: ${action.label}.`,
        status: 'warn',
      },
    });
    addToast(`Declined: ${action.label}`, 'warn');
  };

  const runInvestigation = (alertId) => {
    const current = stateRef.current;
    const alert = current.alerts.find((a) => a.id === alertId);
    if (!alert) return;

    const responseAgent = current.agents.find((ag) => ag.id === 'response');
    const plan = buildInvestigationPlan(alert, current);

    setInvestigatingId(alertId);
    dispatch({
      type: 'UPDATE_ALERT_INVESTIGATION',
      alertId,
      alertStatus: 'Investigating',
      investigation: {
        completed: false,
        verdict: null,
        steps: [],
        proposedActions: [],
      },
    });

    plan.steps.forEach((step, idx) => {
      const timer = setTimeout(() => {
        dispatch({ type: 'SET_AGENT_STATUS', agentId: step.agentId, status: 'Investigating' });
        dispatch({
          type: 'APPEND_INVESTIGATION_STEP',
          alertId,
          step: {
            ...step,
            status: 'done',
            timeOffset: `${((idx + 1) * 0.9).toFixed(1)}s`,
          },
        });
        dispatch({ type: 'INCREMENT_AGENT_TASK', agentId: step.agentId, status: step.agentId === 'intel' ? 'Monitoring' : 'Active' });
        dispatch({
          type: 'ADD_LOG',
          payload: {
            agent: step.agent,
            tool: step.tool,
            alertId,
            message: step.finding,
            status: 'done',
          },
        });

        if (idx === plan.steps.length - 1) {
          const autoCanExecute = responseAgent?.mode === 'auto';
          const finalizedActions = plan.proposedActions.map((act) => {
            const requiresHitl =
              (act.type === 'block_ioc' && stateRef.current.settings.requireApprovalForBlock) ||
              (act.type === 'isolate_host' && stateRef.current.settings.requireApprovalForIsolate);
            const shouldAutoRun = autoCanExecute && !requiresHitl;
            return { ...act, _shouldAutoRun: shouldAutoRun };
          });

          dispatch({
            type: 'UPDATE_ALERT_INVESTIGATION',
            alertId,
            investigation: {
              completed: true,
              verdict: plan.verdict,
              proposedActions: finalizedActions.map(({ _shouldAutoRun, ...rest }) => rest),
            },
          });

          finalizedActions.forEach((act) => {
            if (act._shouldAutoRun) {
              executeContainment(alertId, act, true);
            }
          });

          setInvestigatingId(null);
          addToast(`AI investigation completed for ${alertId}`, 'success');
        }
      }, (idx + 1) * 650);
      timersRef.current.push(timer);
    });
  };

  const simulateScenario = (scenarioId, options = { openDrawer: true, autoInvestigate: true }) => {
    const scenario =
      ATTACK_SCENARIOS.find((s) => s.id === scenarioId) ||
      ATTACK_SCENARIOS[Math.floor(Math.random() * ATTACK_SCENARIOS.length)];

    const newId = `ALT-${stateRef.current.nextAlertNum}`;
    const newAlert = {
      id: newId,
      title: scenario.name,
      severity: scenario.severity,
      status: 'New',
      source: scenario.source,
      host: scenario.host,
      user: scenario.user,
      srcIp: scenario.srcIp,
      dstIp: scenario.dstIp,
      mitreTactic: scenario.mitreTactic,
      mitreId: scenario.mitreId,
      mitreName: scenario.mitreName,
      confidence: 92 + Math.floor(Math.random() * 7),
      riskScore: scenario.severity === 'Critical' ? 93 + Math.floor(Math.random() * 6) : 82 + Math.floor(Math.random() * 9),
      timestamp: new Date().toISOString(),
      summary: scenario.summary,
      rawLog: {
        event_id: `evt_${Math.random().toString(16).slice(2, 10)}`,
        ...scenario.rawLog,
      },
      iocs: [scenario.ioc],
      incidentId: null,
      investigation: {
        completed: false,
        verdict: null,
        steps: [],
        proposedActions: [],
      },
    };

    dispatch({ type: 'INJECT_ALERT', alert: newAlert });
    dispatch({
      type: 'ADD_LOG',
      payload: {
        agent: 'Detection & Triage Agent',
        tool: 'siem.ingest_stream',
        alertId: newId,
        message: `Live event ingested: ${newAlert.title} on ${newAlert.host} (${newAlert.mitreId}).`,
        status: 'warn',
      },
    });
    setSimulateOpen(false);
    addToast(`Simulated attack injected: ${newId}`, 'warn');

    if (options.openDrawer) {
      setSelectedAlertId(newId);
    }
    if (options.autoInvestigate) {
      setTimeout(() => runInvestigation(newId), 250);
    }
  };

  // Optional auto-simulate incoming telemetry if enabled in Settings
  useEffect(() => {
    if (!state.settings.autoSimulate) return;
    const interval = setInterval(() => {
      const scenario = ATTACK_SCENARIOS[Math.floor(Math.random() * ATTACK_SCENARIOS.length)];
      simulateScenario(scenario.id, { openDrawer: false, autoInvestigate: false });
    }, 28000);
    return () => clearInterval(interval);
  }, [state.settings.autoSimulate]);

  const sendAssistantMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || assistantBusy) return;

    dispatch({
      type: 'ADD_MESSAGE',
      message: {
        id: `MSG-U-${Date.now()}`,
        role: 'user',
        timestamp: new Date().toISOString(),
        content: trimmed,
      },
    });
    setAssistantBusy(true);

    const { llmProvider, llmApiKey, llmEndpoint, llmModel } = stateRef.current.settings;

    try {
      let response;
      if (llmProvider === 'openai' && llmApiKey.trim()) {
        const current = stateRef.current;
        const sysPrompt = `You are Sentinel AI, an Agentic Cybersecurity SOC Assistant. Be concise and actionable. Live SOC snapshot: ${current.alerts.filter((a) => a.status !== 'Resolved').length} open alerts, ${current.incidents.filter((i) => i.status !== 'Resolved').length} active incidents, top alerts: ${current.alerts.slice(0, 5).map((a) => `${a.id} [${a.severity}] ${a.title} on ${a.host}`).join('; ')}. Blocked IOCs: ${current.blockedIps.join(', ')}. Isolated hosts: ${current.isolatedHosts.join(', ')}.`;
        const res = await fetch(llmEndpoint || 'https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${llmApiKey.trim()}`,
          },
          body: JSON.stringify({
            model: llmModel || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: trimmed },
            ],
            temperature: 0.3,
          }),
        });
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (!content) throw new Error('Empty response');
        response = {
          content,
          steps: [{ agent: 'LLM Copilot', tool: 'openai.chat_completions', detail: `Model ${llmModel || 'gpt-4o-mini'}` }],
          actions: [],
        };
      } else {
        await new Promise((r) => setTimeout(r, 420));
        response = runLocalAssistant(trimmed, stateRef.current);
      }

      dispatch({
        type: 'ADD_MESSAGE',
        message: {
          id: `MSG-A-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          ...response,
        },
      });
    } catch {
      const fallback = runLocalAssistant(trimmed, stateRef.current);
      dispatch({
        type: 'ADD_MESSAGE',
        message: {
          id: `MSG-A-${Date.now()}`,
          role: 'assistant',
          timestamp: new Date().toISOString(),
          content: `*(External LLM unreachable — fell back to built-in Local Agent Engine.)*\n\n${fallback.content}`,
          steps: fallback.steps,
          actions: fallback.actions,
        },
      });
      addToast('LLM API failed; answered with local SOC engine', 'warn');
    } finally {
      setAssistantBusy(false);
    }
  };

  const handleAssistantAction = (action) => {
    if (action.type === 'prompt') {
      sendAssistantMessage(action.prompt);
    } else if (action.type === 'open_alert') {
      setSelectedAlertId(action.alertId);
    } else if (action.type === 'investigate') {
      setSelectedAlertId(action.alertId);
      runInvestigation(action.alertId);
    } else if (action.type === 'navigate') {
      setActiveView(action.view);
      setCopilotOpen(false);
    } else if (action.type === 'block_ioc') {
      executeContainment(null, { type: 'block_ioc', target: action.target, label: `Block ${action.target}` });
    } else if (action.type === 'isolate_host') {
      executeContainment(null, { type: 'isolate_host', target: action.target, label: `Isolate ${action.target}` });
    }
  };

  const value = {
    state,
    dispatch,
    activeView,
    setActiveView,
    selectedAlertId,
    setSelectedAlertId,
    selectedIncidentId,
    setSelectedIncidentId,
    copilotOpen,
    setCopilotOpen,
    commandOpen,
    setCommandOpen,
    simulateOpen,
    setSimulateOpen,
    investigatingId,
    assistantBusy,
    toasts,
    setToasts,
    searchSeed,
    setSearchSeed,
    addToast,
    runInvestigation,
    executeContainment,
    rejectProposedAction,
    simulateScenario,
    sendAssistantMessage,
    handleAssistantAction,
    resetDemoData: () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      setInvestigatingId(null);
      setSelectedAlertId(null);
      dispatch({ type: 'RESET_DEMO' });
      addToast('Demo telemetry reset to initial snapshot', 'info');
    },
  };

  return <SocContext.Provider value={value}>{children}</SocContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useSoc() {
  const ctx = useContext(SocContext);
  if (!ctx) throw new Error('useSoc must be used within SocProvider');
  return ctx;
}
