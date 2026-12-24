import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Send, Trash2, Bot, User, Maximize2 } from 'lucide-react';
import { useSoc } from '../context/SocContext';
import RichText from './RichText';

function CopilotDrawer() {
  const {
    state,
    dispatch,
    copilotOpen,
    setCopilotOpen,
    assistantBusy,
    sendAssistantMessage,
    handleAssistantAction,
    setActiveView,
  } = useSoc();

  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (copilotOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [state.messages, copilotOpen, assistantBusy]);

  if (!copilotOpen) return null;

  const submit = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendAssistantMessage(input);
    setInput('');
  };

  return (
    <aside className="copilot-drawer" aria-label="SOC Copilot">
      <div className="copilot-header">
        <div className="copilot-title">
          <div className="copilot-icon">
            <Sparkles size={17} />
          </div>
          <div>
            <strong>Sentinel AI Copilot</strong>
            <small>
              {state.settings.llmProvider === 'openai' && state.settings.llmApiKey
                ? 'Live LLM + SOC State'
                : 'Local Agent Engine (Live State)'}
            </small>
          </div>
        </div>
        <div className="copilot-hdr-actions">
          <button
            type="button"
            className="icon-close"
            title="Expand full page"
            onClick={() => {
              setActiveView('assistant');
              setCopilotOpen(false);
            }}
          >
            <Maximize2 size={16} />
          </button>
          <button
            type="button"
            className="icon-close"
            title="Clear chat"
            onClick={() => dispatch({ type: 'CLEAR_MESSAGES' })}
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            className="icon-close"
            title="Close copilot"
            onClick={() => setCopilotOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
      </div>

      <div className="copilot-messages">
        {state.messages.map((msg) => (
          <div key={msg.id} className={`chat-bubble ${msg.role}`}>
            <div className="chat-avatar">
              {msg.role === 'assistant' ? <Bot size={15} /> : <User size={15} />}
            </div>
            <div className="chat-body">
              {msg.steps?.length > 0 && (
                <div className="tool-trace-list">
                  {msg.steps.map((st, idx) => (
                    <span key={idx} className="tool-chip">
                      <b>{st.agent}:</b> <code>{st.tool}</code>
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
              <Bot size={15} />
            </div>
            <div className="chat-body thinking">
              <span></span><span></span><span></span>
              <small>Coordinating SOC agents...</small>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="copilot-input-bar" onSubmit={submit}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about ALT-1048, IOCs, MITRE, containment..."
        />
        <button type="submit" disabled={!input.trim() || assistantBusy} aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </aside>
  );
}

export default CopilotDrawer;
