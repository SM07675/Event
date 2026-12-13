export function formatUtcDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: String(isoString), timeLabel: '' };
  }
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const timeLabel = `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')} UTC`;
  return { dateLabel, timeLabel };
}

export function getTicketDateParts(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return {
      isValid: false,
      month: 'TBD',
      day: '--',
      year: '',
      weekday: '',
      dateLabel: String(isoString),
      timeLabel: '',
    };
  }

  const { dateLabel, timeLabel } = formatUtcDateTime(isoString);
  const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(date).toUpperCase();
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(date).toUpperCase();
  const day = String(date.getUTCDate()).padStart(2, '0');
  const year = String(date.getUTCFullYear());

  return {
    isValid: true,
    month,
    day,
    year,
    weekday,
    dateLabel,
    timeLabel,
  };
}

export function isPastDateTime(isoString) {
  const parsed = Date.parse(isoString);
  return !Number.isNaN(parsed) && parsed <= Date.now();
}
