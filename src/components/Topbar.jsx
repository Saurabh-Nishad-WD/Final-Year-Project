import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Bell,
  ChevronDown,
  Sparkles,
  Zap,
  RotateCcw,
  Settings,
  CheckCheck,
} from 'lucide-react';
import { useSoc } from '../context/SocContext';

function Topbar() {
  const {
    state,
    dispatch,
    setCommandOpen,
    setSimulateOpen,
    copilotOpen,
    setCopilotOpen,
    setSelectedAlertId,
    setActiveView,
    resetDemoData,
  } = useSoc();

  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useRef(null);
  const userRef = useRef(null);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const initials = state.settings.analystName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="topbar">
      <button
        type="button"
        className="search-trigger"
        onClick={() => setCommandOpen(true)}
      >
        <Search size={17} />
        <span className="search-placeholder">Search alerts, incidents, IOCs, or ask AI...</span>
        <kbd>Ctrl K</kbd>
      </button>

      <div className="topbar-right">
        <button
          type="button"
          className="topbar-btn simulate-btn"
          onClick={() => setSimulateOpen(true)}
          title="Inject a realistic simulated cyberattack for live demo"
        >
          <Zap size={15} />
          <span>Simulate Attack</span>
        </button>

        <button
          type="button"
          className={`topbar-btn copilot-btn ${copilotOpen ? 'active' : ''}`}
          onClick={() => setCopilotOpen((p) => !p)}
          title="Open Agentic AI SOC Copilot"
        >
          <Sparkles size={15} />
          <span>Ask AI</span>
        </button>

        <div className="popover-anchor" ref={notifRef}>
          <button
            type="button"
            className="notification"
            aria-label="Notifications"
            onClick={() => {
              setNotifOpen((p) => !p);
              setUserOpen(false);
            }}
          >
            <Bell size={19} />
            {unreadCount > 0 && <span className="notif-count">{unreadCount}</span>}
          </button>

          {notifOpen && (
            <div className="popover notif-popover">
              <div className="popover-head">
                <strong>Notifications</strong>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => dispatch({ type: 'MARK_ALL_NOTIFICATIONS_READ' })}
                >
                  <CheckCheck size={14} /> Mark read
                </button>
              </div>
              <div className="popover-list">
                {state.notifications.length === 0 ? (
                  <p className="empty-mini">No notifications yet.</p>
                ) : (
                  state.notifications.map((n) => (
                    <button
                      type="button"
                      key={n.id}
                      className={`notif-row ${n.read ? '' : 'unread'}`}
                      onClick={() => {
                        if (n.alertId) setSelectedAlertId(n.alertId);
                        setNotifOpen(false);
                      }}
                    >
                      <span className={`dot-level ${(n.level || 'info').toLowerCase()}`}></span>
                      <div>
                        <p>{n.title}</p>
                        <small>{n.time}</small>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="popover-anchor" ref={userRef}>
          <button
            type="button"
            className="user-btn"
            onClick={() => {
              setUserOpen((p) => !p);
              setNotifOpen(false);
            }}
          >
            <div className="avatar">{initials || 'AR'}</div>
            <div className="user-info">
              <strong>{state.settings.analystName}</strong>
              <small>{state.settings.analystRole}</small>
            </div>
            <ChevronDown size={15} />
          </button>

          {userOpen && (
            <div className="popover user-popover">
              <div className="popover-head column">
                <strong>{state.settings.analystName}</strong>
                <small>{state.settings.analystRole} · Sentinel SOC</small>
              </div>
              <button
                type="button"
                className="menu-drop-item"
                onClick={() => {
                  setActiveView('settings');
                  setUserOpen(false);
                }}
              >
                <Settings size={15} /> Settings & Autonomy
              </button>
              <button
                type="button"
                className="menu-drop-item"
                onClick={() => {
                  resetDemoData();
                  setUserOpen(false);
                }}
              >
                <RotateCcw size={15} /> Reset Demo Data
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Topbar;
