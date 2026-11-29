import { expandEvents } from './recurrence.js';
import { atTime, addDays, addMinutes, ceilToStep, minutesBetween, parseDateTime, startOfDay } from './dates.js';

export const DEFAULT_SETTINGS = {
  dayStart: '08:00',        // earliest time tasks may be scheduled
  dayEnd: '22:00',          // latest time tasks may be scheduled
  activeDays: [0, 1, 2, 3, 4, 5, 6], // weekdays tasks may be scheduled on (0 = Sunday)
  bufferMin: 10,            // gap kept around fixed events and between task blocks
  maxChunkMin: 120,         // longest single block of work on a task
  maxTaskMinPerDay: 360,    // cap on auto-scheduled minutes per day
  horizonDays: 21,          // how far ahead to plan tasks with no deadline
  theme: 'system',          // 'light' | 'dark' | 'system'
};

const STEP = 15; // scheduling granularity in minutes
const MAX_HORIZON_DAYS = 90;

/**
 * Task shape:
 * {
 *   id, title, category,
 *   durationMin,               // total estimated effort
 *   deadline: 'YYYY-MM-DDTHH:MM' | '',
 *   priority: 1 | 2 | 3,       // 3 = high
 *   minChunkMin,               // shortest block worth scheduling (default 30)
 *   done: boolean
 * }
 *
 * Returns { blocks, unscheduled }:
 *   blocks: [{ taskId, title, category, start: Date, end: Date, part, parts }]
 *   unscheduled: [{ taskId, title, remainingMin, reason }]
 *
 * Strategy: earliest-deadline-first greedy fill of free time (which is optimal for
 * meeting deadlines when work can be split), with priority as the tie-breaker.
 */
export function buildSchedule(events, tasks, settings = {}, now = new Date()) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const planStart = ceilToStep(now, STEP);

  const openTasks = tasks
    .filter((t) => !t.done && Number(t.durationMin) > 0)
    .map((t) => ({ ...t, deadlineDate: parseDateTime(t.deadline) }));

  // Planning horizon: cover every deadline, but at least horizonDays.
  let horizonEnd = addDays(startOfDay(planStart), s.horizonDays + 1);
  for (const t of openTasks) {
    if (t.deadlineDate && t.deadlineDate > horizonEnd) horizonEnd = t.deadlineDate;
  }
  const maxEnd = addDays(startOfDay(planStart), MAX_HORIZON_DAYS);
  if (horizonEnd > maxEnd) horizonEnd = maxEnd;

  const days = buildFreeTime(events, s, planStart, horizonEnd);

  openTasks.sort((a, b) => {
    const da = a.deadlineDate ? a.deadlineDate.getTime() : Infinity;
    const db = b.deadlineDate ? b.deadlineDate.getTime() : Infinity;
    if (da !== db) return da - db;
    if ((b.priority || 2) !== (a.priority || 2)) return (b.priority || 2) - (a.priority || 2);
    return Number(b.durationMin) - Number(a.durationMin);
  });

  const blocks = [];
  const unscheduled = [];

  for (const task of openTasks) {
    let remaining = Math.ceil(Number(task.durationMin) / STEP) * STEP;
    const minChunk = Math.max(STEP, Number(task.minChunkMin) || 30);
    const limit = task.deadlineDate || horizonEnd;
    const taskBlocks = [];

    if (task.deadlineDate && task.deadlineDate <= planStart) {
      unscheduled.push({ taskId: task.id, title: task.title, remainingMin: remaining, reason: 'Deadline has passed' });
      continue;
    }

    for (const day of days) {
      if (remaining <= 0) break;
      if (day.start >= limit) break;

      for (const slot of day.free) {
        // Keep filling this slot until it, the day's cap, or the task runs out.
        while (remaining > 0) {
          const dayLeft = s.maxTaskMinPerDay - day.used;
          const slotEnd = slot.end < limit ? slot.end : limit;
          const avail = minutesBetween(slot.start, slotEnd);

          let chunk = Math.min(remaining, s.maxChunkMin, avail, dayLeft);
          chunk = Math.floor(chunk / STEP) * STEP;
          // Skip slivers too small to be useful, unless they finish the task.
          if (chunk <= 0 || (chunk < minChunk && chunk < remaining)) break;

          const start = slot.start;
          const end = addMinutes(start, chunk);
          taskBlocks.push({ taskId: task.id, title: task.title, category: task.category, start, end });
          remaining -= chunk;
          day.used += chunk;
          // Consume the used part of the slot, plus a buffer before the next block.
          slot.start = ceilToStep(addMinutes(end, s.bufferMin), STEP);
        }
        if (remaining <= 0 || s.maxTaskMinPerDay - day.used < STEP) break;
      }
      day.free = day.free.filter((f) => minutesBetween(f.start, f.end) >= STEP);
    }

    taskBlocks.forEach((b, i) => {
      b.part = i + 1;
      b.parts = taskBlocks.length;
    });
    blocks.push(...taskBlocks);

    if (remaining > 0) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        remainingMin: remaining,
        reason: task.deadlineDate ? 'Not enough free time before the deadline' : 'Not enough free time in the planning window',
      });
    }
  }

  blocks.sort((a, b) => a.start - b.start);
  return { blocks, unscheduled };
}

/** For each planning day, the free intervals inside working hours, avoiding fixed events. */
function buildFreeTime(events, s, planStart, horizonEnd) {
  const busy = expandEvents(events, addDays(startOfDay(planStart), -1), addDays(horizonEnd, 1)).map((o) => ({
    start: addMinutes(o.start, -s.bufferMin),
    end: addMinutes(o.end, s.bufferMin),
  }));
  const active = new Set(s.activeDays);
  const days = [];

  for (let day = startOfDay(planStart); day < horizonEnd; day = addDays(day, 1)) {
    if (!active.has(day.getDay())) continue;
    let winStart = atTime(day, s.dayStart);
    const winEnd = atTime(day, s.dayEnd);
    if (winEnd <= planStart) continue;
    if (winStart < planStart) winStart = planStart;
    if (winEnd <= winStart) continue;

    let free = [{ start: winStart, end: winEnd }];
    for (const b of busy) {
      if (b.end <= winStart || b.start >= winEnd) continue;
      free = subtract(free, b);
    }
    free = free
      .map((f) => ({ start: ceilToStep(f.start, STEP), end: f.end }))
      .filter((f) => minutesBetween(f.start, f.end) >= STEP);
    days.push({ start: day, free, used: 0 });
  }
  return days;
}

function subtract(intervals, cut) {
  const out = [];
  for (const iv of intervals) {
    if (cut.end <= iv.start || cut.start >= iv.end) {
      out.push(iv);
      continue;
    }
    if (cut.start > iv.start) out.push({ start: iv.start, end: cut.start });
    if (cut.end < iv.end) out.push({ start: cut.end, end: iv.end });
  }
  return out;
}
