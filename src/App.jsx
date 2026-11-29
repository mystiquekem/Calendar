import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import classicThemePlugin from '@fullcalendar/react/themes/classic';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';

import { auth, firebaseEnabled, googleProvider } from './firebase.js';
import { useStore } from './useStore.js';
import { buildSchedule } from './lib/scheduler.js';
import { expandEvents } from './lib/recurrence.js';
import { addDays, minutesBetween, toDateStr, toTimeStr } from './lib/dates.js';
import EventModal from './components/EventModal.jsx';
import TaskModal from './components/TaskModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import TaskPanel from './components/TaskPanel.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const localMode = !firebaseEnabled;

  useEffect(() => {
    if (localMode) return undefined;
    return onAuthStateChanged(auth, setUser);
  }, [localMode]);

  if (!localMode && user === undefined) return <div className="center-screen">Loading…</div>;
  if (!localMode && !user) return <SignIn />;
  return <Planner user={user} localMode={localMode} />;
}

function SignIn() {
  const [error, setError] = useState('');
  const signIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <div className="center-screen">
      <div className="signin-card">
        <h1>Planner</h1>
        <p>Your work &amp; academic calendar with an auto-planned timetable.</p>
        <button className="btn primary" onClick={signIn}>Sign in with Google</button>
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

function Planner({ user, localMode }) {
  const store = useStore(user, localMode);
  const { events, tasks, settings } = store;
  const calRef = useRef(null);
  const [modal, setModal] = useState(null); // { kind: 'event'|'task'|'settings', ... }
  const [range, setRange] = useState(null);
  const [now, setNow] = useState(() => new Date());

  // Re-plan every 5 minutes so the plan always starts from "now".
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const theme = useTheme(settings.theme);

  const schedule = useMemo(() => buildSchedule(events, tasks, settings, now), [events, tasks, settings, now]);

  const calendarEvents = useMemo(() => {
    if (!range) return [];
    const fixed = expandEvents(events, range.start, range.end).map((o) => ({
      id: `ev:${o.eventId}:${o.occurrenceDate}`,
      title: o.title,
      start: o.start,
      end: o.end,
      className: `cat-${o.category} fixed`,
      color: 'transparent',
      editable: o.event.repeat !== 'weekly',
      extendedProps: { kind: 'event', style: 'fixed', category: o.category, eventId: o.eventId, occurrenceDate: o.occurrenceDate, location: o.event.location, repeating: o.event.repeat === 'weekly' },
    }));
    const planned = schedule.blocks
      .filter((b) => b.end > range.start && b.start < range.end)
      .map((b, i) => ({
        id: `task:${b.taskId}:${i}`,
        title: b.parts > 1 ? `${b.title} (${b.part}/${b.parts})` : b.title,
        start: b.start,
        end: b.end,
        className: `cat-${b.category} planned`,
        color: 'transparent',
        editable: false,
        extendedProps: { kind: 'task', style: 'planned', category: b.category, taskId: b.taskId },
      }));
    const deadlines = tasks
      .filter((t) => !t.done && t.deadline)
      .map((t) => ({
        id: `due:${t.id}`,
        title: `Due: ${t.title}`,
        start: t.deadline,
        end: new Date(new Date(t.deadline).getTime() + 15 * 60 * 1000),
        className: `cat-${t.category} deadline`,
        color: 'transparent',
        editable: false,
        extendedProps: { kind: 'task', style: 'deadline', category: t.category, taskId: t.id },
      }));
    return [...fixed, ...planned, ...deadlines];
  }, [events, tasks, schedule, range]);

  const close = () => setModal(null);

  const openEvent = (eventId, occurrenceDate) => {
    const ev = events.find((e) => e.id === eventId);
    if (ev) setModal({ kind: 'event', initial: ev, occurrenceDate });
  };
  const openTask = (taskId) => {
    const t = tasks.find((x) => x.id === taskId);
    if (t) setModal({ kind: 'task', initial: t });
  };

  const handleSelect = (info) => {
    calRef.current?.getApi().unselect();
    let { start, end } = info;
    if (info.allDay) {
      // Picked a day in month view: default to 9-10am.
      start = new Date(start);
      start.setHours(9, 0, 0, 0);
      end = new Date(start.getTime() + 60 * 60 * 1000);
    }
    setModal({ kind: 'event', initial: { date: toDateStr(start), startTime: toTimeStr(start), endTime: toTimeStr(end) } });
  };

  const handleMove = async (info) => {
    const { eventId } = info.event.extendedProps;
    const ev = events.find((e) => e.id === eventId);
    if (!ev || ev.repeat === 'weekly') return info.revert();
    const { start, end } = info.event;
    if (!end || minutesBetween(start, end) < 5) return info.revert();
    await store.saveEvent({ ...ev, date: toDateStr(start), startTime: toTimeStr(start), endTime: toTimeStr(end) });
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), events, tasks, settings }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `planner-backup-${toDateStr(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const toggleTheme = () => {
    const current = document.documentElement.dataset.theme;
    store.saveSettings({ ...settings, theme: current === 'dark' ? 'light' : 'dark' });
  };

  const plannedThisWeek = useMemo(() => {
    const end = addDays(now, 7);
    return schedule.blocks.filter((b) => b.start < end).reduce((m, b) => m + minutesBetween(b.start, b.end), 0);
  }, [schedule, now]);

  return (
    <div className="app">
      <header className="topbar">
        <h1>Planner</h1>
        <span className="stat" title="Task time auto-planned over the next 7 days">
          {Math.round(plannedThisWeek / 6) / 10} h of tasks planned this week
        </span>
        <span className="spacer" />
        <button className="btn" onClick={() => setModal({ kind: 'event', initial: { date: toDateStr(now), startTime: '09:00', endTime: '10:00' } })}>+ Event</button>
        <button className="icon-btn" onClick={toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode">◐</button>
        <button className="icon-btn" onClick={() => setModal({ kind: 'settings' })} title="Settings" aria-label="Settings">⚙</button>
        {!localMode && (
          <button className="btn small" onClick={() => signOut(auth)} title={user.email}>Sign out</button>
        )}
      </header>

      {localMode && (
        <div className="banner">
          Local mode: Firebase isn't configured, so data is saved in this browser only. See the README to connect Firebase.
        </div>
      )}

      <main className="layout">
        <TaskPanel
          tasks={tasks}
          schedule={schedule}
          now={now}
          onAdd={() => setModal({ kind: 'task', initial: null })}
          onEdit={(t) => setModal({ kind: 'task', initial: t })}
          onToggleDone={(t) => store.saveTask({ ...t, done: !t.done })}
          onJump={(date) => calRef.current?.getApi().gotoDate(date)}
        />
        <section className="calendar-wrap">
          {store.loading ? (
            <div className="center-screen">Loading your calendar…</div>
          ) : (
            <FullCalendar
              ref={calRef}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, classicThemePlugin]}
              colorScheme={theme}
              initialView={window.innerWidth < 700 ? 'timeGridDay' : 'timeGridWeek'}
              headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' }}
              initialDate={new URLSearchParams(window.location.search).get('date') || undefined}
              firstDay={1}
              nowIndicator
              allDaySlot={false}
              slotMinTime="06:00:00"
              slotMaxTime="24:00:00"
              scrollTime="08:00:00"
              height="100%"
              selectable
              selectMirror
              editable
              eventDurationEditable
              events={calendarEvents}
              datesSet={(info) => setRange({ start: info.start, end: info.end })}
              select={handleSelect}
              eventDrop={handleMove}
              eventResize={handleMove}
              eventClick={(info) => {
                const p = info.event.extendedProps;
                if (p.kind === 'event') openEvent(p.eventId, p.repeating ? p.occurrenceDate : null);
                else openTask(p.taskId);
              }}
              eventContent={(arg) => {
                const p = arg.event.extendedProps;
                return (
                  <div className={`evt ${p.style} cat-${p.category}`}>
                    <div className="evt-title">{arg.event.title}</div>
                    {!p.style.includes('deadline') && arg.timeText && <div className="evt-sub">{arg.timeText}{p.location ? ` · ${p.location}` : ''}</div>}
                  </div>
                );
              }}
            />
          )}
        </section>
      </main>

      {modal?.kind === 'event' && (
        <EventModal
          initial={modal.initial}
          occurrenceDate={modal.occurrenceDate}
          onClose={close}
          onSave={async (ev) => { await store.saveEvent(ev); close(); }}
          onDelete={async (id) => { if (confirm('Delete this event?')) { await store.deleteEvent(id); close(); } }}
        />
      )}
      {modal?.kind === 'task' && (
        <TaskModal
          initial={modal.initial}
          onClose={close}
          onSave={async (t) => { await store.saveTask(t); close(); }}
          onDelete={async (id) => { if (confirm('Delete this task?')) { await store.deleteTask(id); close(); } }}
        />
      )}
      {modal?.kind === 'settings' && (
        <SettingsModal
          settings={settings}
          onClose={close}
          onSave={async (s) => { await store.saveSettings(s); close(); }}
          onExport={exportBackup}
          onImport={store.importAll}
        />
      )}
    </div>
  );
}

function useTheme(theme) {
  const [resolved, setResolved] = useState(() => document.documentElement.dataset.theme || 'light');
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const next = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = next;
      setResolved(next);
    };
    apply();
    localStorage.setItem('calendar.theme', theme); // lets index.html apply it before first paint
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  return resolved;
}
