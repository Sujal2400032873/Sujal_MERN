import { useState } from 'react';

const STATUS_LABELS = {
  operational: 'Operational',
  degraded: 'Degraded',
  outage: 'Outage',
};

export default function UptimeBar({ history = [], serviceName }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const normalized = (() => {
    const trimmed = history.slice(-30);
    if (trimmed.length >= 30) return trimmed;
    return [...Array(30 - trimmed.length).fill('empty'), ...trimmed];
  })();

  const healthyCount = normalized.filter((s) => s === 'operational').length;
  const recordedCount = normalized.filter((s) => s !== 'empty').length;
  const pct =
    recordedCount > 0 ? ((healthyCount / recordedCount) * 100).toFixed(1) : '100.0';

  return (
    <div className="uptime-bar-wrapper">
      <div
        className="uptime-bars-grid"
        role="img"
        aria-label={`${serviceName} 30-day uptime history: ${pct}% operational`}
      >
        {normalized.map((status, idx) => {
          const dayNumber = idx + 1;
          const label =
            status === 'empty'
              ? 'No Data'
              : STATUS_LABELS[status] || 'Operational';
          return (
            <div
              key={`${serviceName}-day-${dayNumber}`}
              className={`uptime-segment is-${status}`}
              tabIndex={0}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`Day ${dayNumber}: ${label}`}
            >
              {hoveredIdx === idx && (
                <div className="uptime-tooltip" role="tooltip">
                  Day {dayNumber} · {label}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="uptime-legend">
        <span>30 days ago</span>
        <span className="mono">{pct}% uptime</span>
        <span>Latest probe</span>
      </div>
    </div>
  );
}
