import { useMemo, useState } from 'react';
import { formatDeadline, formatDuration, parseDateTime } from '../lib/dates.js';

const PRIORITY = { 3: 'High', 2: 'Med', 1: 'Low' };

export default function TaskPanel({ tasks, schedule, now, onAdd, onEdit, onToggleDone, onJump }) {
  const [showDone, setShowDone] = useState(false);
  const [filter, setFilter] = useState('all');

  const { open, done, nextBlock, problems } = useMemo(() => {
    const nextBlock = {};
    for (const b of schedule.blocks) if (!nextBlock[b.taskId]) nextBlock[b.taskId] = b;
    const problems = Object.fromEntries(schedule.unscheduled.map((u) => [u.taskId, u]));
    const matches = (t) => filter === 'all' || t.category === filter;
    const byDeadline = (a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || (b.priority || 2) - (a.priority || 2);
    return {
      open: tasks.filter((t) => !t.done && matches(t)).sort(byDeadline),
      done: tasks.filter((t) => t.done && matches(t)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      nextBlock,
      problems,
    };
  }, [tasks, schedule, filter]);

  const problemCount = schedule.unscheduled.length;

  return (
    <aside className="task-panel">
      <div className="panel-head">
        <h2>Tasks</h2>
        <button className="btn primary small" onClick={onAdd}>+ Task</button>
      </div>

      <div className="segmented" role="tablist" aria-label="Filter tasks">
        {['all', 'academic', 'work', 'personal'].map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {problemCount > 0 && (
        <p className="alert">
          {problemCount} task{problemCount > 1 ? 's' : ''} can't fully fit in your free time. Free up time, extend the deadline, or allow more task hours per day in Settings.
        </p>
      )}

      {open.length === 0 && <p className="empty">No open tasks. Add one and it will be scheduled into your free time automatically.</p>}

      <ul className="task-list">
        {open.map((t) => {
          const next = nextBlock[t.id];
          const problem = problems[t.id];
          const deadline = parseDateTime(t.deadline);
          const overdue = deadline && deadline < now;
          return (
            <li key={t.id} className={`task cat-${t.category}`}>
              <input type="checkbox" checked={false} onChange={() => onToggleDone(t)} aria-label={`Mark ${t.title} done`} />
              <button className="task-main" onClick={() => onEdit(t)}>
                <span className="task-title">{t.title}</span>
                <span className="task-meta">
                  <span className={`pill p${t.priority || 2}`}>{PRIORITY[t.priority || 2]}</span>
                  {formatDuration(Number(t.durationMin))}
                  {deadline && <span className={overdue ? 'overdue' : ''}> · due {formatDeadline(deadline, now)}</span>}
                </span>
                {problem ? (
                  <span className="task-warn">⚠ {formatDuration(problem.remainingMin)} unplanned: {problem.reason.toLowerCase()}</span>
                ) : next ? (
                  <span className="task-next">Next: {formatDeadline(next.start, now)}{next.parts > 1 ? ` (${next.parts} sessions)` : ''}</span>
                ) : null}
              </button>
              {next && <button className="icon-btn" title="Show on calendar" aria-label="Show on calendar" onClick={() => onJump(next.start)}>→</button>}
            </li>
          );
        })}
      </ul>

      {done.length > 0 && (
        <div className="done-section">
          <button className="link-btn" onClick={() => setShowDone((v) => !v)}>
            {showDone ? 'Hide' : 'Show'} completed ({done.length})
          </button>
          {showDone && (
            <ul className="task-list">
              {done.map((t) => (
                <li key={t.id} className={`task done cat-${t.category}`}>
                  <input type="checkbox" checked onChange={() => onToggleDone(t)} aria-label={`Mark ${t.title} not done`} />
                  <button className="task-main" onClick={() => onEdit(t)}>
                    <span className="task-title">{t.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
