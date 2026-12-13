export default function CardSkeletonGrid({ count = 3 }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="ticket-card h-80 animate-pulse p-5"
        >
          <div className="h-28 rounded-2xl bg-sky-900/10" />
          <div className="mt-4 flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-sky-900/15" />
            <div className="h-5 w-16 rounded-md bg-sky-900/10" />
          </div>
          <div className="mt-3 h-6 w-3/4 rounded-lg bg-sky-900/15" />
          <div className="mt-4 space-y-2">
            <div className="h-3.5 w-full rounded bg-sky-900/10" />
            <div className="h-3.5 w-2/3 rounded bg-sky-900/10" />
          </div>
          <div className="mt-5 h-11 w-full rounded-full bg-sky-900/15" />
        </div>
      ))}
    </div>
  );
}
