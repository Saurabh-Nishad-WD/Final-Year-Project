import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useSoc } from '../context/SocContext';

function ToastContainer() {
  const { toasts, setToasts } = useSoc();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success' ? CheckCircle2 : t.tone === 'warn' ? AlertTriangle : Info;
        return (
          <div key={t.id} className={`toast ${t.tone}`}>
            <Icon size={16} />
            <span>{t.message}</span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastContainer;
