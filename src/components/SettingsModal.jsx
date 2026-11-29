import { useRef, useState } from 'react';
import Modal, { WEEKDAYS } from './Modal.jsx';

export default function SettingsModal({ settings, onSave, onClose, onExport, onImport }) {
  const [s, setS] = useState(settings);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const set = (patch) => setS((cur) => ({ ...cur, ...patch }));
  const toggleDay = (d) => set({ activeDays: s.activeDays.includes(d) ? s.activeDays.filter((x) => x !== d) : [...s.activeDays, d].sort() });

  const submit = (e) => {
    e.preventDefault();
    if (s.dayEnd <= s.dayStart) return setError('Planning hours must end after they start.');
    if (s.activeDays.length === 0) return setError('Pick at least one day for planning tasks.');
    onSave({
      ...s,
      bufferMin: Number(s.bufferMin),
      maxChunkMin: Number(s.maxChunkMin),
      maxTaskMinPerDay: Number(s.maxTaskMinPerDay),
      horizonDays: Number(s.horizonDays),
    });
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      await onImport(data);
      onClose();
    } catch {
      setError('That file is not a valid calendar backup.');
    }
  };

  return (
    <Modal
      title="Settings"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onExport}>Export backup</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={handleFile} />
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="settings-form" className="btn primary">Save</button>
        </>
      }
    >
      <form id="settings-form" className="form" onSubmit={submit}>
        <h3>Auto-planner</h3>
        <div className="row">
          <label>
            Plan tasks from
            <input type="time" value={s.dayStart} onChange={(e) => set({ dayStart: e.target.value })} />
          </label>
          <label>
            Until
            <input type="time" value={s.dayEnd} onChange={(e) => set({ dayEnd: e.target.value })} />
          </label>
        </div>
        <div>
          <span className="label-text">On these days</span>
          <div className="weekday-picker" role="group" aria-label="Planning days">
            {WEEKDAYS.map((name, i) => (
              <button type="button" key={name} className={s.activeDays.includes(i) ? 'on' : ''} onClick={() => toggleDay(i)} aria-pressed={s.activeDays.includes(i)}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <label>
            Break around events
            <select value={s.bufferMin} onChange={(e) => set({ bufferMin: e.target.value })}>
              {[0, 5, 10, 15, 30].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <label>
            Longest session
            <select value={s.maxChunkMin} onChange={(e) => set({ maxChunkMin: e.target.value })}>
              {[45, 60, 90, 120, 180, 240].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            Max task time per day
            <select value={s.maxTaskMinPerDay} onChange={(e) => set({ maxTaskMinPerDay: e.target.value })}>
              {[60, 120, 180, 240, 300, 360, 480, 600, 720].map((m) => <option key={m} value={m}>{m / 60} h</option>)}
            </select>
          </label>
          <label>
            Plan undated tasks within
            <select value={s.horizonDays} onChange={(e) => set({ horizonDays: e.target.value })}>
              {[7, 14, 21, 30, 60].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </label>
        </div>
        <h3>Appearance</h3>
        <label>
          Theme
          <select value={s.theme} onChange={(e) => set({ theme: e.target.value })}>
            <option value="system">Match system</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        {error && <p className="error">{error}</p>}
      </form>
    </Modal>
  );
}
