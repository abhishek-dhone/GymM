import { getErrorMessage } from './errors';
import { formatDateInput, formatDateKey, formatCurrency } from './formatDate';

describe('getErrorMessage', () => {
  test('uses the message sent by the server', () => {
    const error = { isAxiosError: true, response: { status: 400, data: { message: 'Email is invalid' } } };
    expect(getErrorMessage(error, 'fallback')).toBe('Email is invalid');
  });

  test('explains network failures', () => {
    expect(getErrorMessage({ isAxiosError: true }, 'fallback')).toMatch(/cannot reach the server/i);
  });

  test('explains timeouts', () => {
    expect(getErrorMessage({ isAxiosError: true, code: 'ECONNABORTED' }, 'fallback')).toMatch(/too long/i);
  });

  test('falls back for unknown errors (e.g. a bug in our own code)', () => {
    expect(getErrorMessage(new Error('boom'), 'Could not save')).toBe('Could not save');
  });
});

describe('dates', () => {
  test('formatDateInput uses the LOCAL date, not UTC', () => {
    // 00:30 local time on 8 Dec: toISOString() would give 7 Dec in timezones ahead of UTC
    const date = new Date(2026, 11, 8, 0, 30);
    expect(formatDateInput(date)).toBe('2026-12-08');
  });

  test('formatDateKey never shifts the day', () => {
    expect(formatDateKey('2026-12-08')).toBe('December 8, 2026');
  });

  test('formatCurrency', () => {
    expect(formatCurrency(1234567)).toBe('₹12,34,567');
    expect(formatCurrency(undefined)).toBe('₹0');
  });
});
