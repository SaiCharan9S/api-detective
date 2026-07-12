import { StatCard } from './StatCard';
import { HeadersTable } from './HeadersTable';
import { BodyView } from './BodyView';
import { formatBytes, formatMs, statusBadgeColor } from '../utils/format';
import type { AnalyzeResponse } from '../types/analyze';

interface ResultPanelProps {
  result: AnalyzeResponse;
}

export function ResultPanel({ result }: ResultPanelProps) {
  return (
    <section aria-label="Analysis result" className="flex flex-col gap-6">
      {result.error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <strong className="font-semibold">{result.error.type ?? 'error'}:</strong> {result.error.message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Status code"
          value={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-base font-semibold ring-1 ring-inset ${statusBadgeColor(
                result.status_code,
              )}`}
            >
              {result.status_code || '—'}
            </span>
          }
        />
        <StatCard label="Response time" value={formatMs(result.response_time_ms)} />
        <StatCard label="Content type" value={result.content_type || '—'} mono />
        <StatCard label="Response size" value={formatBytes(result.response_size)} />
      </div>

      <HeadersTable headers={result.headers} />
      <BodyView body={result.body} contentType={result.content_type} />
    </section>
  );
}
