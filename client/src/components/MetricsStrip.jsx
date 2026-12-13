import { ShieldCheck, Gauge, Flame, Server } from 'lucide-react';

export default function MetricsStrip({ services, incidents }) {
  const totalSlots = services.reduce(
    (acc, svc) => acc + (svc.uptimeHistory?.length || 0),
    0
  );
  const operationalSlots = services.reduce(
    (acc, svc) =>
      acc +
      (svc.uptimeHistory?.filter((entry) => entry === 'operational').length || 0),
    0
  );

  const uptimeDisplay =
    totalSlots > 0 ? `${((operationalSlots / totalSlots) * 100).toFixed(2)}%` : '—';

  const meanLatencyDisplay =
    services.length > 0
      ? `${Math.round(
          services.reduce((acc, svc) => acc + (Number(svc.latencyMs) || 0), 0) /
            services.length
        )} ms`
      : '—';

  const activeIncidentsCount = incidents.filter(
    (inc) => inc.status !== 'resolved'
  ).length;

  const operationalCount = services.filter(
    (svc) => svc.status === 'operational'
  ).length;

  const activeRegionsCount = new Set(services.map((s) => s.region)).size;

  return (
    <section className="metrics-strip" aria-label="Key performance indicators">
      <article className="kpi-card">
        <div className="kpi-header">
          <span>Recorded Uptime</span>
          <ShieldCheck size={15} className="kpi-icon" />
        </div>
        <div
          className={`kpi-value mono ${
            totalSlots > 0 && (operationalSlots / totalSlots) * 100 >= 99 ? 'is-ok' : ''
          }`}
        >
          {uptimeDisplay}
        </div>
        <div className="kpi-meta mono">
          {totalSlots > 0
            ? `${operationalSlots}/${totalSlots} healthy probe windows`
            : 'No probe history recorded yet'}
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-header">
          <span>Mean Response Time</span>
          <Gauge size={15} className="kpi-icon" />
        </div>
        <div className="kpi-value mono">{meanLatencyDisplay}</div>
        <div className="kpi-meta">
          {services.length > 0
            ? 'Live HTTP health check average'
            : 'Add a service to measure latency'}
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-header">
          <span>Active Incidents</span>
          <Flame size={15} className="kpi-icon" />
        </div>
        <div className={`kpi-value mono ${activeIncidentsCount > 0 ? 'is-alert' : ''}`}>
          {activeIncidentsCount}
        </div>
        <div className="kpi-meta">
          {incidents.length} total logged in database
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-header">
          <span>Monitored Endpoints</span>
          <Server size={15} className="kpi-icon" />
        </div>
        <div className="kpi-value mono">{services.length}</div>
        <div className="kpi-meta">
          {services.length > 0
            ? `${operationalCount} operational across ${activeRegionsCount} region${
                activeRegionsCount === 1 ? '' : 's'
              }`
            : 'Database ready for registration'}
        </div>
      </article>
    </section>
  );
}
