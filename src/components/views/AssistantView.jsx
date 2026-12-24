import { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Bot, User, Trash2 } from 'lucide-react';
import { useSoc } from '../../context/SocContext';
import RichText from '../RichText';

const SUGGESTED_PROMPTS = [
  'Summarize critical alerts',
  'Investigate ALT-1048',
  'Investigate ALT-1047',
  'What should I contain first?',
  'Check FIN-WS-042',
  'Block 185.220.101.44',
  'Show MITRE tactics',
  'Check agent fleet status',
];

function AssistantView() {
  const {
    state,
    dispatch,
    assistantBusy,
    sendAssistantMessage,
    handleAssistantAction,
  } = useSoc();

  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.messages, assistantBusy]);

  const submit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendAssistantMessage(input);
    setInput('');
  };

  return (
    <section className="view-section assistant-view">
      <div className="page-heading">
        <div>
          <p className="heading-label">NATURAL LANGUAGE SOC INTERFACE</p>
          <h1>Sentinel AI Copilot</h1>
          <p className="heading-subtitle">
            Query live alerts, investigate hosts, map MITRE techniques &amp; trigger Human-in-the-Loop actions
          </p>
        </div>
        <div className="heading-actions">
          <span className="meta-pill cyan-pill">
            {state.settings.llmProvider === 'openai' && state.settings.llmApiKey
              ? `LIVE LLM: ${state.settings.llmModel}`
              : 'ENGINE: LOCAL AGENTIC SIM'}
          </span>
          <button
            type="button"
            className="btn-secondary sm"
            onClick={() => dispatch({ type: 'CLEAR_MESSAGES' })}
          >
            <Trash2 size={14} /> Clear Thread
          </button>
        </div>
      </div>

      <div className="assistant-layout">
        <div className="panel chat-main-panel">
          <div className="chat-main-messages">
            {state.messages.map((msg) => (
              <div key={msg.id} className={`chat-bubble ${msg.role}`}>
                <div className="chat-avatar">
                  {msg.role === 'assistant' ? <Bot size={16} /> : <User size={16} />}
                </div>
                <div className="chat-body">
                  {msg.steps?.length > 0 && (
                    <div className="tool-trace-list">
                      {msg.steps.map((st, idx) => (
                        <span key={idx} className="tool-chip">
                          <b>{st.agent}:</b> <code>{st.tool}</code> — {st.detail}
                        </span>
                      ))}
                    </div>
                  )}
                  <RichText text={msg.content} />
                  {msg.actions?.length > 0 && (
                    <div className="action-chips">
                      {msg.actions.map((act, idx) => (
                        <button
                          type="button"
                          key={idx}
                          className="action-chip"
                          onClick={() => handleAssistantAction(act)}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {assistantBusy && (
              <div className="chat-bubble assistant">
                <div className="chat-avatar">
                  <Bot size={16} />
                </div>
                <div className="chat-body thinking">
                  <span></span><span></span><span></span>
                  <small>Coordinating Detection, Intel, Correlation &amp; Response agents...</small>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form className="copilot-input-bar lg" onSubmit={submit}>
            <Sparkles size={17} className="cyan-text" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Sentinel AI anything about your live SOC telemetry..."
            />
            <button type="submit" disabled={!input.trim() || assistantBusy}>
              <Send size={16} /> Send
            </button>
          </form>
        </div>

        <aside className="panel prompt-sidebar">
          <div className="panel-title">
            <div>
              <h3>Suggested Prompts</h3>
              <p>One-click demo queries</p>
            </div>
          </div>
          <div className="prompt-sidebar-list">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                type="button"
                key={p}
                className="prompt-side-btn"
                onClick={() => sendAssistantMessage(p)}
              >
                <Sparkles size={13} />
                <span>{p}</span>
              </button>
            ))}
          </div>

          <div className="context-card">
            <h4>Live Grounding Context</h4>
            <ul>
              <li>Open alerts: <b>{state.alerts.filter((a) => a.status !== 'Resolved').length}</b></li>
              <li>Active incidents: <b>{state.incidents.filter((i) => i.status !== 'Resolved').length}</b></li>
              <li>Threat Intel IOCs: <b>{state.iocs.length}</b></li>
              <li>Blocked IOCs: <b>{state.blockedIps.length}</b></li>
              <li>Isolated hosts: <b>{state.isolatedHosts.length}</b></li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}

export default AssistantView;
