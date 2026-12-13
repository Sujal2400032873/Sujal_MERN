import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ICON_BY_TYPE = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

export default function Toast({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-container" role="region" aria-label="Notifications">
      {toasts.map((toast) => {
        const Icon = ICON_BY_TYPE[toast.type] || Info;
        return (
          <div key={toast.id} className={`toast-item is-${toast.type}`} role="status">
            <div className="toast-body">
              <Icon
                size={16}
                style={{
                  flexShrink: 0,
                  marginTop: 2,
                  color:
                    toast.type === 'success'
                      ? 'var(--status-ok)'
                      : toast.type === 'error'
                        ? 'var(--status-outage)'
                        : 'var(--text-primary)',
                }}
              />
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
