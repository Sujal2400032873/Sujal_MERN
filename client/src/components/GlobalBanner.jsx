import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Radio, Activity } from 'lucide-react';

export default function GlobalBanner({
  services,
  isPingingAll,
  onPingAll,
  lastSyncedAt,
  autoProbeSeconds,
  onChangeAutoProbe,
}) {
  const [countdown, setCountdown] = useState(autoProbeSeconds);

  useEffect(() => {
    setCountdown(autoProbeSeconds);
    if (!autoProbeSeconds) return undefined;

    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? autoProbeSeconds : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [autoProbeSeconds, lastSyncedAt]);

  const outageCount = services.filter((s) => s.status === 'outage').length;
  const degradedCount = services.filter((s) => s.status === 'degraded').length;

  let state = 'idle';
  let title = 'No Endpoints Monitored Yet';
  let subtitle = 'Register a live HTTP/HTTPS service endpoint to begin real-time telemetry and incident tracking.';
  let Icon = Activity;

  if (services.length > 0) {
    if (outageCount > 0) {
      state = 'outage';
      title = 'Active Service Disruption';
      subtitle = `${outageCount} service${outageCount > 1 ? 's' : ''} experiencing critical outage${
        degradedCount > 0 ? ` and ${degradedCount} degraded` : ''
      }.`;
      Icon = XCircle;
    } else if (degradedCount > 0) {
      state = 'degraded';
      title = 'Partial System Degradation';
      subtitle = `${degradedCount} service${
        degradedCount > 1 ? 's' : ''
      } reporting elevated latency or degraded health.`;
      Icon = AlertTriangle;
    } else {
      state = 'ok';
      title = 'All Systems Operational';
      subtitle = `All ${services.length} monitored endpoint${
        services.length === 1 ? ' is' : 's are'
      } responding within nominal thresholds.`;
      Icon = CheckCircle2;
    }
  }

  return (
    <section
      className={`global-banner status-${state}`}
      aria-live="polite"
      aria-label="Global infrastructure status"
    >
      <div className="global-banner-left">
        <div className="banner-icon-badge" aria-hidden="true">
          <Icon size={20} strokeWidth={2.2} />
        </div>
        <div>
          <h1 className="banner-title">{title}</h1>
          <p className="banner-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="global-banner-right">
        {lastSyncedAt && (
          <span className="last-sync-text">
            Synced {new Date(lastSyncedAt).toLocaleTimeString()}
          </span>
        )}

        <div className="auto-probe-control" title="Automatic background endpoint probing">
          <Radio
            size={13}
            className={autoProbeSeconds > 0 ? 'status-dot is-pulsing' : ''}
            style={{
              color: autoProbeSeconds > 0 ? 'var(--status-ok)' : 'var(--text-muted)',
              width: 13,
              height: 13,
              background: 'none',
            }}
          />
          <select
            className="auto-probe-select mono"
            value={autoProbeSeconds}
            onChange={(e) => onChangeAutoProbe(Number(e.target.value))}
            aria-label="Auto-probe interval"
            disabled={services.length === 0}
          >
            <option value={0}>Auto: Off</option>
            <option value={15}>Auto: 15s ({autoProbeSeconds === 15 ? `${countdown}s` : '15s'})</option>
            <option value={30}>Auto: 30s ({autoProbeSeconds === 30 ? `${countdown}s` : '30s'})</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onPingAll}
          disabled={isPingingAll || services.length === 0}
        >
          <RefreshCw size={14} className={isPingingAll ? 'spin' : ''} />
          <span>{isPingingAll ? 'Probing...' : 'Ping All Endpoints'}</span>
        </button>
      </div>
    </section>
  );
}
