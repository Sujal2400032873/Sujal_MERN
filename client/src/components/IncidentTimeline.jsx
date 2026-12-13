import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Send,
  Clock,
} from 'lucide-react';

const STATUS_STEPS = ['investigating', 'identified', 'monitoring', 'resolved'];

const QUICK_NOTES = [
  'Root cause isolated; preparing mitigation.',
  'Rollback deployed; monitoring error rates.',
  'Traffic rerouted; latency stabilizing.',
];

const formatDuration = (start, end) => {
  if (!start || !end) return null;
  const diffMins = Math.max(1, Math.round((new Date(end) - new Date(start)) / 60000));
  if (diffMins < 60) return `${diffMins}m`;
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

function IncidentItem({ incident, onUpdateIncident }) {
  const isActive = incident.status !== 'resolved';
  const [expanded, setExpanded] = useState(isActive);
  const [nextStatus, setNextStatus] = useState(
    incident.status === 'investigating' ? 'identified' : 'monitoring'
  );
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const currentStepIndex = STATUS_STEPS.indexOf(incident.status);
  const updates = [...(incident.updates || [])].reverse();
  const resolvedDuration =
    incident.status === 'resolved'
      ? formatDuration(incident.createdAt, incident.resolvedAt)
      : null;

  const handleSubmitUpdate = async (e, forcedStatus = null) => {
    e.preventDefault();
    const targetStatus = forcedStatus || nextStatus;
    const text =
      message.trim() ||
      (targetStatus === 'resolved'
        ? 'Service health verified normal. Incident marked resolved.'
        : '');
    if (!text) return;

    setSubmitting(true);
    try {
      await onUpdateIncident(incident._id, {
        status: targetStatus,
        message: text,
      });
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  const serviceName = incident.serviceId?.name || 'Unknown Service';
  const serviceRegion = incident.serviceId?.region || 'global';

  return (
    <article
      className={`incident-card ${isActive ? 'is-active' : ''} is-${incident.severity}`}
    >
      <div className="incident-top-meta">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className={`severity-badge is-${incident.severity}`}>
            {incident.severity}
          </span>
          {resolvedDuration && (
            <span className="duration-pill mono">Resolved in {resolvedDuration}</span>
          )}
        </div>
        <span
          className={`incident-status-pill ${
            incident.status === 'resolved' ? 'is-resolved' : ''
          }`}
        >
          {incident.status}
        </span>
      </div>

      <h3 className="incident-title">{incident.title}</h3>

      <div className="incident-service-ref">
        <strong>{serviceName}</strong>
        <span className="region-tag">{serviceRegion}</span>
        <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {new Date(incident.createdAt).toLocaleString()}
        </span>
      </div>

      <div className="stepper-row" aria-label="Incident lifecycle progression">
        {STATUS_STEPS.map((step, idx) => {
          const isCompleted =
            incident.status === 'resolved' ? true : idx < currentStepIndex;
          const isCurrent =
            incident.status !== 'resolved' && idx === currentStepIndex;
          return (
            <div
              key={step}
              className={`step-item ${isCompleted ? 'is-completed' : ''} ${
                isCurrent ? 'is-current' : ''
              }`}
            >
              <div className="step-bar" />
              <span className="step-label">{step}</span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="updates-toggle-btn"
        onClick={() => setExpanded((prev) => !prev)}
      >
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        <span>
          {expanded ? 'Hide' : 'Show'} {updates.length} timeline log
          {updates.length === 1 ? '' : 's'}
        </span>
      </button>

      {expanded && updates.length > 0 && (
        <div className="vertical-timeline">
          {updates.map((entry, idx) => (
            <div className="timeline-entry" key={entry._id || idx}>
              <div className="timeline-entry-head">
                <span className="timeline-entry-status">{entry.status}</span>
                <span className="timeline-entry-time">
                  {new Date(entry.timestamp).toLocaleString()}
                </span>
              </div>
              <p className="timeline-entry-msg">{entry.message}</p>
            </div>
          ))}
        </div>
      )}

      {isActive && (
        <form className="inline-update-form" onSubmit={(e) => handleSubmitUpdate(e)}>
          <div className="quick-note-chips" aria-label="Quick status templates">
            {QUICK_NOTES.map((note) => (
              <button
                key={note}
                type="button"
                className="quick-note-chip"
                onClick={() => setMessage(note)}
              >
                {note}
              </button>
            ))}
          </div>

          <div className="inline-update-row">
            <input
              type="text"
              className="inline-update-input"
              placeholder="Post investigation or mitigation note..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="inline-update-actions">
            <select
              className="select-control"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              disabled={submitting}
              aria-label="Next incident status"
            >
              <option value="investigating">Investigating</option>
              <option value="identified">Identified</option>
              <option value="monitoring">Monitoring</option>
              <option value="resolved">Resolved</option>
            </select>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="submit"
                className="btn btn-secondary btn-sm"
                disabled={submitting || !message.trim()}
              >
                <Send size={12} />
                <span>Post Update</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={submitting}
                onClick={(e) => handleSubmitUpdate(e, 'resolved')}
              >
                <CheckCircle2 size={12} />
                <span>Resolve</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </article>
  );
}

export default function IncidentTimeline({ incidents, onUpdateIncident }) {
  const [filterMode, setFilterMode] = useState('all');

  const activeCount = incidents.filter((i) => i.status !== 'resolved').length;
  const visibleIncidents =
    filterMode === 'active'
      ? incidents.filter((i) => i.status !== 'resolved')
      : incidents;

  return (
    <aside className="timeline-panel" aria-label="Live Incident Timeline">
      <div className="panel-header">
        <div className="panel-title">
          <Clock size={16} />
          <span>Incident Timeline</span>
          <span className="count-badge">{activeCount} active</span>
        </div>

        <div className="status-pills-group" role="tablist" aria-label="Filter incidents">
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'active'}
            className={`filter-pill ${filterMode === 'active' ? 'is-active' : ''}`}
            onClick={() => setFilterMode('active')}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            className={`filter-pill ${filterMode === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            All History ({incidents.length})
          </button>
        </div>
      </div>

      {visibleIncidents.length === 0 ? (
        <div className="empty-state" style={{ padding: '24px 16px' }}>
          <div className="empty-state-title">
            {filterMode === 'active'
              ? 'No active incidents'
              : 'No incident history recorded'}
          </div>
          <p className="empty-state-desc">
            {filterMode === 'active'
              ? 'All monitored services are currently operating without open incidents.'
              : 'Use "Report Incident" in the header to log and track a service disruption.'}
          </p>
        </div>
      ) : (
        <div className="incident-list">
          {visibleIncidents.map((incident) => (
            <IncidentItem
              key={incident._id}
              incident={incident}
              onUpdateIncident={onUpdateIncident}
            />
          ))}
        </div>
      )}
    </aside>
  );
}
