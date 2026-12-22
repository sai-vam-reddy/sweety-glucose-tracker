import React, { useState } from 'react';
import { api } from '../api.js';
import { SLOTS, today } from '../format.js';

// Used for both adding and editing. The parent re-creates it (via `key`) when the day or the edited reading changes.
export default function ReadingForm({ date, editing, onSaved, onCancel }) {
  const [form, setForm] = useState({
    date: editing?.date ?? date,
    slot: editing?.slot ?? 'morning',
    value: editing ? String(editing.value) : '',
  });
  const [error, setError] = useState(null); // { message, field }
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const path = editing ? `/readings/${editing.id}` : '/readings';
      const saved = await api(path, { method: editing ? 'PUT' : 'POST', body: form });
      onSaved(saved);
      if (!editing) setForm({ ...form, value: '' }); // keep the date, ready for the next slot
    } catch (err) {
      setError({ message: err.message, field: err.field });
    } finally {
      setBusy(false);
    }
  }

  const bad = (field) => error?.field === field;

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
      <div className="fields">
        <label>Date
          <input type="date" value={form.date} max={today()} onChange={set('date')} aria-invalid={bad('date')} />
        </label>
        <label>Time slot
          <select value={form.slot} onChange={set('slot')} aria-invalid={bad('slot')}>
            {SLOTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>Glucose (mg/dl)
          <input inputMode="numeric" value={form.value} onChange={set('value')} placeholder="e.g. 110" aria-invalid={bad('value')} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error.message}</p>}
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add reading'}</button>
        {editing && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
