import { useMemo } from 'react';
import type { EndpointStatus, SpecScanEndpoint } from '../../types/analyze';
import { tierForScore, tierStyle } from '../../utils/severity';
import { healthScoreLabel } from '../../utils/severity';
import { statusBadgeColor } from '../../utils/format';

interface EndpointTableProps {
  endpoints: SpecScanEndpoint[];
  selectedKey: string | null;
  onSelect: (endpoint: SpecScanEndpoint) => void;
  query: string;
  statusFilter: 'all' | EndpointStatus;
  tagFilter: string | null;
}

const METHOD_COLOR: Record<string, string> = {
  get: 'bg-sky-500/15 text-sky-200 ring-sky-500/40',
  post: 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40',
  put: 'bg-amber-500/15 text-amber-200 ring-amber-500/40',
  patch: 'bg-violet-500/15 text-violet-200 ring-violet-500/40',
  delete: 'bg-rose-500/15 text-rose-200 ring-rose-500/40',
  options: 'bg-ink-700/40 text-ink-200 ring-ink-600/40',
  head: 'bg-ink-700/40 text-ink-200 ring-ink-600/40',
};

function methodBadgeClass(method: string): string {
  return METHOD_COLOR[method.toLowerCase()] ?? 'bg-ink-700/40 text-ink-200 ring-ink-600/40';
}

function statusBadgeClass(status: EndpointStatus): string {
  if (status === 'healthy') return 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40';
  if (status === 'warning') return 'bg-amber-500/15 text-amber-200 ring-amber-500/40';
  return 'bg-rose-500/15 text-rose-200 ring-rose-500/40';
}

function MiniBar({ score }: { score: number }) {
  const tier = tierForScore(score);
  const style = tierStyle(tier);
  const pct = Math.max(0, Math.min(100, score));
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-1.5 w-16 overflow-hidden rounded-full bg-ink-700/60">
        <div
          className={`absolute inset-y-0 left-0 ${style.accent} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className={`min-w-[2ch] text-right text-xs font-semibold tabular-nums ${style.text}`}>
        {score}
      </span>
    </div>
  );
}

function rowKey(ep: SpecScanEndpoint): string {
  return `${ep.method.toUpperCase()} ${ep.path}`;
}

export function EndpointTable({
  endpoints,
  selectedKey,
  onSelect,
  query,
  statusFilter,
  tagFilter,
}: EndpointTableProps) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return endpoints.filter((ep) => {
      if (statusFilter !== 'all' && ep.status !== statusFilter) return false;
      if (tagFilter && !ep.tags.includes(tagFilter)) return false;
      if (!q) return true;
      const haystack = `${ep.method} ${ep.path} ${ep.summary ?? ''} ${ep.description ?? ''} ${ep.operation_id ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [endpoints, query, statusFilter, tagFilter]);

  return (
    <div className="overflow-hidden rounded-2xl border border-ink-700/60 bg-ink-800/70 shadow-xl shadow-black/20 backdrop-blur">
      <div className="max-h-[520px] overflow-auto">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="sticky top-0 z-10 bg-ink-800/95 backdrop-blur">
            <tr className="text-[10px] uppercase tracking-wider text-ink-400">
              <th className="w-20 px-4 py-3 font-semibold">Method</th>
              <th className="px-4 py-3 font-semibold">Path</th>
              <th className="w-28 px-4 py-3 font-semibold">Status</th>
              <th className="w-32 px-4 py-3 font-semibold">Health</th>
              <th className="w-32 px-4 py-3 font-semibold">Security</th>
              <th className="w-32 px-4 py-3 font-semibold">Quality</th>
              <th className="w-32 px-4 py-3 font-semibold">Tags</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-sm text-ink-400">
                  No endpoints match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((ep) => {
                const key = rowKey(ep);
                const isSelected = key === selectedKey;
                return (
                  <tr
                    key={key}
                    onClick={() => onSelect(ep)}
                    className={`cursor-pointer border-t border-ink-700/40 align-top transition-colors ${
                      isSelected ? 'bg-sky-500/10' : 'hover:bg-ink-700/30'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ring-1 ring-inset ${methodBadgeClass(ep.method)}`}
                      >
                        {ep.method.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="truncate font-mono text-xs text-ink-100" title={ep.path}>
                        {ep.path}
                      </p>
                      {ep.summary && (
                        <p className="mt-0.5 truncate text-[11px] text-ink-400" title={ep.summary}>
                          {ep.summary}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${statusBadgeClass(ep.status)}`}
                        title={healthScoreLabel(ep.health_score)}
                      >
                        {ep.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <MiniBar score={ep.health_score} />
                    </td>
                    <td className="px-4 py-3">
                      <MiniBar score={ep.security_score} />
                    </td>
                    <td className="px-4 py-3">
                      <MiniBar score={ep.quality_score} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {ep.tags.length === 0 ? (
                          <span className="text-[10px] text-ink-500">—</span>
                        ) : (
                          ep.tags.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center rounded-full bg-ink-700/50 px-2 py-0.5 text-[10px] font-medium text-ink-200 ring-1 ring-inset ring-ink-600/40"
                            >
                              {t}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-ink-700/60 bg-ink-900/40 px-4 py-2 text-xs text-ink-400">
        <span>
          Showing {filtered.length} of {endpoints.length} endpoint{endpoints.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}

// Re-export for convenience.
export { rowKey as endpointRowKey, statusBadgeColor as endpointStatusColor };
