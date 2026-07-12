import { useMemo } from 'react';
import { InsightCard, StatTile } from '../InsightCard';
import { Markdown } from '../Markdown';
import { SecuritySection } from '../SecuritySection';
import { QualitySection } from '../QualitySection';
import { EndpointTestsSection } from './EndpointTestsSection';
import { AlertIcon, CheckIcon, XIcon } from '../icons';
import {
  tierForSeverity,
  tierForScore,
  tierStyle,
} from '../../utils/severity';
import type {
  AnalyzeResponse,
  EndpointStatus,
  HealthIssue,
  Severity,
  SpecScanEndpoint,
} from '../../types/analyze';

interface EndpointDetailPanelProps {
  endpoint: SpecScanEndpoint | null;
  onClose: () => void;
  /** Optional pre-computed SecurityInsight / QualityInsight from the backend. */
  security?: AnalyzeResponse['security'];
  quality?: AnalyzeResponse['quality'];
}

function severityIcon(severity: Severity) {
  switch (severity) {
    case 'High':
      return <XIcon size={14} />;
    case 'Medium':
      return <AlertIcon size={14} />;
    case 'Low':
      return <CheckIcon size={14} />;
  }
}

function statusBadgeClass(status: EndpointStatus): string {
  if (status === 'healthy') return 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40';
  if (status === 'warning') return 'bg-amber-500/15 text-amber-200 ring-amber-500/40';
  return 'bg-rose-500/15 text-rose-200 ring-rose-500/40';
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

function paramLocationClass(in_: string): string {
  switch (in_) {
    case 'path':
      return 'bg-amber-500/15 text-amber-200 ring-amber-500/40';
    case 'query':
      return 'bg-sky-500/15 text-sky-200 ring-sky-500/40';
    case 'header':
      return 'bg-violet-500/15 text-violet-200 ring-violet-500/40';
    case 'cookie':
      return 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40';
    default:
      return 'bg-ink-700/40 text-ink-200 ring-ink-600/40';
  }
}

export function EndpointDetailPanel({ endpoint, onClose, security, quality }: EndpointDetailPanelProps) {
  const issues = useMemo<HealthIssue[]>(() => endpoint?.issues ?? [], [endpoint]);

  // Build a minimal AnalyzeResponse shape so the existing SecuritySection /
  // QualitySection components work unchanged. We never send this over the
  // network — it's just a prop adapter.
  const synthesized = useMemo<AnalyzeResponse | null>(() => {
    if (!endpoint) return null;
    return {
      status_code: 0,
      response_time_ms: 0,
      headers: {},
      body: null,
      content_type: 'application/json',
      response_size: 0,
      error: null,
      performance: undefined,
      headers_insight: undefined,
      response_insight: undefined,
      endpoint: undefined,
      health_score: endpoint.health_score,
      issues: endpoint.issues,
      security,
      quality,
      ai_review: null,
    } satisfies AnalyzeResponse;
  }, [endpoint, security, quality]);

  if (!endpoint || !synthesized) {
    return null;
  }

  const healthTier = tierForScore(endpoint.health_score);
  const securityTier = tierForScore(endpoint.security_score);
  const qualityTier = tierForScore(endpoint.quality_score);
  const healthStyle = tierStyle(healthTier);

  return (
    <aside
      className="fixed inset-0 z-30 flex justify-end"
      role="dialog"
      aria-label="Endpoint details"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close endpoint details"
        className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm"
      />
      <div className="relative z-10 flex h-full w-full max-w-3xl flex-col overflow-y-auto border-l border-ink-700/60 bg-ink-900/95 shadow-2xl shadow-black/40">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-ink-700/60 bg-ink-900/95 px-6 py-4 backdrop-blur">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold uppercase ring-1 ring-inset ${methodBadgeClass(endpoint.method)}`}
              >
                {endpoint.method.toUpperCase()}
              </span>
              <code className="font-mono text-sm text-ink-100">{endpoint.path}</code>
            </div>
            {endpoint.summary && (
              <p className="text-sm text-ink-300">{endpoint.summary}</p>
            )}
            {endpoint.operation_id && (
              <p className="font-mono text-[11px] text-ink-500">
                operationId: {endpoint.operation_id}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-ink-700 bg-ink-800 text-ink-300 transition hover:border-ink-500 hover:text-ink-100"
            aria-label="Close"
          >
            <XIcon size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-6 px-6 py-6">
          {/* Top row: status + 3 score tiles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <InsightCard
              title="Status"
              icon={<CheckIcon size={18} />}
              tier={healthTier}
              badge={
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${statusBadgeClass(
                    endpoint.status,
                  )}`}
                >
                  {endpoint.status}
                </span>
              }
            >
              <div className="flex flex-col gap-1">
                <p className={`text-3xl font-bold tabular-nums ${healthStyle.text}`}>
                  {endpoint.health_score}
                  <span className="ml-1 text-xs font-normal text-ink-500">/ 100</span>
                </p>
                <p className="text-xs text-ink-400">
                  {issues.length === 0
                    ? 'No issues found.'
                    : `${issues.length} issue${issues.length === 1 ? '' : 's'}.`}
                </p>
              </div>
            </InsightCard>

            <InsightCard
              title="Security"
              icon={<CheckIcon size={18} />}
              tier={securityTier}
            >
              <StatTile
                label="Score"
                value={endpoint.security_score}
                accent={tierStyle(securityTier).text}
              />
            </InsightCard>

            <InsightCard
              title="Quality"
              icon={<CheckIcon size={18} />}
              tier={qualityTier}
            >
              <StatTile
                label="Score"
                value={endpoint.quality_score}
                accent={tierStyle(qualityTier).text}
              />
            </InsightCard>
          </div>

          {/* Tags + description */}
          {(endpoint.tags.length > 0 || endpoint.description) && (
            <InsightCard title="Overview" icon={<CheckIcon size={18} />} tier="neutral">
              <div className="flex flex-col gap-3">
                {endpoint.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {endpoint.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center rounded-full bg-ink-700/50 px-2 py-0.5 text-xs font-medium text-ink-200 ring-1 ring-inset ring-ink-600/40"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {endpoint.description ? (
                  <Markdown source={endpoint.description} className="text-sm text-ink-200" />
                ) : (
                  <p className="text-sm italic text-ink-500">No description provided.</p>
                )}
              </div>
            </InsightCard>
          )}

          {/* Parameters */}
          {endpoint.parameters.length > 0 && (
            <InsightCard
              title="Parameters"
              icon={<CheckIcon size={18} />}
              tier="neutral"
              badge={
                <span className="inline-flex items-center rounded-full bg-ink-700/40 px-3 py-1 text-xs font-semibold text-ink-200 ring-1 ring-inset ring-ink-600/40">
                  {endpoint.parameters.length}
                </span>
              }
            >
              <ul className="flex flex-col gap-2">
                {endpoint.parameters.map((p) => (
                  <li
                    key={`${p.name}-${p.in_}`}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700/60 bg-ink-900/40 px-3 py-2"
                  >
                    <code className="font-mono text-xs font-semibold text-ink-100">{p.name}</code>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${paramLocationClass(p.in_)}`}
                    >
                      {p.in_}
                    </span>
                    {p.schema_type && (
                      <span className="text-[10px] text-ink-400">
                        {p.schema_type}
                      </span>
                    )}
                    {p.required && (
                      <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ring-rose-500/40 text-rose-200">
                        required
                      </span>
                    )}
                    {p.description && (
                      <p className="basis-full text-xs text-ink-400">{p.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </InsightCard>
          )}

          {/* Responses */}
          {Object.keys(endpoint.responses).length > 0 && (
            <InsightCard
              title="Responses"
              icon={<CheckIcon size={18} />}
              tier="neutral"
              badge={
                <span className="inline-flex items-center rounded-full bg-ink-700/40 px-3 py-1 text-xs font-semibold text-ink-200 ring-1 ring-inset ring-ink-600/40">
                  {Object.keys(endpoint.responses).length}
                </span>
              }
            >
              <ul className="flex flex-col gap-2">
                {Object.entries(endpoint.responses).map(([status, description]) => (
                  <li
                    key={status}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-700/60 bg-ink-900/40 px-3 py-2"
                  >
                    <span className="inline-flex items-center rounded-full bg-ink-700/50 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-200 ring-1 ring-inset ring-ink-600/40">
                      {status}
                    </span>
                    <p className="text-xs text-ink-300">{description || 'No description.'}</p>
                  </li>
                ))}
              </ul>
            </InsightCard>
          )}

          {/* Issues (static + synthesized analyzer findings) */}
          {issues.length > 0 && (
            <InsightCard
              title="Issues"
              icon={<XIcon size={18} />}
              tier={
                issues.some((i) => i.severity === 'High')
                  ? 'problem'
                  : issues.some((i) => i.severity === 'Medium')
                    ? 'warning'
                    : 'good'
              }
              badge={
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                    issues.some((i) => i.severity === 'High')
                      ? 'problem'
                      : issues.some((i) => i.severity === 'Medium')
                        ? 'warning'
                        : 'good',
                  ).badge}`}
                >
                  {issues.length} {issues.length === 1 ? 'issue' : 'issues'}
                </span>
              }
            >
              <ul className="flex flex-col gap-2">
                {issues.map((issue, idx) => {
                  const tier = tierForSeverity(issue.severity);
                  const style = tierStyle(tier);
                  return (
                    <li
                      key={`${issue.title}-${idx}`}
                      className={`flex items-start gap-3 rounded-xl border ${style.soft} p-3`}
                      style={{ borderColor: 'rgba(148, 163, 184, 0.18)' }}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md ${style.soft} ${style.text} ring-1 ring-inset ring-ink-700/60`}
                      >
                        {severityIcon(issue.severity)}
                      </span>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-ink-50">{issue.title}</p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${style.badge}`}
                          >
                            {issue.severity}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-300">{issue.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </InsightCard>
          )}

          {/* Reused analyzer cards */}
          {security && <SecuritySection result={synthesized} />}
          {quality && <QualitySection result={synthesized} />}

          {/* Phase 8: Generated tests (always shown) */}
          <EndpointTestsSection endpoint={endpoint} />
        </div>
      </div>
    </aside>
  );
}
