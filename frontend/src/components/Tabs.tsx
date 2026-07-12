import { useState, type ReactNode } from 'react';

interface Tab {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
}

interface TabsProps {
  tabs: Tab[];
  initialId?: string;
  children: (activeId: string) => ReactNode;
  className?: string;
}

/** A small, controlled tab bar. The active tab is rendered by ``children``. */
export function Tabs({ tabs, initialId, children, className }: TabsProps) {
  const fallback = tabs[0]?.id ?? '';
  const [active, setActive] = useState<string>(initialId ?? fallback);

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label="Result sections"
        className="flex flex-wrap gap-1 rounded-xl border border-ink-700/60 bg-ink-800/60 p-1 backdrop-blur"
      >
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`tab-panel-${tab.id}`}
              id={`tab-${tab.id}`}
              onClick={() => setActive(tab.id)}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition sm:flex-none ${
                selected
                  ? 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-500/40'
                  : 'text-ink-300 hover:bg-ink-700/40 hover:text-ink-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`tab-panel-${active}`}
        aria-labelledby={`tab-${active}`}
        className="mt-4"
      >
        {children(active)}
      </div>
    </div>
  );
}
