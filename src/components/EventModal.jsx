import { useState } from 'react';
import Modal, { CATEGORIES, WEEKDAYS } from './Modal.jsx';
import { parseDate } from '../lib/dates.js';

/**
 * Create / edit a fixed event (class, lecture, shift, meeting...).
 * `occurrenceDate` is set when the user clicked one occurrence of a repeating event.
 */
export default function EventModal({ initial, occurrenceDate, onSave, onDelete, onClose }) {
  const [ev, setEv] = useState(() => ({
    title: '',
    category: 'academic',
    repeat: 'none',
    days: [],
    until: '',
    location: '',
    notes: '',
    exceptions: [],
    ...initial,
  }));
  const [error, setError] = useState('');
  const isNew = !initial?.id;
  const set = (patch) => setEv((cur) => ({ ...cur, ...patch }));

  const toggleDay = (d) => set({ days: ev.days.includes(d) ? ev.days.filter((x) => x !== d) : [...ev.days, d].sort() });

  const submit = (e) => {
    e.preventDefault();
    if (!ev.title.trim()) return setError('Give the event a title.');
    if (!ev.date || !ev.startTime || !ev.endTime) return setError('Date, start and end time are required.');
    if (ev.endTime === ev.startTime) return setError('End time must differ from start time.');
    const out = { ...ev, title: ev.title.trim() };
    if (out.repeat === 'weekly' && out.days.length === 0) out.days = [parseDate(out.date).getDay()];
    if (out.repeat !== 'weekly') {
      out.days = [];
      out.until = '';
    }
    onSave(out);
  };

  const skipOccurrence = () => onSave({ ...ev, exceptions: [...(ev.exceptions || []), occurrenceDate] });

  return (
    <Modal
      title={isNew ? 'New event' : 'Edit event'}
      onClose={onClose}
      footer={
        <>
          {!isNew && <button type="button" className="btn danger" onClick={() => onDelete(ev.id)}>Delete{ev.repeat === 'weekly' ? ' series' : ''}</button>}
          {!isNew && ev.repeat === 'weekly' && occurrenceDate && (
            <button type="button" className="btn" onClick={skipOccurrence}>Skip {occurrenceDate}</button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="event-form" className="btn primary">Save</button>
        </>
      }
    >
      <form id="event-form" className="form" onSubmit={submit}>
        <label>
          Title
          <input autoFocus value={ev.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. COMP101 Lecture, Café shift" />
        </label>
        <div className="row">
          <label>
            Category
            <select value={ev.category} onChange={(e) => set({ category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label>
            Location
            <input value={ev.location} onChange={(e) => set({ location: e.target.value })} placeholder="Optional" />
          </label>
        </div>
        <div className="row">
          <label>
            {ev.repeat === 'weekly' ? 'Starts on' : 'Date'}
            <input type="date" value={ev.date || ''} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label>
            Start
            <input type="time" value={ev.startTime || ''} onChange={(e) => set({ startTime: e.target.value })} />
          </label>
          <label>
            End
            <input type="time" value={ev.endTime || ''} onChange={(e) => set({ endTime: e.target.value })} />
          </label>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={ev.repeat === 'weekly'} onChange={(e) => set({ repeat: e.target.checked ? 'weekly' : 'none' })} />
          Repeats weekly
        </label>
        {ev.repeat === 'weekly' && (
          <>
            <div className="weekday-picker" role="group" aria-label="Repeat on">
              {WEEKDAYS.map((name, i) => (
                <button type="button" key={name} className={ev.days.includes(i) ? 'on' : ''} onClick={() => toggleDay(i)} aria-pressed={ev.days.includes(i)}>
                  {name}
                </button>
              ))}
            </div>
            <label>
              Ends on (leave empty for no end)
              <input type="date" value={ev.until} onChange={(e) => set({ until: e.target.value })} />
            </label>
            {ev.exceptions?.length > 0 && (
              <p className="hint">
                Skipped dates: {ev.exceptions.join(', ')}{' '}
                <button type="button" className="link-btn" onClick={() => set({ exceptions: [] })}>Restore all</button>
              </p>
            )}
          </>
        )}
        <label>
          Notes
          <textarea rows={2} value={ev.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        {error && <p className="error">{error}</p>}
      </form>
    </Modal>
  );
}
