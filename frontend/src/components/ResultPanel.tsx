import { useMemo } from 'react';
import { InsightCard, StatTile } from './InsightCard';
import { HealthGauge } from './HealthGauge';
import { HeadersTable } from './HeadersTable';
import { BodyView } from './BodyView';
import { SecuritySection } from './SecuritySection';
import { QualitySection } from './QualitySection';
import { AIReviewSection } from './AIReviewSection';
import { Tabs } from './Tabs';
import { formatBytes, formatMs, statusBadgeColor } from '../utils/format';
import {
  healthScoreLabel,
  severityBadgeClasses,
  tierForScore,
  tierForSeverity,
  tierStyle,
} from '../utils/severity';
import {
  AlertIcon,
  BoltIcon,
  BrainIcon,
  CheckIcon,
  CodeIcon,
  FlagIcon,
  GaugeIcon,
  LinkIcon,
  ServerIcon,
  ShieldIcon,
  SparkleIcon,
  XIcon,
} from './icons';
import type { AnalyzeResponse, HealthIssue, Severity } from '../types/analyze';

interface ResultPanelProps {
  result: AnalyzeResponse;
}

function severityIcon(severity: Severity) {
  switch (severity) {
    case 'High':
      return <XIcon size={16} />;
    case 'Medium':
      return <AlertIcon size={16} />;
    case 'Low':
      return <CheckIcon size={16} />;
  }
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
  const safeIssues = useMemo<HealthIssue[]>(() => issues ?? [], [issues]);
  const missingHeaders = headers_insight?.missing_headers ?? [];

  const issueCounts = useMemo(() => {
    const counts: Record<Severity, number> = { High: 0, Medium: 0, Low: 0 };
    for (const issue of safeIssues) counts[issue.severity] += 1;
    return counts;
  }, [safeIssues]);

  const performanceTier = tierForScore(safePerformanceScore);
  const healthTier = tierForScore(safeHealthScore);
  const issuesTier: 'good' | 'warning' | 'problem' =
    issueCounts.High > 0 ? 'problem' : issueCounts.Medium > 0 ? 'warning' : 'good';

  return (
    <section aria-label="Analysis result" className="flex flex-col gap-6">
      {result.error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <strong className="font-semibold">{result.error.type ?? 'error'}:</strong> {result.error.message}
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'overview', label: 'Overview', icon: <GaugeIcon size={16} /> },
          { id: 'security', label: 'Security', icon: <ShieldIcon size={16} /> },
          { id: 'quality', label: 'API Quality', icon: <SparkleIcon size={16} /> },
          {
            id: 'ai',
            label: 'AI Review',
            icon: <BrainIcon size={16} />,
            badge:
              result.ai_review === undefined
                ? null
                : result.ai_review === null
                  ? (
                      <span className="ml-1 inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200 ring-1 ring-inset ring-amber-500/40">
                        unavailable
                      </span>
                    )
                  : (
                      <span className="ml-1 inline-flex items-center rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200 ring-1 ring-inset ring-violet-500/40">
                        new
                      </span>
                    ),
          },
        ]}
      >
        {(activeId) => {
          if (activeId === 'security') {
            return (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 px-1">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-200 ring-1 ring-inset ring-sky-500/30"
                    aria-hidden
                  >
                    <ShieldIcon size={18} />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-ink-50">Security</h2>
                    <p className="text-xs text-ink-400">HTTPS, headers, CORS, technology leaks and sensitive data.</p>
                  </div>
                </div>
                <SecuritySection result={result} />
              </div>
            );
          }
          if (activeId === 'quality') {
            return (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 px-1">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-200 ring-1 ring-inset ring-violet-500/30"
                    aria-hidden
                  >
                    <SparkleIcon size={18} />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-ink-50">API Quality</h2>
                    <p className="text-xs text-ink-400">Pagination, naming, validation, duplicates, status and error structure.</p>
                  </div>
                </div>
                <QualitySection result={result} />
              </div>
            );
          }
          if (activeId === 'ai') {
            return (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 px-1">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-200 ring-1 ring-inset ring-violet-500/30"
                    aria-hidden
                  >
                    <BrainIcon size={18} />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-ink-50">AI Review</h2>
                    <p className="text-xs text-ink-400">
                      Generated locally by Ollama from the analyzer findings.
                    </p>
                  </div>
                </div>
                <AIReviewSection result={result} />
              </div>
            );
          }
          return (
            <div className="flex flex-col gap-6">
      {/* Top row: Health Score gauge (full width on mobile, centered in its grid cell) */}
      <div className="grid grid-cols-1 gap-4">
        <InsightCard
          title="Health Score"
          icon={<GaugeIcon size={18} />}
          tier={healthTier}
          badge={
            safeHealthScore !== null ? (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                  healthTier,
                ).badge}`}
              >
                {healthScoreLabel(safeHealthScore)}
              </span>
            ) : null
          }
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
            <HealthGauge
              score={safeHealthScore}
              label={safeHealthScore !== null ? healthScoreLabel(safeHealthScore) : undefined}
            />
            <div className="flex-1 text-sm text-ink-300">
              <p className="text-base font-medium text-ink-100">
                {safeHealthScore === null
                  ? 'No health score available.'
                  : safeHealthScore >= 80
                    ? 'This endpoint is in great shape.'
                    : safeHealthScore >= 50
                      ? 'This endpoint could use a few improvements.'
                      : 'This endpoint has serious problems to address.'}
              </p>
              <p className="mt-2 text-ink-400">
                {safeIssues.length === 0
                  ? 'No issues detected by the inspector.'
                  : `${safeIssues.length} issue${safeIssues.length === 1 ? '' : 's'} detected: ${issueCounts.High} high, ${issueCounts.Medium} medium, ${issueCounts.Low} low.`}
              </p>
            </div>
          </div>
        </InsightCard>
      </div>

      {/* Middle row: Performance + Endpoint */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Performance"
          icon={<BoltIcon size={18} />}
          tier={performanceTier}
          badge={
            safePerformanceScore !== null ? (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                  performanceTier,
                ).badge}`}
              >
                Score {safePerformanceScore}
              </span>
            ) : null
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Response time"
              value={performance ? formatMs(performance.response_time_ms) : '—'}
              accent={tierStyle(performanceTier).text}
            />
            <StatTile
              label="Response size"
              value={performance ? formatBytes(performance.response_size) : '—'}
              accent={tierStyle(performanceTier).text}
            />
          </div>
        </InsightCard>

        <InsightCard
          title="Endpoint"
          icon={<ServerIcon size={18} />}
          tier={tierForScore(endpoint && endpoint.status_code >= 200 && endpoint.status_code < 400 ? 100 : endpoint ? 40 : null)}
          badge={
            endpoint ? (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusBadgeColor(
                  endpoint.status_code,
                )}`}
              >
                {endpoint.status_code || '—'}
              </span>
            ) : null
          }
        >
          {endpoint ? (
            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label="Status"
                value={endpoint.status_code || '—'}
                accent={tierStyle(
                  endpoint.status_code >= 200 && endpoint.status_code < 400 ? 'good' : 'problem',
                ).text}
              />
              <StatTile
                label="Redirected"
                value={endpoint.redirected ? 'Yes' : 'No'}
                accent={tierStyle(endpoint.redirected ? 'warning' : 'good').text}
              />
            </div>
          ) : (
            <p className="text-sm text-ink-400">No endpoint data available.</p>
          )}
        </InsightCard>
      </div>

      {/* Response row: Response + Headers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Response"
          icon={<CodeIcon size={18} />}
          tier={
            !response_insight
              ? 'neutral'
              : response_insight.is_empty
                ? 'warning'
                : response_insight.is_json
                  ? 'good'
                  : 'warning'
          }
        >
          {response_insight ? (
            <div className="grid grid-cols-3 gap-3">
              <StatTile
                label="JSON"
                value={response_insight.is_json ? 'Yes' : 'No'}
                accent={tierStyle(response_insight.is_json ? 'good' : 'problem').text}
              />
              <StatTile
                label="Empty"
                value={response_insight.is_empty ? 'Yes' : 'No'}
                accent={tierStyle(response_insight.is_empty ? 'warning' : 'good').text}
              />
              <StatTile
                label="Size"
                value={`${response_insight.response_size_kb} KB`}
                accent="text-ink-100"
              />
            </div>
          ) : (
            <p className="text-sm text-ink-400">No response data.</p>
          )}
        </InsightCard>

        <InsightCard
          title="Headers"
          icon={<LinkIcon size={18} />}
          tier={missingHeaders.length === 0 ? 'good' : 'warning'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                missingHeaders.length === 0 ? 'good' : 'warning',
              ).badge}`}
            >
              {missingHeaders.length} missing
            </span>
          }
        >
          {missingHeaders.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-200">
              <CheckIcon size={16} />
              <span>All recommended headers present.</span>
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {missingHeaders.map((name) => (
                <li key={name}>
                  <span className="inline-flex items-center rounded-full bg-rose-500/15 px-3 py-1 text-xs font-mono font-semibold text-rose-200 ring-1 ring-inset ring-rose-500/40">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </InsightCard>
      </div>

      {/* Issues card */}
      <InsightCard
        title="Issues"
        icon={<FlagIcon size={18} />}
        tier={issuesTier}
        badge={
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
              issuesTier,
            ).badge}`}
          >
            {safeIssues.length} {safeIssues.length === 1 ? 'issue' : 'issues'}
          </span>
        }
      >
        {safeIssues.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-200">
            <CheckIcon size={16} />
            <span>Endpoint looks healthy — no issues found.</span>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {safeIssues.map((issue, index) => {
              const tier = tierForSeverity(issue.severity);
              const style = tierStyle(tier);
              return (
                <li
                  key={`${issue.title}-${index}`}
                  className={`flex flex-col gap-3 rounded-xl border ${style.soft} p-4 sm:flex-row sm:items-start sm:gap-4`}
                  style={{ borderColor: 'rgba(148, 163, 184, 0.18)' }}
                >
                  <span
                    className={`inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${style.soft} ${style.text} ring-1 ring-inset ring-ink-700/60`}
                    aria-hidden
                  >
                    {severityIcon(issue.severity)}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink-50">{issue.title}</p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${severityBadgeClasses(
                          issue.severity,
                        )}`}
                      >
                        {severityIcon(issue.severity)}
                        {issue.severity}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-ink-300">{issue.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </InsightCard>

      {/* Backwards-compatible raw views (Phase 1) */}
      <HeadersTable headers={result.headers} />
      <BodyView body={result.body} contentType={result.content_type} />
            </div>
          );
        }}
      </Tabs>
    </section>
  );
}
