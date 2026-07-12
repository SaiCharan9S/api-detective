export type AppMode = 'endpoint' | 'spec';

interface HeaderProps {
  mode?: AppMode;
  onModeChange?: (mode: AppMode) => void;
}

const MODES: Array<{ id: AppMode; label: string }> = [
  { id: 'endpoint', label: 'Endpoint Inspector' },
  { id: 'spec', label: 'OpenAPI Scanner' },
];

export function Header({ mode, onModeChange }: HeaderProps) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs uppercase tracking-[0.3em] text-sky-400">API Detective</p>
        <h1 className="text-4xl font-bold tracking-tight text-ink-50 sm:text-5xl">
          Inspect any API endpoint in real time.
        </h1>
        <p className="max-w-2xl text-sm text-ink-400 sm:text-base">
          Probe a single URL, or paste an OpenAPI spec to score every endpoint at a glance.
        </p>
      </div>
      {mode && onModeChange && (
        <div
          role="tablist"
          aria-label="Analyzer mode"
          className="flex w-full max-w-md gap-1 rounded-xl border border-ink-700/60 bg-ink-800/60 p-1 backdrop-blur"
        >
          {MODES.map((m) => {
            const selected = m.id === mode;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onModeChange(m.id)}
                className={`inline-flex flex-1 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition ${
                  selected
                    ? 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-500/40'
                    : 'text-ink-300 hover:bg-ink-700/40 hover:text-ink-100'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
