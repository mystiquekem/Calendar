// Small local-time date helpers. All dates are handled in the browser's local time zone.

export const MS_MIN = 60 * 1000;

/** 'YYYY-MM-DD' -> Date at local midnight */
export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Date -> 'YYYY-MM-DD' (local) */
export function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Date -> 'HH:MM' (local) */
export function toTimeStr(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DDTHH:MM' -> Date (local); returns null for empty input */
export function parseDateTime(str) {
  if (!str) return null;
  const [datePart, timePart = '00:00'] = str.split('T');
  return atTime(parseDate(datePart), timePart);
}

/** Date -> 'YYYY-MM-DDTHH:MM' (local), for <input type="datetime-local"> */
export function toDateTimeStr(date) {
  return `${toDateStr(date)}T${toTimeStr(date)}`;
}

/** Returns a new Date on the same day as `day`, at local time 'HH:MM' */
export function atTime(day, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  d.setHours(h, m, 0, 0);
  return d;
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function addMinutes(date, n) {
  return new Date(date.getTime() + n * MS_MIN);
}

export function minutesBetween(a, b) {
  return Math.round((b.getTime() - a.getTime()) / MS_MIN);
}

/** Round up to the next multiple of `step` minutes */
export function ceilToStep(date, step) {
  const ms = step * MS_MIN;
  return new Date(Math.ceil(date.getTime() / ms) * ms);
}

export function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function formatDeadline(date, now = new Date()) {
  const opts = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' };
  const diffDays = Math.round((startOfDay(date) - startOfDay(now)) / (24 * 60 * MS_MIN));
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (diffDays === 0) return `Today ${time}`;
  if (diffDays === 1) return `Tomorrow ${time}`;
  return date.toLocaleString(undefined, opts);
}
