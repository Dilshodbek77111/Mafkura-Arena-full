import { activeSecondsBetween, isActiveWindow, nextActiveAt } from './time';

const utc = (s: string) => new Date(s);

describe('faol vaqt (Asia/Tashkent, UTC+5)', () => {
  it('06:00 faol, 05:59 read-only', () => {
    expect(isActiveWindow(utc('2026-11-22T01:00:00Z'))).toBe(true);  // 06:00
    expect(isActiveWindow(utc('2026-11-22T00:59:59Z'))).toBe(false); // 05:59:59
  });

  it('00:59 faol, 01:00 read-only', () => {
    expect(isActiveWindow(utc('2026-11-22T19:59:59Z'))).toBe(true);  // 00:59:59
    expect(isActiveWindow(utc('2026-11-22T20:00:00Z'))).toBe(false); // 01:00
  });

  it('nextActiveAt: 01:00 dan keyin shu kunning 06:00 vaqti', () => {
    expect(nextActiveAt(utc('2026-11-22T20:00:00Z')).toISOString()).toBe('2026-11-23T01:00:00.000Z');
    expect(nextActiveAt(utc('2026-11-22T23:30:00Z')).toISOString()).toBe('2026-11-23T01:00:00.000Z');
    expect(nextActiveAt(utc('2026-11-22T00:00:00Z')).toISOString()).toBe('2026-11-22T01:00:00.000Z');
    expect(nextActiveAt(utc('2026-11-22T01:00:00Z')).toISOString()).toBe('2026-11-22T01:00:00.000Z');
  });

  it('activeSecondsBetween: faqat faol soatlar sanaladi', () => {
    // 05:00→08:00 Toshkent = faol 2 soat
    expect(activeSecondsBetween(utc('2026-11-22T00:00:00Z'), utc('2026-11-22T03:00:00Z'))).toBe(7200);

    // 00:30 → 12:00 = 30 daqiqa + 6 soat
    expect(activeSecondsBetween(utc('2026-11-22T19:30:00Z'), utc('2026-11-23T07:00:00Z'))).toBe(23400);

    // 01:00–05:59 oralig'i butunlay read-only
    expect(activeSecondsBetween(utc('2026-11-22T20:00:00Z'), utc('2026-11-23T00:59:00Z'))).toBe(0);

    // Teskari vaqt oralig'i
    expect(activeSecondsBetween(utc('2026-11-22T08:00:00Z'), utc('2026-11-22T05:00:00Z'))).toBe(0);
  });
});
