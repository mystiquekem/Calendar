import { parseDate, atTime, addDays, startOfDay, toDateStr } from './dates.js';

/**
 * Fixed event shape:
 * {
 *   id, title, category: 'work' | 'academic' | 'personal',
 *   date: 'YYYY-MM-DD',          // first (or only) date
 *   startTime: 'HH:MM', endTime: 'HH:MM',
 *   repeat: 'none' | 'weekly',
 *   days: [0..6],                // weekdays for weekly repeat (0 = Sunday)
 *   until: 'YYYY-MM-DD' | '',    // last date of weekly repeat (inclusive), '' = forever
 *   exceptions: ['YYYY-MM-DD'],  // skipped occurrence dates
 *   location, notes
 * }
 */

/** Expand fixed events into concrete occurrences overlapping [rangeStart, rangeEnd). */
export function expandEvents(events, rangeStart, rangeEnd) {
  const out = [];
  const firstDay = startOfDay(rangeStart);

  for (const ev of events) {
    if (!ev.date || !ev.startTime || !ev.endTime) continue;
    const evStart = parseDate(ev.date);
    const exceptions = new Set(ev.exceptions || []);

    const pushOccurrence = (day) => {
      const dateStr = toDateStr(day);
      if (exceptions.has(dateStr)) return;
      const start = atTime(day, ev.startTime);
      let end = atTime(day, ev.endTime);
      if (end <= start) end = addDays(end, 1); // ends after midnight
      if (end <= rangeStart || start >= rangeEnd) return;
      out.push({ eventId: ev.id, occurrenceDate: dateStr, title: ev.title, category: ev.category, start, end, event: ev });
    };

    if (ev.repeat !== 'weekly') {
      pushOccurrence(evStart);
      continue;
    }

    const days = new Set(ev.days && ev.days.length ? ev.days : [evStart.getDay()]);
    const until = ev.until ? parseDate(ev.until) : null;
    // start one day early so occurrences that run past midnight into the range are kept
    let day = addDays(firstDay > evStart ? firstDay : evStart, firstDay > evStart ? -1 : 0);
    if (day < evStart) day = evStart;
    for (; day < rangeEnd; day = addDays(day, 1)) {
      if (until && day > until) break;
      if (days.has(day.getDay())) pushOccurrence(day);
    }
  }

  return out.sort((a, b) => a.start - b.start);
}

