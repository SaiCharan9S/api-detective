import { useMemo, useState } from 'react';
import { AIReviewSection } from '../AIReviewSection';
import { ErrorBanner } from '../ErrorBanner';
import { HealthGauge } from '../HealthGauge';
import { InsightCard, StatTile } from '../InsightCard';
import { Skeleton } from '../Skeleton';
import { GaugeIcon, ServerIcon, CodeIcon } from '../icons';
import { tierForScore, tierStyle } from '../../utils/severity';
import type {
  AnalyzeResponse,
  EndpointStatus,
  SpecScanEndpoint,
  SpecScanResponse,
  SpecSummary as SpecSummaryType,
} from '../../types/analyze';
import { EndpointDetailPanel } from './EndpointDetailPanel';
import { EndpointTable } from './EndpointTable';
import { OpenApiForm } from './OpenApiForm';

interface SpecDashboardProps {
  data: SpecScanResponse | null;
  isLoading: boolean;
  error: string | null;
  onSubmit: (spec: string) => void;
  onReset: () => void;
}

type StatusFilter = 'all' | EndpointStatus;

export function SpecDashboard({ data, isLoading, error, onSubmit, onReset }: SpecDashboardProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<SpecScanEndpoint | null>(null);

  const allTags = useMemo(() => {
    if (!data) return [] as string[];
    const set = new Set<string>();
    for (const ep of data.endpoints) {
      for (const t of ep.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [data]);

  const selectedKey = useMemo(() => {
    if (!selected) return null;
    return `${selected.method.toUpperCase()} ${selected.path}`;
  }, [selected]);

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorBanner message={error} />}

      {!data && !isLoading && (
        <OpenApiForm onSubmit={onSubmit} isLoading={isLoading} onReset={onReset} hasResult={!!data} />
      )}

      {isLoading && <DashboardSkeleton />}

      {data && !isLoading && (
        <>
          <SpecHeader data={data} summary={data.summary} onReset={onReset} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
            <SummaryCard summary={data.summary} />
            <HealthAverageCard summary={data.summary} />
          </div>

          <FilterBar
            query={query}
            onQueryChange={setQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            tagFilter={tagFilter}
            onTagFilterChange={setTagFilter}
            tags={allTags}
          />

          <EndpointTable
            endpoints={data.endpoints}
            selectedKey={selectedKey}
            onSelect={setSelected}
            query={query}
            statusFilter={statusFilter}
            tagFilter={tagFilter}
          />

          <AIReviewSection
            result={
              {
                status_code: 0,
                response_time_ms: 0,
                headers: {},
                body: null,
                content_type: '',
                response_size: 0,
                error: null,
                health_score: Math.round(data.summary.average_health),
                ai_review: data.ai_review,
              } as AnalyzeResponse
            }
          />
        </>
      )}

      <EndpointDetailPanel
        endpoint={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function SpecHeader({
  data,
  summary,
  onReset,
}: {
  data: SpecScanResponse;
  summary: SpecSummaryType;
  onReset: () => void;
}) {
  return (
    <InsightCard
      title="Spec overview"
      icon={<CodeIcon size={18} />}
      tier="neutral"
      badge={
        <span className="inline-flex items-center rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-inset ring-sky-500/40">
          {data.version}
        </span>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-ink-50">{data.title || 'Untitled API'}</h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-ink-400">
            {data.api_version && (
              <span>
                API version: <code className="font-mono text-ink-200">{data.api_version}</code>
              </span>
            )}
            <span>
              {summary.total_endpoints} endpoint{summary.total_endpoints === 1 ? '' : 's'}
            </span>
            {summary.truncated && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-200 ring-1 ring-inset ring-amber-500/40">
                truncated
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center rounded-xl border border-ink-600 px-4 py-2 text-xs font-semibold text-ink-100 transition hover:border-ink-400"
        >
          New scan
        </button>
      </div>
    </InsightCard>
  );
}

function SummaryCard({ summary }: { summary: SpecSummaryType }) {
  return (
    <InsightCard
      title="Endpoint breakdown"
      icon={<ServerIcon size={18} />}
      tier="neutral"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label="Total"
          value={summary.total_endpoints}
          accent="text-ink-100"
        />
        <StatTile
          label="Healthy"
          value={summary.healthy}
          accent="text-emerald-200"
        />
        <StatTile
          label="Warnings"
          value={summary.warnings}
          accent="text-amber-200"
        />
        <StatTile
          label="Critical"
          value={summary.critical}
          accent="text-rose-200"
        />
      </div>
    </InsightCard>
  );
}

function HealthAverageCard({ summary }: { summary: SpecSummaryType }) {
  const score = Math.round(summary.average_health);
  const tier = tierForScore(score);
  const style = tierStyle(tier);
  return (
    <InsightCard
      title="Average health"
      icon={<GaugeIcon size={18} />}
      tier={tier}
      badge={
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${style.badge}`}
        >
          {tier === 'good' ? 'Healthy' : tier === 'warning' ? 'Needs attention' : 'Critical'}
        </span>
      }
    >
      <div className="flex items-center justify-center">
        <HealthGauge score={score} size={140} stroke={10} label={tier === 'good' ? 'Healthy' : tier === 'warning' ? 'Needs attention' : 'Critical'} />
      </div>
    </InsightCard>
  );
}

const STATUS_FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'healthy', label: 'Healthy' },
  { id: 'warning', label: 'Warning' },
  { id: 'critical', label: 'Critical' },
];

function FilterBar({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  tagFilter,
  onTagFilterChange,
  tags,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (s: StatusFilter) => void;
  tagFilter: string | null;
  onTagFilterChange: (t: string | null) => void;
  tags: string[];
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-ink-700/60 bg-ink-800/70 p-4 backdrop-blur sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex-1">
        <label htmlFor="endpoint-search" className="sr-only">
          Search endpoints
        </label>
        <input
          id="endpoint-search"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search by path, summary, operationId…"
          className="w-full rounded-xl border border-ink-700 bg-ink-900/80 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
        />
      </div>
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-ink-700/60 bg-ink-900/40 p-1">
        {STATUS_FILTERS.map((f) => {
          const selected = f.id === statusFilter;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onStatusFilterChange(f.id)}
              className={`inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selected
                  ? 'bg-sky-500/20 text-sky-100 ring-1 ring-inset ring-sky-500/40'
                  : 'text-ink-300 hover:bg-ink-700/40 hover:text-ink-100'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {tags.length > 0 && (
        <select
          aria-label="Filter by tag"
          value={tagFilter ?? ''}
          onChange={(event) => onTagFilterChange(event.target.value || null)}
          className="rounded-xl border border-ink-700 bg-ink-900/80 px-3 py-2 text-sm text-ink-100 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
        >
          <option value="">All tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <div className="card flex flex-col gap-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card flex flex-col gap-3">
          <Skeleton className="h-5 w-32" />
          <div className="grid grid-cols-4 gap-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
        <div className="card flex flex-col items-center gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-32 w-32 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
