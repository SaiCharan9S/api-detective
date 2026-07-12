import type { ReactNode } from 'react';
import { HealthTier, tierStyle } from '../utils/severity';

interface InsightCardProps {
  title: string;
  icon: ReactNode;
  /** Optional tier coloring applied to the icon halo + accent bar. */
  tier?: HealthTier;
  /** Optional pill on the right side of the header. */
  badge?: ReactNode;
  children: ReactNode;
}

/**
 * Reusable card used by every section of the redesigned result page.
 * Renders an icon, title, optional tier accent, and a right-aligned badge slot.
 */
export function InsightCard({ title, icon, tier = 'neutral', badge, children }: InsightCardProps) {
  const style = tierStyle(tier);
  return (
    <section
      aria-label={title}
      className="group relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border border-ink-700/60 bg-ink-800/70 p-6 shadow-xl shadow-black/20 backdrop-blur transition-all duration-300 hover:border-ink-600/80 hover:shadow-2xl"
    >
      <span
        aria-hidden
        className={`absolute inset-x-0 top-0 h-0.5 ${style.accent} opacity-70 transition-opacity duration-300 group-hover:opacity-100`}
      />
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${style.soft} ${style.text} ring-1 ring-inset ring-ink-700/60`}
          >
            {icon}
          </span>
          <div>
            <h2 className="text-base font-semibold text-ink-50">{title}</h2>
          </div>
        </div>
        {badge}
      </header>
      <div className="flex-1">{children}</div>
    </section>
  );
}

/** A small key/value pair used inside InsightCard. */
export function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: ReactNode;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-ink-700/60 bg-ink-900/40 p-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-ink-400">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${accent ?? 'text-ink-50'}`}>{value}</p>
    </div>
  );
}
