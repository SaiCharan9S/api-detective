import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { CodeBlock } from '../CodeBlock';
import { InsightCard } from '../InsightCard';
import { Tabs } from '../Tabs';
import { Skeleton } from '../Skeleton';
import {
  AlertIcon,
  CheckIcon,
  DownloadIcon,
  PlayIcon,
  XIcon,
} from '../icons';
import { AnalyzeServiceError, generateTests } from '../../services/analyzeService';
import type {
  SpecScanEndpoint,
  TestCategory,
  TestCase,
  TestFormat,
  TestGenerationResponse,
} from '../../types/analyze';

interface EndpointTestsSectionProps {
  endpoint: SpecScanEndpoint;
}

const CATEGORY_PILL: Record<TestCategory, string> = {
  positive: 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40',
  negative: 'bg-rose-500/15 text-rose-200 ring-rose-500/40',
  boundary: 'bg-amber-500/15 text-amber-200 ring-amber-500/40',
  security: 'bg-violet-500/15 text-violet-200 ring-violet-500/40',
  performance: 'bg-sky-500/15 text-sky-200 ring-sky-500/40',
  authentication: 'bg-ink-700/50 text-ink-200 ring-ink-600/40',
};

const CATEGORY_LABEL: Record<TestCategory, string> = {
  positive: 'Positive',
  negative: 'Negative',
  boundary: 'Boundary',
  security: 'Security',
  performance: 'Performance',
  authentication: 'Auth',
};

const FORMATS: Array<{ id: TestFormat; label: string }> = [
  { id: 'pytest', label: 'Pytest' },
  { id: 'postman', label: 'Postman' },
  { id: 'jest', label: 'Jest' },
  { id: 'restassured', label: 'RestAssured' },
];

export function EndpointTestsSection({ endpoint }: EndpointTestsSectionProps) {
  const [data, setData] = useState<TestGenerationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBundling, setIsBundling] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Reset state when the user picks a different endpoint.
  useEffect(() => {
    abortRef.current?.abort();
    setData(null);
    setError(null);
    setIsLoading(false);
  }, [endpoint.method, endpoint.path]);

  const handleGenerate = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);
    try {
      const result = await generateTests(endpoint, controller.signal);
      setData(result);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message =
        err instanceof AnalyzeServiceError ? err.message : 'Unexpected error.';
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  };

  const handleDownloadBundle = async () => {
    if (!data) return;
    setIsBundling(true);
    try {
      const zip = new JSZip();
      for (const f of data.files) {
        zip.file(f.filename, f.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `test_bundle_${endpoint.method.toLowerCase()}_${endpoint.path.replace(/[^A-Za-z0-9]+/g, '_')}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsBundling(false);
    }
  };

  return (
    <InsightCard
      title="Generated tests"
      icon={<PlayIcon size={18} />}
      tier="neutral"
      badge={
        data ? (
          <span className="inline-flex items-center rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-inset ring-violet-500/40">
            {data.plan.cases.length} cases
          </span>
        ) : null
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-ink-900 shadow-lg shadow-sky-500/30 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-ink-400 disabled:shadow-none"
          >
            {isLoading ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-ink-900/40 border-t-ink-900" />
                Generating…
              </>
            ) : (
              <>
                <PlayIcon size={14} />
                {data ? 'Regenerate' : 'Generate tests'}
              </>
            )}
          </button>
          {data && (
            <button
              type="button"
              onClick={handleDownloadBundle}
              disabled={isBundling}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-800 px-4 py-2 text-sm font-semibold text-ink-100 transition hover:border-ink-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <DownloadIcon size={14} />
              {isBundling ? 'Zipping…' : 'Download all formats'}
            </button>
          )}
          <p className="text-xs text-ink-500">
            Generates 7 test cases across positive, negative, boundary, security,
            performance, and authentication categories.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <XIcon size={14} />
            <span>{error}</span>
          </div>
        )}

        {isLoading && <GenerationSkeleton />}

        {!isLoading && data && (
          <div className="flex flex-col gap-4">
            <TestPlanTable cases={data.plan.cases} />
            <Tabs
              tabs={FORMATS.map((f) => ({ id: f.id, label: f.label }))}
              initialId="pytest"
            >
              {(activeId) => {
                const file =
                  data.files.find((f) => f.format === activeId) ??
                  data.files[0];
                if (!file) return null;
                return (
                  <CodeBlock
                    language={file.language}
                    filename={file.filename}
                    content={file.content}
                  />
                );
              }}
            </Tabs>
          </div>
        )}

        {!isLoading && !data && !error && <TestPlanHint />}
      </div>
    </InsightCard>
  );
}

function TestPlanTable({ cases }: { cases: TestCase[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-700/60 bg-ink-900/40">
      <div className="max-h-[260px] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-ink-900/95 backdrop-blur">
            <tr className="text-[10px] uppercase tracking-wider text-ink-400">
              <th className="w-32 px-3 py-2 font-semibold">Category</th>
              <th className="px-3 py-2 font-semibold">Test</th>
              <th className="hidden w-24 px-3 py-2 font-semibold sm:table-cell">
                Expected
              </th>
            </tr>
          </thead>
          <tbody>
            {cases.map((c, idx) => {
              const pill = CATEGORY_PILL[c.category] ?? CATEGORY_PILL.positive;
              return (
                <tr
                  key={`${c.category}-${idx}`}
                  className="border-t border-ink-700/40 align-top"
                >
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset ${pill}`}
                    >
                      {CATEGORY_LABEL[c.category] ?? c.category}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <p className="text-sm font-medium text-ink-100">{c.name}</p>
                    <p className="text-[11px] text-ink-400">{c.description}</p>
                  </td>
                  <td className="hidden px-3 py-2 sm:table-cell">
                    <span className="font-mono text-xs text-ink-200">
                      {c.expected_status ?? '—'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TestPlanHint() {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-ink-700/60 bg-ink-900/30 px-4 py-4 text-sm text-ink-400">
      <div className="flex items-center gap-2 text-ink-200">
        <AlertIcon size={16} />
        <span className="text-sm font-semibold">No tests generated yet.</span>
      </div>
      <p>
        Click <strong className="text-ink-100">Generate tests</strong> to build
        a 7-case test plan and render it as Pytest, Postman, Jest, and
        RestAssured code.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-emerald-300">
        <CheckIcon size={12} />
        <span>No live API calls — generated code is safe to review offline.</span>
      </div>
    </div>
  );
}

function GenerationSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-live="polite">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}
