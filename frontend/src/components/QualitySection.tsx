import { useMemo } from 'react';
import { InsightCard, StatTile } from './InsightCard';
import { HealthGauge } from './HealthGauge';
import {
  tierForScore,
  tierForSeverity,
  tierStyle,
  type HealthTier,
} from '../utils/severity';
import { AlertIcon, CheckIcon, CheckSquareIcon, CopyIcon, HashIcon, LayersIcon, SparkleIcon, XIcon } from './icons';
import type {
  AnalyzeResponse,
  DuplicateFieldInsight,
  ErrorStructureInsight,
  HealthIssue,
  NamingInsight,
  PaginationInsight,
  QualityInsight,
  Severity,
  ValidationInsight,
} from '../types/analyze';

interface QualitySectionProps {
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

function statusCategoryTier(category: string): HealthTier {
  switch (category) {
    case 'success':
      return 'good';
    case 'redirect':
    case 'info':
      return 'good';
    case 'client_error':
      return 'warning';
    case 'server_error':
    case 'unreachable':
      return 'problem';
    default:
      return 'neutral';
  }
}

function paginationTier(p: PaginationInsight): HealthTier {
  if (p.has_pagination) return 'good';
  if (p.detected_fields.length > 0) return 'warning';
  return 'neutral';
}

function namingTier(n: NamingInsight): HealthTier {
  if (n.total_fields === 0) return 'neutral';
  if (!n.consistent) return 'problem';
  return 'good';
}

function validationTier(v: ValidationInsight): HealthTier {
  if (v.has_validation) return 'good';
  return 'warning';
}

function duplicatesTier(d: DuplicateFieldInsight): HealthTier {
  if (d.duplicate_keys.length > 0) return 'problem';
  if (d.empty_arrays + d.empty_objects > 2 || d.null_fields > 3) return 'warning';
  if (d.empty_arrays + d.empty_objects > 0) return 'warning';
  return 'good';
}

function errorStructureTier(e: ErrorStructureInsight): HealthTier {
  if (!e.is_error) return 'neutral';
  return e.consistent ? 'good' : 'warning';
}

export function QualitySection({ result }: QualitySectionProps) {
  const quality: QualityInsight | null = result.quality ?? null;

  const issues = useMemo<HealthIssue[]>(() => quality?.issues ?? [], [quality]);

  if (!quality) {
    return (
      <InsightCard title="API Quality" icon={<SparkleIcon size={18} />} tier="neutral">
        <p className="text-sm text-ink-400">Quality analysis is not available for this response.</p>
      </InsightCard>
    );
  }

  const score = quality.score;
  const tier = tierForScore(score);
  const style = tierStyle(tier);

  const totalEmptyOrNull =
    quality.duplicates.empty_arrays +
    quality.duplicates.empty_objects +
    quality.duplicates.null_fields;
  const totalDuplicates = quality.duplicates.duplicate_keys.length;

  return (
    <div className="flex flex-col gap-4">
      {/* Top row: Quality Score + Status Code Analysis */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Quality Score"
          icon={<SparkleIcon size={18} />}
          tier={tier}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${style.badge}`}
            >
              {tier === 'good' ? 'Clean' : tier === 'warning' ? 'Caution' : 'Problematic'}
            </span>
          }
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
            <HealthGauge
              score={score}
              label={tier === 'good' ? 'Clean' : tier === 'warning' ? 'Caution' : 'Problematic'}
            />
            <div className="flex-1 text-sm text-ink-300">
              <p className="text-base font-medium text-ink-100">
                {tier === 'good'
                  ? 'The response follows good API design practices.'
                  : tier === 'warning'
                    ? 'Some API design improvements are recommended.'
                    : 'Several design issues need to be addressed.'}
              </p>
              <p className="mt-2 text-ink-400">
                {issues.length === 0
                  ? 'No design issues reported.'
                  : `${issues.length} quality issue${issues.length === 1 ? '' : 's'} reported.`}
              </p>
            </div>
          </div>
        </InsightCard>

        <InsightCard
          title="Status Code Analysis"
          icon={<HashIcon size={18} />}
          tier={quality.status_code ? statusCategoryTier(quality.status_code.category) : 'neutral'}
          badge={
            quality.status_code ? (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                  statusCategoryTier(quality.status_code.category),
                ).badge}`}
              >
                {quality.status_code.status_code || '—'}
              </span>
            ) : null
          }
        >
          {quality.status_code ? (
            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label="Category"
                value={quality.status_code.category.replace('_', ' ')}
                accent={tierStyle(statusCategoryTier(quality.status_code.category)).text}
              />
              <StatTile
                label="Appropriate"
                value={quality.status_code.appropriate ? 'Yes' : 'No'}
                accent={tierStyle(quality.status_code.appropriate ? 'good' : 'problem').text}
              />
              {quality.status_code.note && (
                <p className="col-span-2 text-xs text-ink-400">{quality.status_code.note}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-400">No status code available.</p>
          )}
        </InsightCard>
      </div>

      {/* Middle row: Pagination + Naming */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Pagination"
          icon={<LayersIcon size={18} />}
          tier={paginationTier(quality.pagination)}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                paginationTier(quality.pagination),
              ).badge}`}
            >
              {quality.pagination.has_pagination ? 'Detected' : 'Missing'}
            </span>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <StatTile
                label="Style"
                value={quality.pagination.style ?? '—'}
                accent={tierStyle(paginationTier(quality.pagination)).text}
              />
              <StatTile
                label="Fields"
                value={quality.pagination.detected_fields.length.toString()}
                accent={tierStyle(paginationTier(quality.pagination)).text}
              />
            </div>
            {quality.pagination.detected_fields.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {quality.pagination.detected_fields.map((name) => (
                  <li key={name}>
                    <span className="inline-flex items-center rounded-full bg-sky-500/15 px-3 py-1 text-xs font-mono font-semibold text-sky-200 ring-1 ring-inset ring-sky-500/40">
                      {name}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-400">No pagination field names detected.</p>
            )}
          </div>
        </InsightCard>

        <InsightCard
          title="Naming"
          icon={<HashIcon size={18} />}
          tier={namingTier(quality.naming)}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                namingTier(quality.naming),
              ).badge}`}
            >
              {quality.naming.style ?? 'n/a'}
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Style"
              value={quality.naming.style ?? '—'}
              accent={tierStyle(namingTier(quality.naming)).text}
            />
            <StatTile
              label="Consistent"
              value={quality.naming.consistent ? 'Yes' : 'No'}
              accent={tierStyle(quality.naming.consistent ? 'good' : 'problem').text}
            />
            <StatTile
              label="Top-level fields"
              value={quality.naming.total_fields.toString()}
              accent="text-ink-100"
            />
          </div>
        </InsightCard>
      </div>

      {/* Lower row: Validation + Duplicate Response */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Validation"
          icon={<CheckSquareIcon size={18} />}
          tier={validationTier(quality.validation)}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                validationTier(quality.validation),
              ).badge}`}
            >
              {quality.validation.has_validation ? 'Found' : 'Missing'}
            </span>
          }
        >
          {quality.validation.has_validation ? (
            <ul className="flex flex-wrap gap-2">
              {quality.validation.detected_fields.map((name) => (
                <li key={name}>
                  <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-mono font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-500/40">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-amber-200">
              No validation envelope fields detected (e.g. errors, field_errors).
            </p>
          )}
        </InsightCard>

        <InsightCard
          title="Duplicate Response"
          icon={<CopyIcon size={18} />}
          tier={duplicatesTier(quality.duplicates)}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                duplicatesTier(quality.duplicates),
              ).badge}`}
            >
              {totalDuplicates} dup · {totalEmptyOrNull} empty/null
            </span>
          }
        >
          <div className="grid grid-cols-3 gap-3">
            <StatTile
              label="Empty objects"
              value={quality.duplicates.empty_objects.toString()}
              accent={quality.duplicates.empty_objects > 0 ? 'text-amber-200' : 'text-ink-100'}
            />
            <StatTile
              label="Empty arrays"
              value={quality.duplicates.empty_arrays.toString()}
              accent={quality.duplicates.empty_arrays > 0 ? 'text-amber-200' : 'text-ink-100'}
            />
            <StatTile
              label="Null fields"
              value={quality.duplicates.null_fields.toString()}
              accent={quality.duplicates.null_fields > 0 ? 'text-amber-200' : 'text-ink-100'}
            />
          </div>
          {quality.duplicates.duplicate_keys.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {quality.duplicates.duplicate_keys.map((name) => (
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

      {/* Error Structure */}
      <InsightCard
        title="Error Structure"
        icon={<AlertIcon size={18} />}
        tier={errorStructureTier(quality.error_structure ?? { is_error: false, present_fields: [], expected_fields: [], consistent: true })}
        badge={
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
              errorStructureTier(quality.error_structure ?? { is_error: false, present_fields: [], expected_fields: [], consistent: true }),
            ).badge}`}
          >
            {quality.error_structure?.is_error
              ? quality.error_structure.consistent
                ? 'Consistent'
                : 'Inconsistent'
              : 'N/A'}
          </span>
        }
      >
        {quality.error_structure?.is_error ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-300">
              Error response should expose at least one of{' '}
              <code className="rounded bg-ink-900/60 px-1.5 py-0.5 font-mono text-xs text-ink-100">
                message
              </code>{' '}
              /{' '}
              <code className="rounded bg-ink-900/60 px-1.5 py-0.5 font-mono text-xs text-ink-100">
                error
              </code>{' '}
              /{' '}
              <code className="rounded bg-ink-900/60 px-1.5 py-0.5 font-mono text-xs text-ink-100">
                code
              </code>
              .
            </p>
            {quality.error_structure.present_fields.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {quality.error_structure.present_fields.map((name) => (
                  <li key={name}>
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-mono font-semibold ring-1 ring-inset ${
                        quality.error_structure!.expected_fields.includes(name)
                          ? 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40'
                          : 'bg-sky-500/15 text-sky-200 ring-sky-500/40'
                      }`}
                    >
                      {name}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-rose-200">No standard error fields present.</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-400">
            This response is not an error — error schema is not applicable.
          </p>
        )}
      </InsightCard>

      {/* Quality Issues list */}
      <InsightCard
        title="Quality Issues"
        icon={<SparkleIcon size={18} />}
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
        {issues.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-emerald-200">
            <CheckIcon size={16} />
            <span>No quality issues reported.</span>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {issues.map((issue, index) => {
              const sevTier = tierForSeverity(issue.severity);
              const sevStyle = tierStyle(sevTier);
              return (
                <li
                  key={`${issue.title}-${index}`}
                  className={`flex flex-col gap-3 rounded-xl border ${sevStyle.soft} p-4 sm:flex-row sm:items-start sm:gap-4`}
                  style={{ borderColor: 'rgba(148, 163, 184, 0.18)' }}
                >
                  <span
                    className={`inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${sevStyle.soft} ${sevStyle.text} ring-1 ring-inset ring-ink-700/60`}
                    aria-hidden
                  >
                    {severityIcon(issue.severity)}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink-50">{issue.title}</p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${sevStyle.badge}`}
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
    </div>
  );
}
