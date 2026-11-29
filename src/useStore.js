import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase.js';
import { DEFAULT_SETTINGS } from './lib/scheduler.js';

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

/**
 * Data store for events, tasks and settings.
 * - With a signed-in Firebase user: live-synced Firestore under users/{uid}/...
 * - Without Firebase configured: saved in this browser's localStorage ("local mode").
 */
export function useStore(user, localMode) {
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const uid = user?.uid;

  useEffect(() => {
    if (localMode) {
      setEvents(readLocal('events', []));
      setTasks(readLocal('tasks', []));
      setSettings({ ...DEFAULT_SETTINGS, ...readLocal('settings', {}) });
      setLoading(false);
      return undefined;
    }
    if (!uid) return undefined;

    setLoading(true);
    let pending = 3;
    const ready = () => (pending -= 1) <= 0 && setLoading(false);
    const withIds = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

    const unsubs = [
      onSnapshot(collection(db, 'users', uid, 'events'), (snap) => { setEvents(withIds(snap)); ready(); }, console.error),
      onSnapshot(collection(db, 'users', uid, 'tasks'), (snap) => { setTasks(withIds(snap)); ready(); }, console.error),
      onSnapshot(doc(db, 'users', uid, 'meta', 'settings'), (snap) => {
        setSettings({ ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) });
        ready();
      }, console.error),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, localMode]);

  const api = useMemo(() => {
    const saveItem = (kind, setter) => async (item) => {
      const saved = { ...item, id: item.id || newId(), updatedAt: Date.now() };
      if (localMode) {
        setter((list) => {
          const next = list.some((x) => x.id === saved.id) ? list.map((x) => (x.id === saved.id ? saved : x)) : [...list, saved];
          writeLocal(kind, next);
          return next;
        });
      } else {
        const { id, ...data } = saved;
        await setDoc(doc(db, 'users', uid, kind, id), clean(data));
      }
      return saved;
    };

    const removeItem = (kind, setter) => async (id) => {
      if (localMode) {
        setter((list) => {
          const next = list.filter((x) => x.id !== id);
          writeLocal(kind, next);
          return next;
        });
      } else {
        await deleteDoc(doc(db, 'users', uid, kind, id));
      }
    };

    const saveEvent = saveItem('events', setEvents);
    const saveTask = saveItem('tasks', setTasks);
    const saveSettings = async (next) => {
      const merged = { ...DEFAULT_SETTINGS, ...next };
      setSettings(merged);
      if (localMode) writeLocal('settings', merged);
      else await setDoc(doc(db, 'users', uid, 'meta', 'settings'), clean(merged));
    };

    return {
      saveEvent,
      deleteEvent: removeItem('events', setEvents),
      saveTask,
      deleteTask: removeItem('tasks', setTasks),
      saveSettings,
      /** Merge a backup file into the current data (items with the same id are overwritten). */
      importAll: async (data) => {
        for (const e of data.events || []) await saveEvent(e);
        for (const t of data.tasks || []) await saveTask(t);
        if (data.settings) await saveSettings(data.settings);
      },
    };
  }, [uid, localMode]);

  return { events, tasks, settings, loading, ...api };
}

// Firestore rejects `undefined` values.
function clean(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(`calendar.${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  localStorage.setItem(`calendar.${key}`, JSON.stringify(value));
}
