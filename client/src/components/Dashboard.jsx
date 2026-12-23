import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { today } from '../format.js';
import ReadingForm from './ReadingForm.jsx';
import ReadingList from './ReadingList.jsx';
import Reports from './Reports.jsx';
import ReadingChart from './ReadingChart.jsx';

export default function Dashboard() {
  const [date, setDate] = useState(today);          // the day being viewed
  const [readings, setReadings] = useState([]);
  const [report, setReport] = useState(null);
  const [chartReadings, setChartReadings] = useState([]);
  const [editing, setEditing] = useState(null);     // the reading being edited, or null
  const [loadError, setLoadError] = useState('');

  // One refresh reloads both the day's list and the reports, so they never disagree.
  const refresh = useCallback(async () => {
    try {
      const [list, rep] = await Promise.all([api(`/readings?date=${date}&limit=10`), api(`/reports?date=${date}`)]);
      setReadings(list.data);
      setReport(rep);
      // Chart data: this month's readings up to the viewed day.
      // The API returns newest first, 100 per page; two pages cover a full month (max 4 x 31).
      const monthStart = `${date.slice(0, 8)}01`;
      const first = await api('/readings?limit=100&page=1');
      const rest = first.total > 100 ? (await api('/readings?limit=100&page=2')).data : [];
      setChartReadings([...first.data, ...rest].filter((r) => r.date >= monthStart && r.date <= date));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    }
  }, [date]);

  useEffect(() => { refresh(); }, [refresh]);

  async function remove(reading) {
    if (!window.confirm(`Delete the ${reading.slotLabel} reading (${reading.value} mg/dl)?`)) return;
    try {
      await api(`/readings/${reading.id}`, { method: 'DELETE' });
      if (editing?.id === reading.id) setEditing(null);
      refresh();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  return (
    <>
      <section className="card dateBar">
        <label>Viewing day
          <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <button onClick={() => setDate(today())}>Today</button>
      </section>
      {loadError && <p className="error" role="alert">{loadError}</p>}

      <div className="columns">
        <div>
          <ReadingForm
            key={editing?.id ?? `new-${date}`}
            date={date}
            editing={editing}
            onCancel={() => setEditing(null)}
            onSaved={(saved) => { setEditing(null); if (saved.date !== date) setDate(saved.date); else refresh(); }}
          />
          <ReadingList readings={readings} date={date} onEdit={setEditing} onDelete={remove} />
        </div>
        <div>
          <Reports report={report} />
          <ReadingChart readings={chartReadings} from={`${date.slice(0, 8)}01`} to={date} />
        </div>
      </div>
    </>
  );
}
