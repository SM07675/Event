export default function PageHeaderCard({ title, badge, subtitle, action, children }) {
  return (
    <section className="page-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-3xl font-bold tracking-[-0.04em] text-slate-900 sm:text-4xl">{title}</h2>
            {badge}
          </div>
          {subtitle && <p className="mt-1.5 text-sm font-medium text-slate-700">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
