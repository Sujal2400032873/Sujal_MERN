import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const INITIAL_FORM = {
  name: '',
  category: 'API Gateway',
  endpointUrl: 'https://',
  region: 'ap-south-1',
};

export default function AddServiceModal({ isOpen, onClose, onSubmit }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm(INITIAL_FORM);
    setErrors({});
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
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Service name must be at least 2 characters.';
    }
    if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(form.endpointUrl.trim())) {
      nextErrors.endpointUrl = 'Enter a valid http:// or https:// endpoint URL.';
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
        name: form.name.trim(),
        category: form.category,
        endpointUrl: form.endpointUrl.trim(),
        region: form.region,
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
      aria-labelledby="add-service-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="add-service-title" className="modal-title">
            Add Monitored Service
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
            <div className="form-field">
              <label className="form-label" htmlFor="service-name-input">
                Service Name
              </label>
              <input
                id="service-name-input"
                type="text"
                className="form-input"
                placeholder="e.g. Payment Gateway API"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus
              />
              {errors.name && <span className="form-error-text">{errors.name}</span>}
            </div>

            <div className="form-row-2">
              <div className="form-field">
                <label className="form-label" htmlFor="service-category-select">
                  Category
                </label>
                <select
                  id="service-category-select"
                  className="form-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="API Gateway">API Gateway</option>
                  <option value="Compute">Compute</option>
                  <option value="Database">Database</option>
                  <option value="Storage">Storage</option>
                  <option value="Auth">Auth</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="service-region-select">
                  Cloud Region
                </label>
                <select
                  id="service-region-select"
                  className="form-select mono"
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                >
                  <option value="ap-south-1">ap-south-1</option>
                  <option value="us-east-1">us-east-1</option>
                  <option value="eu-west-1">eu-west-1</option>
                  <option value="ap-southeast-1">ap-southeast-1</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="service-endpoint-input">
                Health Endpoint URL
              </label>
              <input
                id="service-endpoint-input"
                type="url"
                className="form-input mono"
                placeholder="https://api.github.com"
                value={form.endpointUrl}
                onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
              />
              {errors.endpointUrl && (
                <span className="form-error-text">{errors.endpointUrl}</span>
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
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Adding...' : 'Register Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
