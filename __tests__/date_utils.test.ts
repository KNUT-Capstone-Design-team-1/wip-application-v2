import { formatDate, isModified } from '../src/utils/dateUtils';

describe('dateUtils nullable updateDate handling', () => {
  it('returns false from isModified when updateDate is null, undefined, empty, or invalid', () => {
    expect(isModified('2026-12-11T10:00:00Z', null)).toBe(false);
    expect(isModified('2026-12-11T10:00:00Z', undefined)).toBe(false);
    expect(isModified('2026-12-11T10:00:00Z', '')).toBe(false);
    expect(isModified('2026-12-11T10:00:00Z', '   ')).toBe(false);
    expect(isModified('2026-12-11T10:00:00Z', 'invalid-date')).toBe(false);
  });

  it('compares createDate and valid updateDate accurately', () => {
    expect(isModified('2026-12-11 10:00', '2026-12-11 10:00')).toBe(false);
    expect(isModified('2026-12-11 10:00', '2026-12-12 09:30')).toBe(true);
  });

  it('returns empty string from formatDate on null, undefined, empty, or invalid values', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('')).toBe('');
    expect(formatDate('not-a-date')).toBe('');
    expect(formatDate('2026-12-11 13:45')).toBe('2026-12-11 13:45');
  });
});
