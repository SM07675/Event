// The events API supplies categories but no poster URLs.
export default function EventPoster({ event, children }) {
  const subject = [event.name, event.category].join(' ');
  let artwork = 'arena';
  if (/comedy|stand.up|theatre/i.test(subject)) artwork = 'comedy';
  else if (/sky|festival|outdoor/i.test(subject)) artwork = 'sky';
  else if (/tech|workshop|summit|conference|keynote|code|ai/i.test(subject)) artwork = 'tech';
  else if (/solar|dj|dance|club|electronic|house|techno/i.test(subject)) artwork = 'solar';
  else if (/music/i.test(subject) && Number(event.id) % 2 === 0) artwork = 'solar';

  return (
    <div className="ticket-poster">
      <img src={`/${artwork}.jpg`} alt="" aria-hidden="true" />
      <div className="ticket-poster-overlay" aria-hidden="true" />
      {children}
    </div>
  );
}
