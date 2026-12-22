import React from 'react';
import { prettyRange } from '../format.js';

function Stats({ data }) {
  if (data.count === 0) return <p className="empty">No readings in this period.</p>;
  return (
    <dl className="stats">
      <div><dt>Highest</dt><dd>{data.highest}</dd></div>
      <div><dt>Lowest</dt><dd>{data.lowest}</dd></div>
      <div><dt>Average</dt><dd>{data.average.toFixed(1)}</dd></div>
      <div><dt>Readings</dt><dd>{data.count}</dd></div>
    </dl>
  );
}

function Report({ title, data, children }) {
  return (
    <section className="card report">
      <h3>{title} <small>{prettyRange(data.from, data.to)}</small></h3>
      <Stats data={data} />
      {children}
    </section>
  );
}

export default function Reports({ report }) {
  if (!report) return <p className="empty">Loading reports…</p>;
  return (
    <div>
      <Report title="Daily" data={report.daily}>
        {report.daily.readings.length > 0 && (
          <ul className="mini">
            {report.daily.readings.map((r) => <li key={r.slot}><span>{r.slotLabel}</span><b>{r.value} mg/dl</b></li>)}
          </ul>
        )}
      </Report>
      <Report title="Month to date" data={report.monthToDate} />
      <Report title="Previous month" data={report.monthly} />
      <p className="note">Values in mg/dl. Average is rounded to 1 decimal.</p>
    </div>
  );
}
