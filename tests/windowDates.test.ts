// Unit tests for the window period calculator. Run: npm test (runs in two time zones).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localISODate, parseISODate, startOfDay, daysBetween, addDays, testStatus } from '../src/lib/windowDates.ts';
import { WINDOW_PERIODS } from '../src/data/windowPeriods.ts';

const d = (s: string) => parseISODate(s)!;

test('same day is 0 days', () => {
  assert.equal(daysBetween(d('2026-12-08'), d('2026-12-08')), 0);
});

test('month, year and leap-year boundaries', () => {
  assert.equal(localISODate(addDays(d('2026-01-31'), 1)), '2026-02-01');
  assert.equal(localISODate(addDays(d('2026-12-31'), 1)), '2027-01-01');
  assert.equal(localISODate(addDays(d('2024-02-28'), 1)), '2024-02-29');
  assert.equal(localISODate(addDays(d('2025-02-28'), 1)), '2025-03-01');
  assert.equal(daysBetween(d('2024-01-01'), d('2025-01-01')), 366);
  assert.equal(daysBetween(d('2025-01-01'), d('2026-01-01')), 365);
});

test('daylight-saving changes do not shift the count', () => {
  // US clocks change on 2026-03-08 and 2026-11-01.
  assert.equal(daysBetween(d('2026-03-07'), d('2026-03-09')), 2);
  assert.equal(daysBetween(d('2026-10-31'), d('2026-11-02')), 2);
  assert.equal(localISODate(addDays(d('2026-03-01'), 45)), '2026-04-15');
  assert.equal(localISODate(addDays(d('2026-10-15'), 33)), '2026-11-17');
});

test('future dates give a negative count', () => {
  assert.equal(daysBetween(d('2026-12-10'), d('2026-12-08')), -2);
});

test('invalid input is rejected', () => {
  for (const bad of ['', 'abc', '2025-02-29', '2026-13-01', '2026-04-31', '2026-1-5', '2026-00-10']) {
    assert.equal(parseISODate(bad), null, bad);
  }
  assert.equal(localISODate(d('2024-02-29')), '2024-02-29');
});

test('local date, not UTC, late in the evening', () => {
  const lateEvening = new Date(2026, 11, 8, 23, 30);
  assert.equal(localISODate(lateEvening), '2026-12-08');
  assert.equal(localISODate(startOfDay(lateEvening)), '2026-12-08');
});

test('status boundaries', () => {
  const exp = d('2026-10-01');
  const early = testStatus(exp, 9, 10, 33);
  assert.equal(early.kind, 'too-early');
  assert.equal(early.kind === 'too-early' && localISODate(early.earliestOn), '2026-10-11');
  const repeat = testStatus(exp, 10, 10, 33);
  assert.equal(repeat.kind, 'repeat');
  assert.equal(repeat.kind === 'repeat' && localISODate(repeat.retestOn), '2026-11-03');
  assert.equal(testStatus(exp, 32, 10, 33).kind, 'repeat');
  assert.equal(testStatus(exp, 33, 10, 33).kind, 'reliable');
  assert.equal(testStatus(exp, 400, 10, 33).kind, 'reliable');
});

test('timing data is consistent', () => {
  assert.ok(WINDOW_PERIODS.length > 0);
  for (const r of WINDOW_PERIODS) {
    assert.ok(Number.isInteger(r.earliest) && r.earliest >= 0, `${r.key} earliest`);
    assert.ok(Number.isInteger(r.reliable) && r.reliable >= r.earliest, `${r.key} reliable >= earliest`);
    assert.ok(r.link.startsWith('/') && r.link.endsWith('/'), `${r.key} link`);
  }
  const keys = WINDOW_PERIODS.map((r) => r.key);
  assert.equal(new Set(keys).size, keys.length, 'unique keys');
});
