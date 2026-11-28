import { assertWriteAllowed, ReadOnlyError } from './maintenance';

describe('read-only himoya', () => {
  it('01:00–05:59 da yozish rad etiladi va 06:00 da qayta ochiladi', () => {
    try {
      assertWriteAllowed(new Date('2026-11-22T20:00:00Z')); // Toshkent 01:00
      fail('tashlashi kerak edi');
    } catch (e) {
      expect(e).toBeInstanceOf(ReadOnlyError);
      expect((e as ReadOnlyError).reopensAt.toISOString()).toBe('2026-11-23T01:00:00.000Z');
    }

    expect(() => assertWriteAllowed(new Date('2026-11-22T00:59:59Z'))).toThrow(ReadOnlyError);
  });

  it('06:00 da va faol vaqt davomida yozishga ruxsat', () => {
    expect(() => assertWriteAllowed(new Date('2026-11-22T01:00:00Z'))).not.toThrow(); // 06:00
    expect(() => assertWriteAllowed(new Date('2026-11-22T19:59:59Z'))).not.toThrow(); // 00:59:59
  });
});
