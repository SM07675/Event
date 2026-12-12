import { expect, it } from 'vitest';
import { buildSearchQuery } from '../../src/services/eventsApi.js';
import { toDateTimeLocalInput, toUtcIsoDateTime } from '../../src/utils/adminEventValidation.js';
import { formatEstimatedTotal, formatTicketPrice, validateTicketQuantity } from '../../src/utils/bookingValidation.js';
import { validateAuthForm } from '../../src/utils/authValidation.js';

it('includes events in the final fractional second of the selected UTC day', () => {
  const query = new URLSearchParams(buildSearchQuery({ endDate: '2030-10-01' }));
  expect(query.get('end_date')).toBe('2030-10-01T23:59:59.999999Z');
});

it('retains seconds when editing an event with an offset', () => {
  const local = toDateTimeLocalInput('2030-10-01T03:00:45+05:30');
  expect(toUtcIsoDateTime(local)).toBe('2030-09-30T21:30:45.000Z');
});

it('rejects ticket quantities that would silently round to another integer', () => {
  expect(validateTicketQuantity('9007199254740993', 1e16).quantity).toBeNull();
});

it('counts Unicode code points like the API when validating registration', () => {
  const password = String.fromCodePoint(0x1f680).repeat(6);
  expect(validateAuthForm('register', { email: 'a@example.com', password }).password).toMatch(/12/);
});

it('shows the exact cents of a large booking returned as a decimal string', () => {
  expect(formatTicketPrice('9999999999989999.99')).toBe('$9999999999989999.99');
});

it('estimates large totals without rounding cents or displaying infinity', () => {
  expect(formatEstimatedTotal('9999999999.99', '1000001')).toBe('$10000009999989999.99');
  expect(formatEstimatedTotal('10.00', '9'.repeat(400))).toBe('$0.00');
});
