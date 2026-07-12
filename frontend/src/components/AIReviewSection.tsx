import { useMemo } from 'react';
import { InsightCard, StatTile } from './InsightCard';
import { Markdown } from './Markdown';
import {
  BrainIcon,
  CheckIcon,
  ListIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  WrenchIcon,
  XIcon,
} from './icons';
import type { AIReview as AIReviewType, AnalyzeResponse } from '../types/analyze';

interface AIReviewSectionProps {
  result: AnalyzeResponse;
  /** True while the AI request is in-flight (frontend-side loading). */
  isLoading?: boolean;
}

function ListBlock({
  icon,
  title,
  items,
  emptyText,
  iconClass,
}: {
  icon: React.ReactNode;
  title: string;
  items: string[];
  emptyText: string;
  iconClass: string;
}) {
  return (
    <InsightCard
      title={title}
      icon={icon}
      tier="neutral"
      badge={
        <span className="inline-flex items-center rounded-full bg-ink-700/40 px-3 py-1 text-xs font-semibold text-ink-200 ring-1 ring-inset ring-ink-600/40">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      }
    >
      {items.length === 0 ? (
        <div className="flex items-center gap-2 text-sm text-ink-400">
          <CheckIcon size={16} />
          <span>{emptyText}</span>
        </div>
      ) : (
        <ul className="flex flex-col gap-2 text-sm text-ink-200">
          {items.map((item, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2 rounded-lg border border-ink-700/60 ${iconClass} px-3 py-2`}
            >
              <span className={`mt-0.5 flex-shrink-0 ${iconClass.split(' ').find((c) => c.startsWith('text-')) ?? ''}`}>
                {icon}
              </span>
              <div className="flex-1">
                <Markdown source={item} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </InsightCard>
  );
}

export function AIReviewSection({ result, isLoading = false }: AIReviewSectionProps) {
  const review: AIReviewType | null = result.ai_review ?? null;

  if (isLoading) {
    return (
      <InsightCard title="AI Review" icon={<BrainIcon size={18} />} tier="neutral">
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-6">
          <div className="flex items-center gap-3">
            <div
              className="h-8 w-8 animate-spin rounded-full border-2 border-ink-700 border-t-violet-400"
              aria-hidden
            />
            <BrainIcon size={20} />
          </div>
          <p className="text-sm text-ink-300">Generating AI review from analyzer findings…</p>
          <p className="text-xs text-ink-500">Using the local Ollama model.</p>
          <div className="mt-2 grid w-full max-w-md grid-cols-1 gap-2">
            <div className="h-3 w-full animate-pulse rounded bg-ink-700/40" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-ink-700/40" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-ink-700/40" />
          </div>
        </div>
      </InsightCard>
    );
  }

  if (!review) {
    return (
      <InsightCard title="AI Review" icon={<BrainIcon size={18} />} tier="warning">
        <div className="flex flex-col items-start gap-3 py-2">
          <div className="flex items-center gap-2 text-amber-200">
            <XIcon size={16} />
            <span className="text-sm font-semibold">AI unavailable</span>
          </div>
          <p className="text-sm text-ink-300">
            The local Ollama server did not return a review. Check that Ollama is
            running and that the configured model is installed (
            <code className="rounded bg-ink-900/60 px-1.5 py-0.5 font-mono text-xs">
              ollama pull &lt;model&gt;
            </code>
            ).
          </p>
        </div>
      </InsightCard>
    );
  }

  const counts = useMemo(
    () => ({
      strengths: review.strengths.length,
      weaknesses: review.weaknesses.length,
      recommendations: review.recommendations.length,
      priority: review.priority_fixes.length,
    }),
    [review],
  );

  return (
    <div className="flex flex-col gap-4">
      <InsightCard
        title="AI Review"
        icon={<BrainIcon size={18} />}
        tier="good"
        badge={
          <span className="inline-flex items-center rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-inset ring-violet-500/40">
            Local model
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Strengths" value={counts.strengths} accent="text-emerald-200" />
            <StatTile label="Weaknesses" value={counts.weaknesses} accent="text-rose-200" />
            <StatTile
              label="Recommendations"
              value={counts.recommendations}
              accent="text-sky-200"
            />
            <StatTile
              label="Priority fixes"
              value={counts.priority}
              accent="text-amber-200"
            />
          </div>
          {review.summary ? (
            <div className="rounded-xl border border-ink-700/60 bg-ink-900/40 p-4">
              <Markdown source={review.summary} className="text-sm text-ink-100" />
            </div>
          ) : (
            <p className="text-sm text-ink-400">No summary provided.</p>
          )}
        </div>
      </InsightCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ListBlock
          icon={<ThumbsUpIcon size={16} />}
          title="Strengths"
          items={review.strengths}
          emptyText="No strengths highlighted by the AI."
          iconClass="bg-emerald-500/10 text-emerald-200"
        />
        <ListBlock
          icon={<ThumbsDownIcon size={16} />}
          title="Weaknesses"
          items={review.weaknesses}
          emptyText="No weaknesses highlighted by the AI."
          iconClass="bg-rose-500/10 text-rose-200"
        />
      </div>

      <ListBlock
        icon={<WrenchIcon size={16} />}
        title="Recommendations"
        items={review.recommendations}
        emptyText="No recommendations provided."
        iconClass="bg-sky-500/10 text-sky-200"
      />

      <ListBlock
        icon={<ListIcon size={16} />}
        title="Priority Fixes"
        items={review.priority_fixes}
        emptyText="No priority fixes provided."
        iconClass="bg-amber-500/10 text-amber-200"
      />
    </div>
  );
}
