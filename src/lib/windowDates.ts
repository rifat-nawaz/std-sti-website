// Date math for the window period calculator. Pure functions, all in the visitor's local
// time, so they can be unit-tested (tests/windowDates.test.ts).

/** "YYYY-MM-DD" for a date, in local time (not UTC). */
export function localISODate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parse "YYYY-MM-DD" as a local calendar date. Returns null for anything invalid. */
export function parseISODate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

/** Midnight at the start of the given day, local time. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole calendar days from `from` to `to`. Safe across daylight-saving changes. */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

/** The calendar date `n` days after `d`. */
export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export type TestStatus =
  | { kind: 'reliable' }
  | { kind: 'repeat'; retestOn: Date }
  | { kind: 'too-early'; earliestOn: Date };

/** Where a test stands `days` after exposure, for a test with the given window (in days). */
export function testStatus(exposure: Date, days: number, earliest: number, reliable: number): TestStatus {
  if (days >= reliable) return { kind: 'reliable' };
  if (days >= earliest) return { kind: 'repeat', retestOn: addDays(exposure, reliable) };
  return { kind: 'too-early', earliestOn: addDays(exposure, earliest) };
}
