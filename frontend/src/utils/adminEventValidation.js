const PRICE_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const WHOLE_NUMBER_PATTERN = /^\d+$/;

export function toDateTimeLocalInput(isoString) {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function toUtcIsoDateTime(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) {
    return null;
  }

  let candidate = trimmed;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    candidate = `${trimmed}:00Z`;
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    candidate = `${trimmed}Z`;
  }

  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

export function validateEventForm(values) {
  const fieldErrors = {};

  const eventCode = String(values.event_code ?? '').trim();
  const name = String(values.name ?? '').trim();
  const venue = String(values.venue ?? '').trim();
  const category = String(values.category ?? '').trim();
  const rawDateTime = String(values.date_time ?? '').trim();
  const rawPrice = String(values.ticket_price ?? '').trim();
  const rawSeats = String(values.available_seats ?? '').trim();

  if (!eventCode) {
    fieldErrors.event_code = 'Event code is required.';
  }
  if (!name) {
    fieldErrors.name = 'Event name is required.';
  }
  if (!venue) {
    fieldErrors.venue = 'Venue is required.';
  }
  if (!category) {
    fieldErrors.category = 'Category is required.';
  }

  const normalizedDateTime = toUtcIsoDateTime(rawDateTime);
  if (!rawDateTime) {
    fieldErrors.date_time = 'Date and time is required.';
  } else if (!normalizedDateTime) {
    fieldErrors.date_time = 'Provide a valid date and time.';
  }

  let normalizedPrice = null;
  if (!rawPrice) {
    fieldErrors.ticket_price = 'Ticket price is required.';
  } else if (!PRICE_PATTERN.test(rawPrice) || Number(rawPrice) < 0 || Number(rawPrice) >= 1e10) {
    fieldErrors.ticket_price = 'Ticket price must be a non-negative amount with up to 2 decimal places.';
  } else {
    normalizedPrice = Number(rawPrice).toFixed(2);
  }

  let normalizedSeats = null;
  if (!rawSeats) {
    fieldErrors.available_seats = 'Available seats is required.';
  } else if (!WHOLE_NUMBER_PATTERN.test(rawSeats) || !Number.isSafeInteger(Number.parseInt(rawSeats, 10))) {
    fieldErrors.available_seats = 'Available seats must be a whole number of 0 or more.';
  } else {
    normalizedSeats = Number.parseInt(rawSeats, 10);
  }

  const messages = Object.values(fieldErrors);
  if (messages.length > 0) {
    return {
      fieldErrors,
      formError: messages.join(' '),
      payload: null,
    };
  }

  return {
    fieldErrors: {},
    formError: '',
    payload: {
      event_code: eventCode,
      name,
      venue,
      category,
      date_time: normalizedDateTime,
      ticket_price: normalizedPrice,
      available_seats: normalizedSeats,
    },
  };
}

export function validateAddSeatsQuantity(rawValue) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) {
    return { error: 'Enter the number of seats to add.', seats: null };
  }
  if (!WHOLE_NUMBER_PATTERN.test(trimmed)) {
    return { error: 'Seat quantity must be a positive whole number of at least 1.', seats: null };
  }
  const seats = Number.parseInt(trimmed, 10);
  if (seats < 1 || !Number.isSafeInteger(seats)) {
    return { error: 'Seat quantity must be at least 1.', seats: null };
  }
  return { error: '', seats };
}
