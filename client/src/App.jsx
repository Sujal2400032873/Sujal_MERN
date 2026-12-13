import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ServerCrash,
  RefreshCw,
  Layers,
  RotateCcw,
  Plus,
  Database,
} from 'lucide-react';
import {
  checkHealth,
  fetchServices,
  createService,
  pingServiceById,
  pingAllServices,
  deleteServiceById,
  clearAllDatabaseData,
  seedSampleDatabaseData,
  fetchIncidents,
  createIncident,
  updateIncidentById,
} from './api/client';
import Navbar from './components/Navbar';
import GlobalBanner from './components/GlobalBanner';
import MetricsStrip from './components/MetricsStrip';
import ServiceCard from './components/ServiceCard';
import IncidentTimeline from './components/IncidentTimeline';
import AddServiceModal from './components/AddServiceModal';
import ReportIncidentModal from './components/ReportIncidentModal';
import Toast from './components/Toast';

const STATUS_FILTERS = ['all', 'operational', 'degraded', 'outage'];
const STATUS_WEIGHT = { outage: 0, degraded: 1, operational: 2 };

export default function App() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('cloudpulse-theme') || 'light';
  });

  const [allServices, setAllServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [incidents, setIncidents] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    region: 'all',
    status: 'all',
  });
  const [sortBy, setSortBy] = useState('newest');
  const [autoProbeSeconds, setAutoProbeSeconds] = useState(0);

  const [apiStatus, setApiStatus] = useState('connecting');
  const [loading, setLoading] = useState(true);
  const [offlineError, setOfflineError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [isPingingAll, setIsPingingAll] = useState(false);
  const [isSeedingSample, setIsSeedingSample] = useState(false);
  const [pingingIds, setPingingIds] = useState({});
  const [deletingIds, setDeletingIds] = useState({});

  const [isAddServiceOpen, setIsAddServiceOpen] = useState(false);
  const [isReportIncidentOpen, setIsReportIncidentOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const searchInputRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cloudpulse-theme', theme);
  }, [theme]);

  // Press '/' to focus search input
  useEffect(() => {
    const handleKeyShortcut = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyShortcut);
    return () => window.removeEventListener('keydown', handleKeyShortcut);
  }, []);

  const pushToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadDashboardData = useCallback(
    async (activeFilters = filters) => {
      try {
        await checkHealth();
        const [unfilteredSvcs, visibleSvcs, incidentList] = await Promise.all([
          fetchServices(),
          fetchServices(activeFilters),
          fetchIncidents(),
        ]);

        setAllServices(unfilteredSvcs);
        setFilteredServices(visibleSvcs);
        setIncidents(incidentList);
        setApiStatus('online');
        setOfflineError('');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setApiStatus('offline');
        setOfflineError(err.message || 'Unable to connect to CloudPulse API');
      } finally {
        setLoading(false);
      }
    },
    [filters]
  );

  useEffect(() => {
    loadDashboardData(filters);
  }, [filters, loadDashboardData]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handlePingAll = useCallback(
    async (silent = false) => {
      setIsPingingAll(true);
      try {
        const res = await pingAllServices();
        await loadDashboardData(filters);
        if (!silent) {
          pushToast(res.message || 'All endpoints probed successfully', 'success');
        }
      } catch (err) {
        pushToast(err.message, 'error');
      } finally {
        setIsPingingAll(false);
      }
    },
    [filters, loadDashboardData, pushToast]
  );

  useEffect(() => {
    if (!autoProbeSeconds || apiStatus !== 'online' || allServices.length === 0) {
      return undefined;
    }
    const interval = setInterval(() => {
      handlePingAll(true);
    }, autoProbeSeconds * 1000);
    return () => clearInterval(interval);
  }, [autoProbeSeconds, apiStatus, allServices.length, handlePingAll]);

  const handlePingSingle = async (id) => {
    setPingingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await pingServiceById(id);
      await loadDashboardData(filters);
      pushToast(res.message, 'success');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setPingingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleDeleteService = async (id, name) => {
    setDeletingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await deleteServiceById(id);
      await loadDashboardData(filters);
      pushToast(res.message || `Deleted ${name}`, 'info');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setDeletingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await clearAllDatabaseData();
      setAutoProbeSeconds(0);
      setFilters({ search: '', region: 'all', status: 'all' });
      await loadDashboardData({ search: '', region: 'all', status: 'all' });
      pushToast(res.message || 'Database cleared', 'info');
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleLoadSampleData = async () => {
    setIsSeedingSample(true);
    try {
      const res = await seedSampleDatabaseData();
      await loadDashboardData(filters);
      pushToast(res.message || 'Sample dataset loaded', 'success');
    } catch (err) {
      pushToast(err.message, 'error');
    } finally {
      setIsSeedingSample(false);
    }
  };

  const handleAddService = async (payload) => {
    const res = await createService(payload);
    await loadDashboardData(filters);
    pushToast(res.message || 'Service registered', 'success');
  };

  const handleReportIncident = async (payload) => {
    const res = await createIncident(payload);
    await loadDashboardData(filters);
    pushToast(res.message || 'Incident logged & service status synced', 'success');
  };

  const handleUpdateIncident = async (id, payload) => {
    try {
      const res = await updateIncidentById(id, payload);
      await loadDashboardData(filters);
      pushToast(res.message || 'Incident updated', 'success');
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const sortedServices = useMemo(() => {
    const copy = [...filteredServices];
    if (sortBy === 'latency') {
      return copy.sort((a, b) => (b.latencyMs || 0) - (a.latencyMs || 0));
    }
    if (sortBy === 'severity') {
      return copy.sort(
        (a, b) => (STATUS_WEIGHT[a.status] ?? 9) - (STATUS_WEIGHT[b.status] ?? 9)
      );
    }
    return copy;
  }, [filteredServices, sortBy]);

  const hasActiveFilters =
    Boolean(filters.search.trim()) ||
    filters.region !== 'all' ||
    filters.status !== 'all';

  return (
    <div className="app-shell">
      <Navbar
        apiStatus={apiStatus}
        hasData={allServices.length > 0 || incidents.length > 0}
        serviceCount={allServices.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAddService={() => setIsAddServiceOpen(true)}
        onOpenReportIncident={() => setIsReportIncidentOpen(true)}
        onClearAll={handleClearAll}
      />

      <main className="main-container">
        {apiStatus === 'offline' && offlineError ? (
          <section className="offline-state" role="alert">
            <ServerCrash size={28} style={{ color: 'var(--status-outage)' }} />
            <h2 className="empty-state-title">CloudPulse Backend Offline</h2>
            <p className="empty-state-desc">
              {offlineError}. Ensure the Express server is running on port{' '}
              <span className="mono">5000</span>.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setLoading(true);
                setApiStatus('connecting');
                loadDashboardData(filters);
              }}
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              <span>Retry Connection</span>
            </button>
          </section>
        ) : (
          <>
            <GlobalBanner
              services={allServices}
              isPingingAll={isPingingAll}
              onPingAll={() => handlePingAll(false)}
              lastSyncedAt={lastSyncedAt}
              autoProbeSeconds={autoProbeSeconds}
              onChangeAutoProbe={setAutoProbeSeconds}
            />

            <MetricsStrip services={allServices} incidents={incidents} />

            <div className="workspace-grid">
              <section
                className="workspace-primary"
                aria-label="Service Health Matrix"
              >
                <div className="panel-header">
                  <div className="panel-title">
                    <Layers size={16} />
                    <span>Service Health Matrix</span>
                    <span className="count-badge">{sortedServices.length}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <select
                      className="select-control"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      aria-label="Sort services"
                    >
                      <option value="newest">Sort: Newest</option>
                      <option value="severity">Sort: Impact First</option>
                      <option value="latency">Sort: Highest Latency</option>
                    </select>
                  </div>
                </div>

                <div className="filter-toolbar">
                  <div className="search-input-wrap">
                    <Search size={14} className="search-icon" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      className="input-control search-input"
                      placeholder="Search service, category, or endpoint... ( / )"
                      value={filters.search}
                      onChange={(e) =>
                        setFilters((prev) => ({ ...prev, search: e.target.value }))
                      }
                      aria-label="Search monitored services"
                    />
                  </div>

                  <select
                    className="select-control mono"
                    value={filters.region}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, region: e.target.value }))
                    }
                    aria-label="Filter by cloud region"
                  >
                    <option value="all">All Regions</option>
                    <option value="ap-south-1">ap-south-1</option>
                    <option value="us-east-1">us-east-1</option>
                    <option value="eu-west-1">eu-west-1</option>
                    <option value="ap-southeast-1">ap-southeast-1</option>
                  </select>

                  <div
                    className="status-pills-group"
                    role="group"
                    aria-label="Filter by health status"
                  >
                    {STATUS_FILTERS.map((statusKey) => (
                      <button
                        key={statusKey}
                        type="button"
                        className={`filter-pill ${
                          filters.status === statusKey ? 'is-active' : ''
                        }`}
                        onClick={() =>
                          setFilters((prev) => ({ ...prev, status: statusKey }))
                        }
                        style={{ textTransform: 'capitalize' }}
                      >
                        {statusKey}
                      </button>
                    ))}
                  </div>
                </div>

                {loading ? (
                  <div className="services-list" aria-busy="true">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="skeleton-card">
                        <div className="skeleton-line" style={{ width: '42%', height: 16 }} />
                        <div className="skeleton-line" style={{ width: '68%', height: 12 }} />
                        <div className="skeleton-line" style={{ width: '100%', height: 24 }} />
                      </div>
                    ))}
                  </div>
                ) : sortedServices.length === 0 ? (
                  <div className="empty-state empty-state-onboarding">
                    <h3 className="empty-state-title">
                      {hasActiveFilters
                        ? 'No matching endpoints'
                        : 'Database is clean — no services registered'}
                    </h3>
                    <p className="empty-state-desc">
                      {hasActiveFilters
                        ? 'Try clearing your search or region filters to view registered endpoints.'
                        : 'Add a real HTTP/HTTPS endpoint to begin live probing and store telemetry in MongoDB, or optionally load a sample dataset.'}
                    </p>
                    <div className="empty-state-actions">
                      {hasActiveFilters ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setFilters({ search: '', region: 'all', status: 'all' })
                          }
                        >
                          <RotateCcw size={13} />
                          <span>Reset Filters</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setIsAddServiceOpen(true)}
                          >
                            <Plus size={15} />
                            <span>Add Your First Service</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={handleLoadSampleData}
                            disabled={isSeedingSample}
                          >
                            <Database size={14} />
                            <span>
                              {isSeedingSample ? 'Loading...' : 'Load Sample Dataset'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="services-list">
                    {sortedServices.map((service) => (
                      <ServiceCard
                        key={service._id}
                        service={service}
                        isPinging={Boolean(pingingIds[service._id])}
                        isDeleting={Boolean(deletingIds[service._id])}
                        onPing={handlePingSingle}
                        onDelete={handleDeleteService}
                      />
                    ))}
                  </div>
                )}
              </section>

              <div className="workspace-secondary">
                <IncidentTimeline
                  incidents={incidents}
                  onUpdateIncident={handleUpdateIncident}
                />
              </div>
            </div>
          </>
        )}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>CloudPulse Infrastructure & API Status Monitor</span>
          <span className="mono">
            {apiStatus === 'online' ? 'Connected to MongoDB Telemetry API' : 'API Disconnected'}
          </span>
        </div>
      </footer>

      <AddServiceModal
        isOpen={isAddServiceOpen}
        onClose={() => setIsAddServiceOpen(false)}
        onSubmit={handleAddService}
      />

      <ReportIncidentModal
        isOpen={isReportIncidentOpen}
        services={allServices}
        onClose={() => setIsReportIncidentOpen(false)}
        onSubmit={handleReportIncident}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
