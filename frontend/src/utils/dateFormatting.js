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

export function isPastDateTime(isoString) {
  const parsed = Date.parse(isoString);
  return !Number.isNaN(parsed) && parsed <= Date.now();
}
