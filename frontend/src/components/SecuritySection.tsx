import { useMemo } from 'react';
import { InsightCard, StatTile } from './InsightCard';
import { HealthGauge } from './HealthGauge';
import { tierForScore, tierForSeverity, tierStyle } from '../utils/severity';
import { AlertIcon, CheckIcon, FingerprintIcon, GlobeIcon, KeyIcon, LockIcon, ShieldIcon, XIcon } from './icons';
import type { AnalyzeResponse, CorsInsight, HealthIssue, SecurityInsight, Severity } from '../types/analyze';

interface SecuritySectionProps {
  result: AnalyzeResponse;
}

const CORS_FIELDS: Array<{ key: keyof CorsInsight; label: string }> = [
  { key: 'allow_origin', label: 'Allow-Origin' },
  { key: 'allow_methods', label: 'Allow-Methods' },
  { key: 'allow_headers', label: 'Allow-Headers' },
  { key: 'allow_credentials', label: 'Allow-Credentials' },
  { key: 'expose_headers', label: 'Expose-Headers' },
  { key: 'max_age', label: 'Max-Age' },
];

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

export function SecuritySection({ result }: SecuritySectionProps) {
  const security: SecurityInsight | null = result.security ?? null;

  const issues = useMemo<HealthIssue[]>(() => security?.issues ?? [], [security]);

  if (!security) {
    return (
      <InsightCard title="Security" icon={<ShieldIcon size={18} />} tier="neutral">
        <p className="text-sm text-ink-400">
          Security analysis is not available for this response.
        </p>
      </InsightCard>
    );
  }

  const score = security.score;
  const tier = tierForScore(score);
  const style = tierStyle(tier);

  const httpsOk = security.https;
  const missingHeaders = security.missing_headers;
  const techLeaks = security.technology_leaks;
  const sensitiveFields = security.sensitive_fields;

  const hasCORS = CORS_FIELDS.some((f) => security.cors[f.key] !== null);

  return (
    <div className="flex flex-col gap-4">
      {/* Top row: Security Score gauge + transport/HTTPS summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Security Score"
          icon={<ShieldIcon size={18} />}
          tier={tier}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${style.badge}`}
            >
              {tier === 'good' ? 'Safe' : tier === 'warning' ? 'Warning' : 'Critical'}
            </span>
          }
        >
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
            <HealthGauge
              score={score}
              label={tier === 'good' ? 'Safe' : tier === 'warning' ? 'Warning' : 'Critical'}
            />
            <div className="flex-1 text-sm text-ink-300">
              <p className="text-base font-medium text-ink-100">
                {tier === 'good'
                  ? 'No critical security issues detected.'
                  : tier === 'warning'
                    ? 'Some security improvements recommended.'
                    : 'Critical security issues need attention.'}
              </p>
              <p className="mt-2 text-ink-400">
                {issues.length === 0
                  ? 'No issues reported.'
                  : `${issues.length} security issue${issues.length === 1 ? '' : 's'} reported.`}
              </p>
            </div>
          </div>
        </InsightCard>

        <InsightCard
          title="Transport"
          icon={<GlobeIcon size={18} />}
          tier={httpsOk ? 'good' : 'problem'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                httpsOk ? 'good' : 'problem',
              ).badge}`}
            >
              {httpsOk ? 'HTTPS' : 'HTTP'}
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="HTTPS"
              value={httpsOk ? 'Yes' : 'No'}
              accent={tierStyle(httpsOk ? 'good' : 'problem').text}
            />
            <StatTile
              label="Auth advertised"
              value={security.authentication ? 'Yes' : 'No'}
              accent={tierStyle(security.authentication ? 'good' : 'warning').text}
            />
          </div>
        </InsightCard>
      </div>

      {/* Middle row: Missing Headers + CORS Analysis */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Missing Headers"
          icon={<LockIcon size={18} />}
          tier={missingHeaders.length === 0 ? 'good' : missingHeaders.length > 2 ? 'problem' : 'warning'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                missingHeaders.length === 0
                  ? 'good'
                  : missingHeaders.length > 2
                    ? 'problem'
                    : 'warning',
              ).badge}`}
            >
              {missingHeaders.length} missing
            </span>
          }
        >
          {missingHeaders.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-200">
              <CheckIcon size={16} />
              <span>All recommended security headers present.</span>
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

        <InsightCard
          title="CORS Analysis"
          icon={<GlobeIcon size={18} />}
          tier={hasCORS ? 'good' : 'warning'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                hasCORS ? 'good' : 'warning',
              ).badge}`}
            >
              {hasCORS ? 'Configured' : 'Not exposed'}
            </span>
          }
        >
          {hasCORS ? (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CORS_FIELDS.map(({ key, label }) => {
                const present = security.cors[key] !== null;
                return (
                  <li
                    key={key}
                    className="flex items-center justify-between rounded-lg border border-ink-700/60 bg-ink-900/40 px-3 py-2 text-sm"
                  >
                    <span className="text-ink-300">{label}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${tierStyle(
                        present ? 'good' : 'warning',
                      ).badge}`}
                    >
                      {present ? <CheckIcon size={12} /> : <XIcon size={12} />}
                      {present ? 'Set' : 'Missing'}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex items-center gap-2 text-sm text-amber-200">
              <AlertIcon size={16} />
              <span>No CORS response headers detected.</span>
            </div>
          )}
        </InsightCard>
      </div>

      {/* Lower row: Technology Leaks + Sensitive Data Findings */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightCard
          title="Technology Leakage"
          icon={<FingerprintIcon size={18} />}
          tier={techLeaks.length === 0 ? 'good' : 'warning'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                techLeaks.length === 0 ? 'good' : 'warning',
              ).badge}`}
            >
              {techLeaks.length} {techLeaks.length === 1 ? 'leak' : 'leaks'}
            </span>
          }
        >
          {techLeaks.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-200">
              <CheckIcon size={16} />
              <span>No technology-disclosing headers detected.</span>
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {techLeaks.map((name) => (
                <li key={name}>
                  <span className="inline-flex items-center rounded-full bg-amber-500/15 px-3 py-1 text-xs font-mono font-semibold text-amber-200 ring-1 ring-inset ring-amber-500/40">
                    {name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </InsightCard>

        <InsightCard
          title="Sensitive Data Findings"
          icon={<KeyIcon size={18} />}
          tier={sensitiveFields.length === 0 ? 'good' : 'problem'}
          badge={
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${tierStyle(
                sensitiveFields.length === 0 ? 'good' : 'problem',
              ).badge}`}
            >
              {sensitiveFields.length} {sensitiveFields.length === 1 ? 'finding' : 'findings'}
            </span>
          }
        >
          {sensitiveFields.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-200">
              <CheckIcon size={16} />
              <span>No sensitive field names detected in the response body.</span>
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {sensitiveFields.map((name) => (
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

      {/* Security Issues list */}
      <InsightCard
        title="Security Issues"
        icon={<ShieldIcon size={18} />}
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
            <span>No security issues reported.</span>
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
