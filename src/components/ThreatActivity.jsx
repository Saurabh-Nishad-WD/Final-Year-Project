import { useState } from 'react';
import { THREAT_ACTIVITY_DATA } from '../data/initialData';
import { useSoc } from '../context/SocContext';

function ThreatActivity() {
  const { state } = useSoc();
  const [range, setRange] = useState('24H');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const series = THREAT_ACTIVITY_DATA[range];
  const deltaBoost = range === '24H' ? state.activityDelta : Math.round(state.activityDelta * 0.5);

  const events = series.events.map((v, i) => (i >= series.events.length - 2 ? v + deltaBoost : v));
  const critical = series.critical.map((v, i) =>
    i >= series.critical.length - 2 && state.activityDelta > 0 ? v + Math.ceil(state.activityDelta / 6) : v
  );

  const width = 700;
  const height = 220;
  const padTop = 18;
  const padBottom = 10;
  const maxVal = Math.max(...events) * 1.15;

  const toCoords = (values) =>
    values.map((val, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = padTop + (1 - val / maxVal) * (height - padTop - padBottom);
      return { x, y, val };
    });

  const eventPts = toCoords(events);
  const critPts = toCoords(critical);

  const toPolyline = (pts) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const toArea = (pts) =>
    `M0,${height} ` +
    pts.map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
    ` L${width},${height} Z`;

  const totalEvents = events.reduce((a, b) => a + b, 0);
  const totalCritical = critical.reduce((a, b) => a + b, 0);

  const pointLabel = (idx) => {
    if (range === '24H') {
      const hour = Math.round((idx / (events.length - 1)) * 24);
      return `${String(hour).padStart(2, '0')}:00`;
    }
    const lblIdx = Math.round((idx / (events.length - 1)) * (series.labels.length - 1));
    return series.labels[lblIdx];
  };

  return (
    <div className="panel threat-panel">
      <div className="panel-title">
        <div>
          <h3>Threat Activity</h3>
          <p>
            {totalEvents.toLocaleString()} events · <span className="danger-text">{totalCritical} critical</span> ({series.label})
          </p>
        </div>

        <div className="chart-controls">
          <div className="chart-legend">
            <span><i className="legend-dot cyan"></i> All Events</span>
            <span><i className="legend-dot red"></i> Critical</span>
          </div>
          <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Timeframe">
            <option value="24H">Last 24 Hours</option>
            <option value="7D">Last 7 Days</option>
            <option value="30D">Last 30 Days</option>
          </select>
        </div>
      </div>

      <div className="chart-wrap">
        <div className="chart-lines">
          <span></span>
          <span></span>
          <span></span>
          <span></span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="chart-svg"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="eventAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2bc7f7" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#2bc7f7" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="critAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff5e6a" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#ff5e6a" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          <path d={toArea(eventPts)} fill="url(#eventAreaGrad)" />
          <polyline className="chart-line cyan" points={toPolyline(eventPts)} />

          <path d={toArea(critPts)} fill="url(#critAreaGrad)" />
          <polyline className="chart-line red" points={toPolyline(critPts)} />

          {hoveredIdx !== null && (
            <>
              <line
                x1={eventPts[hoveredIdx].x}
                x2={eventPts[hoveredIdx].x}
                y1={0}
                y2={height}
                stroke="#3a5368"
                strokeDasharray="4 4"
              />
              <circle
                cx={eventPts[hoveredIdx].x}
                cy={eventPts[hoveredIdx].y}
                r="5"
                fill="#2bc7f7"
                stroke="#050a10"
                strokeWidth="2"
              />
              <circle
                cx={critPts[hoveredIdx].x}
                cy={critPts[hoveredIdx].y}
                r="4.5"
                fill="#ff5e6a"
                stroke="#050a10"
                strokeWidth="2"
              />
            </>
          )}

          {eventPts.map((pt, i) => (
            <rect
              key={i}
              x={Math.max(0, pt.x - width / eventPts.length / 2)}
              y={0}
              width={width / eventPts.length}
              height={height}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(i)}
            />
          ))}
        </svg>

        {hoveredIdx !== null && (
          <div
            className="chart-tooltip"
            style={{
              left: `${Math.min(82, Math.max(8, (hoveredIdx / (eventPts.length - 1)) * 100))}%`,
            }}
          >
            <strong>{pointLabel(hoveredIdx)}</strong>
            <div>Events: <span className="cyan-text">{eventPts[hoveredIdx].val}</span></div>
            <div>Critical: <span className="danger-text">{critPts[hoveredIdx].val}</span></div>
          </div>
        )}

        <div className="chart-labels">
          {series.labels.map((lbl) => (
            <span key={lbl}>{lbl}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ThreatActivity;
