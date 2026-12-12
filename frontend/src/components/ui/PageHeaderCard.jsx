export default function PageHeaderCard({ title, badge, subtitle, action, children }) {
  return (
    <section className="page-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-.045em] text-slate-900">{title}</h2>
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
