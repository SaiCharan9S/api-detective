import type { ReactNode } from 'react';

interface ResultCardProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  children: ReactNode;
}

/** Section card used by the Phase 2 result dashboard. */
export function ResultCard({ title, subtitle, badge, children }: ResultCardProps) {
  return (
    <section className="card flex flex-col gap-4" aria-label={title}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-50">{title}</h2>
          {subtitle && <p className="text-xs text-ink-400">{subtitle}</p>}
        </div>
        {badge}
      </header>
      {children}
    </section>
  );
}
