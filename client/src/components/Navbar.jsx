import { useState } from 'react';
import { Activity, Plus, AlertTriangle, Sun, Moon, Trash2 } from 'lucide-react';

export default function Navbar({
  apiStatus,
  hasData,
  serviceCount,
  theme,
  onToggleTheme,
  onOpenAddService,
  onOpenReportIncident,
  onClearAll,
}) {
  const [confirmClear, setConfirmClear] = useState(false);

  const statusLabel =
    apiStatus === 'online'
      ? 'API Connected'
      : apiStatus === 'offline'
        ? 'API Offline'
        : 'Connecting...';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={17} strokeWidth={2.4} />
          </div>
          <div className="brand-title-wrap">
            <span className="brand-name">CloudPulse</span>
            <span className="brand-env-tag">LIVE MONITOR</span>
          </div>
          <div
            className={`api-status-pill is-${apiStatus}`}
            title={
              apiStatus === 'online'
                ? 'Connected to Express + MongoDB telemetry backend'
                : apiStatus === 'offline'
                  ? 'Backend API is unreachable'
                  : 'Verifying API connection...'
            }
          >
            <span className={`status-dot ${apiStatus === 'online' ? 'is-pulsing' : ''}`} />
            <span>{statusLabel}</span>
          </div>
        </div>

        <div className="nav-actions">
          {hasData &&
            (confirmClear ? (
              <div className="confirm-clear-group">
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => {
                    setConfirmClear(false);
                    onClearAll();
                  }}
                >
                  Confirm Clear DB
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-ghost-icon"
                onClick={() => setConfirmClear(true)}
                aria-label="Clear all database records"
                title="Clear all services & incidents from database"
              >
                <Trash2 size={15} />
              </button>
            ))}

          <button
            type="button"
            className="btn btn-ghost-icon"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenReportIncident}
            disabled={serviceCount === 0}
            title={
              serviceCount === 0
                ? 'Add a service before reporting an incident'
                : 'Report a live incident'
            }
          >
            <AlertTriangle size={14} />
            <span>Report Incident</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenAddService}
          >
            <Plus size={15} />
            <span>Add Service</span>
          </button>
        </div>
      </div>
    </header>
  );
}
