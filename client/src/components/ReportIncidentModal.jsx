import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export default function ReportIncidentModal({
  isOpen,
  services,
  onClose,
  onSubmit,
}) {
  const [serviceId, setServiceId] = useState('');
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('major');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setServiceId(services[0]?._id || '');
    setTitle('');
    setSeverity('major');
    setMessage('');
    setErrors({});
    // Intentionally initialize only when modal opens; ignore parent re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const validate = () => {
    const nextErrors = {};
    if (!serviceId) {
      nextErrors.serviceId = 'Select an affected service.';
    }
    if (!title.trim() || title.trim().length < 3) {
      nextErrors.title = 'Incident title must be at least 3 characters.';
    }
    if (!message.trim() || message.trim().length < 3) {
      nextErrors.message = 'Provide an initial investigation note.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      await onSubmit({
        serviceId,
        title: title.trim(),
        severity,
        message: message.trim(),
      });
      onClose();
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-incident-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="report-incident-title" className="modal-title">
            Report Service Incident
          </h2>
          <button
            type="button"
            className="btn btn-ghost-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label" htmlFor="incident-service-select">
                  Affected Service
                </label>
                <select
                  id="incident-service-select"
                  className="form-select"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                >
                  {services.length === 0 ? (
                    <option value="">No services registered</option>
                  ) : (
                    services.map((svc) => (
                      <option key={svc._id} value={svc._id}>
                        {svc.name} ({svc.region})
                      </option>
                    ))
                  )}
                </select>
                {errors.serviceId && (
                  <span className="form-error-text">{errors.serviceId}</span>
                )}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="incident-severity-select">
                  Severity
                </label>
                <select
                  id="incident-severity-select"
                  className="form-select"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                >
                  <option value="minor">Minor (Degraded)</option>
                  <option value="major">Major (Degraded)</option>
                  <option value="critical">Critical (Outage)</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="incident-title-input">
                Incident Summary
              </label>
              <input
                id="incident-title-input"
                type="text"
                className="form-input"
                placeholder="e.g. High 5xx error rate on edge ingress"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
              {errors.title && <span className="form-error-text">{errors.title}</span>}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="incident-message-input">
                Initial Investigation Update
              </label>
              <textarea
                id="incident-message-input"
                className="form-textarea"
                placeholder="Describe observed symptoms, affected regions, and triage status..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              {errors.message && (
                <span className="form-error-text">{errors.message}</span>
              )}
            </div>

            {errors.submit && <span className="form-error-text">{errors.submit}</span>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || services.length === 0}
            >
              {submitting ? 'Submitting...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
