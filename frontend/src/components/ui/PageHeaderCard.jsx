export default function PageHeaderCard({ title, badge, subtitle, action, children }) {
  return (
    <section className="eh-glass-panel rounded-3xl border border-white/80 p-6 shadow-sm ring-1 ring-slate-200/75 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
            {badge}
          </div>
          {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
