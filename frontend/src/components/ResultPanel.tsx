import { useMemo } from 'react';
import { ResultCard } from './ResultCard';
import { HeadersTable } from './HeadersTable';
import { BodyView } from './BodyView';
import { formatBytes, formatMs } from '../utils/format';
import { healthScoreClasses, healthScoreLabel, severityBadgeClasses } from '../utils/severity';
import type { AnalyzeResponse } from '../types/analyze';

interface ResultPanelProps {
  result: AnalyzeResponse;
}

export function ResultPanel({ result }: ResultPanelProps) {
  const {
    performance,
    headers_insight,
    response_insight,
    endpoint,
    health_score,
    issues,
  } = result;

  const safePerformanceScore = performance?.performance_score ?? null;
  const safeHealthScore = health_score ?? null;
  const safeIssues = useMemo(() => issues ?? [], [issues]);
  const missingHeaders = headers_insight?.missing_headers ?? [];

  return (
    <section aria-label="Analysis result" className="flex flex-col gap-6">
      {result.error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <strong className="font-semibold">{result.error.type ?? 'error'}:</strong> {result.error.message}
        </div>
      )}

      {/* Top row: Performance + Overall Health Score */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ResultCard
          title="Performance"
          subtitle="Speed and payload size, scored 0-100"
          badge={
            safePerformanceScore !== null ? (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${healthScoreClasses(
                  safePerformanceScore,
                )}`}
              >
                Score {safePerformanceScore}
              </span>
            ) : null
          }
        >
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="stat-label">Response time</dt>
              <dd className="stat-value">
                {performance ? formatMs(performance.response_time_ms) : '—'}
              </dd>
            </div>
            <div>
              <dt className="stat-label">Response size</dt>
              <dd className="stat-value">
                {performance ? formatBytes(performance.response_size) : '—'}
              </dd>
            </div>
          </dl>
        </ResultCard>

        <ResultCard
          title="Overall Health Score"
          subtitle="Combined performance, headers and status"
          badge={
            safeHealthScore !== null ? (
              <span
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-base font-semibold ring-1 ring-inset ${healthScoreClasses(
                  safeHealthScore,
                )}`}
              >
                <span aria-hidden className="text-xl leading-none">
                  {safeHealthScore}
                </span>
                <span className="text-xs uppercase tracking-wider">
                  {healthScoreLabel(safeHealthScore)}
                </span>
              </span>
            ) : null
          }
        >
          {safeHealthScore !== null ? (
            <div className="flex flex-col gap-3">
              <div className="h-3 w-full overflow-hidden rounded-full bg-ink-900/80">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    safeHealthScore >= 80
                      ? 'bg-emerald-400'
                      : safeHealthScore >= 50
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                  style={{ width: `${safeHealthScore}%` }}
                  aria-label={`Health score ${safeHealthScore} of 100`}
                />
              </div>
              <p className="text-xs text-ink-400">
                {safeIssues.length === 0
                  ? 'No issues detected by the inspector.'
                  : `${safeIssues.length} issue${safeIssues.length === 1 ? '' : 's'} detected.`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink-400">No health score available.</p>
          )}
        </ResultCard>
      </div>

      {/* Middle row: Headers + Response */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ResultCard
          title="Headers"
          subtitle={missingHeaders.length === 0 ? 'All recommended headers present' : 'Recommended headers that are missing'}
        >
          {missingHeaders.length === 0 ? (
            <p className="text-sm text-emerald-300">✓ No missing recommended headers.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {missingHeaders.map((name) => (
                <li key={name}>
                  <span className="inline-flex items-center rounded-full bg-rose-500/20 px-3 py-1 text-xs font-mono font-semibold text-rose-200 ring-1 ring-inset ring-rose-500/50">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ResultCard>

        <ResultCard
          title="Response"
          subtitle="Shape of the returned body"
        >
          <dl className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="stat-label">JSON</dt>
              <dd>
                {response_insight ? (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                      response_insight.is_json
                        ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-500/50'
                        : 'bg-rose-500/20 text-rose-200 ring-rose-500/50'
                    }`}
                  >
                    {response_insight.is_json ? 'Yes' : 'No'}
                  </span>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="stat-label">Empty</dt>
              <dd>
                {response_insight ? (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                      response_insight.is_empty
                        ? 'bg-amber-500/20 text-amber-200 ring-amber-500/50'
                        : 'bg-emerald-500/20 text-emerald-200 ring-emerald-500/50'
                    }`}
                  >
                    {response_insight.is_empty ? 'Yes' : 'No'}
                  </span>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="stat-label">Size</dt>
              <dd className="stat-value">
                {response_insight ? `${response_insight.response_size_kb} KB` : '—'}
              </dd>
            </div>
            {endpoint && (
              <div className="col-span-3 mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-400">
                <span>Status {endpoint.status_code || '—'}</span>
                <span aria-hidden>·</span>
                <span>
                  {endpoint.redirected ? 'Redirected' : 'No redirect'}
                </span>
              </div>
            )}
          </dl>
        </ResultCard>
      </div>

      {/* Issues card */}
      <ResultCard
        title="Issues"
        subtitle={
          safeIssues.length === 0
            ? 'Inspector found no issues'
            : `${safeIssues.length} finding${safeIssues.length === 1 ? '' : 's'}`
        }
      >
        {safeIssues.length === 0 ? (
          <p className="text-sm text-emerald-300">✓ Endpoint looks healthy.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {safeIssues.map((issue, index) => (
              <li
                key={`${issue.title}-${index}`}
                className="flex flex-col gap-2 rounded-xl border border-ink-700/60 bg-ink-900/40 p-4 sm:flex-row sm:items-start sm:gap-4"
              >
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${severityBadgeClasses(issue.severity)}`}
                >
                  {issue.severity}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink-50">{issue.title}</p>
                  <p className="mt-1 text-sm text-ink-300">{issue.description}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ResultCard>

      {/* Backwards-compatible raw views (Phase 1) */}
      <HeadersTable headers={result.headers} />
      <BodyView body={result.body} contentType={result.content_type} />
    </section>
  );
}
