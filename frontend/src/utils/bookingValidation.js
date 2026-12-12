export function validateTicketQuantity(rawValue, availableSeats) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) {
    return { error: 'Please enter a ticket quantity.', quantity: null };
  }

  if (!/^\d+$/.test(trimmed)) {
    return { error: 'Ticket quantity must be a whole number of at least 1.', quantity: null };
  }

  const quantity = Number.parseInt(trimmed, 10);
  if (quantity < 1) {
    return { error: 'Ticket quantity must be at least 1.', quantity: null };
  }

  if (quantity > availableSeats) {
    const unit = availableSeats === 1 ? 'seat' : 'seats';
    return { error: `Only ${availableSeats} ${unit} available for this event.`, quantity: null };
  }

  return { error: '', quantity };
}

export function formatTicketPrice(price, { includeSymbol = true } = {}) {
  const numeric = Number(price);
  if (Number.isNaN(numeric)) {
    return includeSymbol ? `$${price}` : String(price);
  }
  const formatted = numeric.toFixed(2);
  return includeSymbol ? `$${formatted}` : formatted;
}

export function formatEstimatedTotal(unitPrice, rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  const unitCents = Math.round(Number(unitPrice) * 100);
  if (!/^\d+$/.test(trimmed) || Number.isNaN(unitCents)) {
    return '$0.00';
  }
  const qty = Number.parseInt(trimmed, 10);
  const totalCents = unitCents * qty;
  return `$${(totalCents / 100).toFixed(2)}`;
}
