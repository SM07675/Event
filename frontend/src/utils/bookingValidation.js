export function validateTicketQuantity(rawValue, availableSeats) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) {
    return { error: 'Please enter a ticket quantity.', quantity: null };
  }

  if (!/^\d+$/.test(trimmed)) {
    return { error: 'Ticket quantity must be a whole number of at least 1.', quantity: null };
  }

  const quantity = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(quantity)) {
    return { error: 'Ticket quantity is too large.', quantity: null };
  }
  if (quantity < 1) {
    return { error: 'Ticket quantity must be at least 1.', quantity: null };
  }

  if (quantity > availableSeats) {
    const unit = availableSeats === 1 ? 'seat' : 'seats';
    return { error: `Only ${availableSeats} ${unit} available for this event.`, quantity: null };
  }

  return { error: '', quantity };
}

const RUPEE_SYMBOL = '₹';

// The API returns non-negative decimal strings. Never round a stored total through Number.
function centsOf(price) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(price));
  if (!match) return null;
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}

function decimalAmount(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

export function formatTicketPrice(price, { includeSymbol = true } = {}) {
  const cents = centsOf(price);
  const formatted = cents === null ? String(price) : decimalAmount(cents);
  return includeSymbol ? `${RUPEE_SYMBOL}${formatted}` : formatted;
}

export function formatEstimatedTotal(unitPrice, rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  const unitCents = centsOf(unitPrice);
  if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed)) || unitCents === null) {
    return `${RUPEE_SYMBOL}0.00`;
  }
  return `${RUPEE_SYMBOL}${decimalAmount(unitCents * BigInt(trimmed))}`;
}
