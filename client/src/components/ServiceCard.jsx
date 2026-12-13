import { useState } from 'react';
import {
  Activity,
  Trash2,
  Globe,
  Copy,
  Check,
  Server,
  Database,
  Shield,
  HardDrive,
  Network,
} from 'lucide-react';
import UptimeBar from './UptimeBar';

const CATEGORY_ICON = {
  Compute: Server,
  Database: Database,
  'API Gateway': Network,
  Storage: HardDrive,
  Auth: Shield,
};

export default function ServiceCard({
  service,
  isPinging,
  isDeleting,
  onPing,
  onDelete,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  const CategoryIcon = CATEGORY_ICON[service.category] || Network;

  const formattedChecked = service.lastChecked
    ? new Date(service.lastChecked).toLocaleTimeString()
    : 'Never';

  const latencyTier =
    service.latencyMs >= 400
      ? 'is-slow'
      : service.latencyMs >= 120
        ? 'is-warn'
        : 'is-fast';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(service.endpointUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <article className={`service-card status-accent-${service.status}`}>
      <div className="service-card-top">
        <div className="service-identity">
          <div className="service-title-row">
            <span className="service-cat-icon" aria-hidden="true">
              <CategoryIcon size={14} />
            </span>
            <h3 className="service-name">{service.name}</h3>
            <span className="category-tag">{service.category}</span>
            <span className="region-tag">
              <Globe size={10} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              {service.region}
            </span>
          </div>

          <div className="service-endpoint-row">
            <span className="service-endpoint" title={service.endpointUrl}>
              {service.endpointUrl}
            </span>
            <button
              type="button"
              className="copy-endpoint-btn"
              onClick={handleCopyUrl}
              title="Copy health endpoint URL"
              aria-label={`Copy ${service.name} endpoint URL`}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </div>
        </div>

        <div className="service-telemetry-right">
          <span className={`latency-chip ${latencyTier}`}>{service.latencyMs} ms</span>
          <span className={`status-badge is-${service.status}`}>
            <span className="status-dot" />
            {service.status}
          </span>
        </div>
      </div>

      <UptimeBar history={service.uptimeHistory} serviceName={service.name} />

      <div className="service-card-footer">
        <div className="probe-meta-group">
          <span className="checked-at">Last probe: {formattedChecked}</span>
          {service.lastProbeMessage && (
            <span className={`probe-code-pill is-${service.status}`}>
              {service.lastProbeMessage}
            </span>
          )}
        </div>

        <div className="service-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPing(service._id)}
            disabled={isPinging || isDeleting}
          >
            <Activity size={13} className={isPinging ? 'spin' : ''} />
            <span>{isPinging ? 'Pinging...' : 'Ping Now'}</span>
          </button>

          {confirmingDelete ? (
            <>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={() => {
                  setConfirmingDelete(false);
                  onDelete(service._id, service.name);
                }}
                disabled={isDeleting}
              >
                {isDeleting ? 'Removing...' : 'Confirm Delete'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmingDelete(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setConfirmingDelete(true)}
              disabled={isDeleting}
              aria-label={`Delete ${service.name}`}
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
