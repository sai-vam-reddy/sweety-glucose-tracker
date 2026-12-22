import React from 'react';
import { prettyDate } from '../format.js';

export default function ReadingList({ readings, date, onEdit, onDelete }) {
  return (
    <section className="card">
      <h2>Readings for {prettyDate(date)}</h2>
      {readings.length === 0 ? (
        <p className="empty">No readings for this day yet. Add one above.</p>
      ) : (
        <ul className="list">
          {readings.map((r) => (
            <li key={r.id}>
              <span className="slot">{r.slotLabel}</span>
              <strong>{r.value} <small>mg/dl</small></strong>
              <span className="actions">
                <button onClick={() => onEdit(r)}>Edit</button>
                <button className="danger" onClick={() => onDelete(r)}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
