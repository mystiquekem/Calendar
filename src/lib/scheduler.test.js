import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule } from './scheduler.js';
import { expandEvents } from './recurrence.js';

// Monday 2026-11-30 07:00 local
const NOW = new Date(2026, 10, 30, 7, 0);
const base = { dayStart: '08:00', dayEnd: '18:00', bufferMin: 0, maxChunkMin: 120, maxTaskMinPerDay: 600 };

test('weekly events expand on chosen weekdays until end date', () => {
  const ev = { id: 'e', title: 'Lecture', date: '2026-11-30', startTime: '09:00', endTime: '11:00', repeat: 'weekly', days: [1, 3], until: '2026-12-09' };
  const occ = expandEvents([ev], new Date(2026, 10, 30), new Date(2026, 11, 31));
  assert.deepEqual(occ.map((o) => o.occurrenceDate), ['2026-11-30', '2026-12-02', '2026-12-07', '2026-12-09']);
});

test('exceptions skip an occurrence', () => {
  const ev = { id: 'e', title: 'Shift', date: '2026-11-30', startTime: '09:00', endTime: '11:00', repeat: 'weekly', days: [1], until: '', exceptions: ['2026-12-07'] };
  const occ = expandEvents([ev], new Date(2026, 10, 30), new Date(2026, 11, 15));
  assert.deepEqual(occ.map((o) => o.occurrenceDate), ['2026-11-30', '2026-12-14']);
});

test('tasks avoid fixed events', () => {
  const events = [{ id: 'e', title: 'Class', date: '2026-11-30', startTime: '08:00', endTime: '10:00', repeat: 'none' }];
  const tasks = [{ id: 't', title: 'Essay', durationMin: 60, deadline: '2026-11-30T18:00', priority: 2 }];
  const { blocks, unscheduled } = buildSchedule(events, tasks, base, NOW);
  assert.equal(unscheduled.length, 0);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].start.getHours(), 10);
  assert.equal(blocks[0].end.getHours(), 11);
});

test('earlier deadline is scheduled first', () => {
  const tasks = [
    { id: 'late', title: 'Late', durationMin: 60, deadline: '2026-12-05T18:00', priority: 3 },
    { id: 'soon', title: 'Soon', durationMin: 60, deadline: '2026-11-30T12:00', priority: 1 },
  ];
  const { blocks } = buildSchedule([], tasks, base, NOW);
  assert.equal(blocks[0].taskId, 'soon');
  assert.equal(blocks[0].start.getHours(), 8);
});

test('long tasks are split into chunks', () => {
  const tasks = [{ id: 't', title: 'Project', durationMin: 300, deadline: '', priority: 2 }];
  const { blocks } = buildSchedule([], tasks, { ...base, bufferMin: 15 }, NOW);
  assert.ok(blocks.length >= 3);
  assert.ok(blocks.every((b) => (b.end - b.start) / 60000 <= 120));
  assert.equal(blocks.reduce((sum, b) => sum + (b.end - b.start) / 60000, 0), 300);
});

test('reports tasks that cannot fit before their deadline', () => {
  const tasks = [{ id: 't', title: 'Huge', durationMin: 900, deadline: '2026-11-30T18:00', priority: 2 }];
  const { unscheduled } = buildSchedule([], tasks, base, NOW);
  assert.equal(unscheduled.length, 1);
  assert.equal(unscheduled[0].remainingMin, 300);
});

test('done tasks are ignored and daily cap is respected', () => {
  const tasks = [
    { id: 'd', title: 'Done', durationMin: 60, done: true },
    { id: 't', title: 'Study', durationMin: 240, deadline: '' },
  ];
  const { blocks } = buildSchedule([], tasks, { ...base, maxTaskMinPerDay: 120 }, NOW);
  assert.ok(blocks.every((b) => b.taskId === 't'));
  const byDay = {};
  for (const b of blocks) byDay[b.start.toDateString()] = (byDay[b.start.toDateString()] || 0) + (b.end - b.start) / 60000;
  assert.ok(Object.values(byDay).every((m) => m <= 120));
});
