import React, { useState } from 'react';
import { prettyDate, prettyRange } from '../format.js';

// A small hand-drawn SVG line chart (no chart library needed).
// It shows the average glucose for each day, from the 1st of the month
// up to the day being viewed. Hovering or tapping a point shows its value.
export default function ReadingChart({ readings, from, to }) {
  const [hover, setHover] = useState(null); // index of the point being hovered

  // Group the readings by day and average each day.
  const byDay = new Map();
  for (const r of readings) {
    if (!byDay.has(r.date)) byDay.set(r.date, []);
    byDay.get(r.date).push(r.value);
  }
  const days = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, values]) => ({
      date,
      average: Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10,
      count: values.length,
    }));

  return (
    <section className="card chart">
      <h3>Daily average <small>{prettyRange(from, to)}</small></h3>
      {days.length === 0 ? (
        <p className="empty">No readings this month yet. Add one and the chart will appear here.</p>
      ) : (
        <Chart days={days} hover={hover} setHover={setHover} />
      )}
      <p className="note">Each point is one day's average in mg/dl. The shaded band is the usual target range, 70–140.</p>
    </section>
  );
}

function Chart({ days, hover, setHover }) {
  const W = 640, H = 240, PAD = { top: 16, right: 16, bottom: 28, left: 40 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  // Y scale: always include the 70-140 target band, with a little room around the data.
  const values = days.map((d) => d.average);
  const yMin = Math.max(0, Math.floor((Math.min(70, ...values) - 20) / 10) * 10);
  const yMax = Math.ceil((Math.max(140, ...values) + 20) / 10) * 10;
  const x = (i) => PAD.left + (days.length === 1 ? innerW / 2 : (i / (days.length - 1)) * innerW);
  const y = (v) => PAD.top + innerH - ((v - yMin) / (yMax - yMin)) * innerH;

  const line = days.map((d, i) => `${x(i)},${y(d.average)}`).join(' ');
  const yTicks = [yMin, 70, 140, yMax].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  const xLabels = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];

  return (
    <svg className="chartSvg" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Line chart of daily average glucose from ${prettyDate(days[0].date)} to ${prettyDate(days[days.length - 1].date)}`}>
      {/* target band 70-140 */}
      <rect className="chartBand" x={PAD.left} y={y(140)} width={innerW} height={y(70) - y(140)} />
      {yTicks.map((v) => (
        <g key={v}>
          <line className="chartGrid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
          <text className="chartLabel" x={PAD.left - 6} y={y(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      {xLabels.map((i) => (
        <text key={i} className="chartLabel" x={x(i)} y={H - 8} textAnchor="middle">
          {prettyDate(days[i].date).replace(/ \d{4}$/, '')}
        </text>
      ))}
      <polyline className="chartLine" points={line} fill="none" />
      {days.map((d, i) => (
        <circle key={d.date} className={hover === i ? 'chartDot active' : 'chartDot'}
          cx={x(i)} cy={y(d.average)} r={hover === i ? 5 : 3.5}
          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
          onClick={() => setHover(i)}>
          <title>{`${prettyDate(d.date)}: average ${d.average} mg/dl (${d.count} reading${d.count === 1 ? '' : 's'})`}</title>
        </circle>
      ))}
      {hover !== null && days[hover] && (
        <text className="chartTip" x={x(hover)} y={Math.max(12, y(days[hover].average) - 12)} textAnchor="middle">
          {`${prettyDate(days[hover].date).replace(/ \d{4}$/, '')} · ${days[hover].average} mg/dl`}
        </text>
      )}
    </svg>
  );
}
