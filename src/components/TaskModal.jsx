import { useState } from 'react';
import Modal, { CATEGORIES } from './Modal.jsx';

const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600];

export default function TaskModal({ initial, onSave, onDelete, onClose }) {
  const [task, setTask] = useState(() => ({
    title: '',
    category: 'academic',
    durationMin: 60,
    deadline: '',
    priority: 2,
    minChunkMin: 30,
    done: false,
    notes: '',
    ...initial,
  }));
  const [error, setError] = useState('');
  const isNew = !initial?.id;
  const set = (patch) => setTask((cur) => ({ ...cur, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    if (!task.title.trim()) return setError('Give the task a title.');
    const durationMin = Number(task.durationMin);
    if (!durationMin || durationMin < 15) return setError('Estimated time must be at least 15 minutes.');
    onSave({ ...task, title: task.title.trim(), durationMin, priority: Number(task.priority), minChunkMin: Number(task.minChunkMin) });
  };

  const durationOptions = DURATIONS.includes(Number(task.durationMin)) ? DURATIONS : [...DURATIONS, Number(task.durationMin)].sort((a, b) => a - b);

  return (
    <Modal
      title={isNew ? 'New task' : 'Edit task'}
      onClose={onClose}
      footer={
        <>
          {!isNew && <button type="button" className="btn danger" onClick={() => onDelete(task.id)}>Delete</button>}
          {!isNew && (
            <button type="button" className="btn" onClick={() => onSave({ ...task, done: !task.done })}>
              {task.done ? 'Mark not done' : 'Mark done'}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="task-form" className="btn primary">Save</button>
        </>
      }
    >
      <form id="task-form" className="form" onSubmit={submit}>
        <label>
          Task
          <input autoFocus value={task.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Write lab report, Prepare slides" />
        </label>
        <div className="row">
          <label>
            Category
            <select value={task.category} onChange={(e) => set({ category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label>
            Priority
            <select value={task.priority} onChange={(e) => set({ priority: e.target.value })}>
              <option value={3}>High</option>
              <option value={2}>Medium</option>
              <option value={1}>Low</option>
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            Time needed {isNew ? '' : '(remaining)'}
            <select value={task.durationMin} onChange={(e) => set({ durationMin: e.target.value })}>
              {durationOptions.map((m) => (
                <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>
              ))}
            </select>
          </label>
          <label>
            Shortest session
            <select value={task.minChunkMin} onChange={(e) => set({ minChunkMin: e.target.value })}>
              {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
        </div>
        <label>
          Deadline (optional)
          <input type="datetime-local" value={task.deadline} onChange={(e) => set({ deadline: e.target.value })} />
        </label>
        <label>
          Notes
          <textarea rows={2} value={task.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        <p className="hint">The planner splits the task into sessions in your free time, finishing before the deadline. After working on it, lower the time needed and it will re-plan the rest.</p>
        {error && <p className="error">{error}</p>}
      </form>
    </Modal>
  );
}
