export default function CardSkeletonGrid({ count = 3 }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="eh-glass-card h-60 animate-pulse rounded-2xl border border-white/80 p-5 shadow-sm ring-1 ring-slate-200/70"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-slate-200/80" />
            <div className="h-5 w-16 rounded-md bg-slate-200/70" />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded-lg bg-slate-200/90" />
          <div className="mt-5 space-y-2.5">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-2/3 rounded bg-slate-100" />
            <div className="h-4 w-1/2 rounded bg-slate-100" />
          </div>
          <div className="mt-6 h-11 w-full rounded-xl bg-slate-200/80" />
        </div>
      ))}
    </div>
  );
}
