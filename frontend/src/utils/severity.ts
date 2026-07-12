/** Color coding: Green = Good, Yellow = Warning, Red = Problem. */

import type { Severity } from '../types/analyze';

export type HealthTier = 'good' | 'warning' | 'problem' | 'neutral';

/** Map a 0-100 score to a tier. Thresholds match the inspector's grading. */
export function tierForScore(score: number | null | undefined): HealthTier {
  if (score === null || score === undefined || Number.isNaN(score)) return 'neutral';
  if (score >= 80) return 'good';
  if (score >= 50) return 'warning';
  return 'problem';
}

/** Map an issue severity to a tier. */
export function tierForSeverity(severity: Severity): HealthTier {
  switch (severity) {
    case 'High':
      return 'problem';
    case 'Medium':
      return 'warning';
    case 'Low':
      return 'good';
  }
}

interface TierStyle {
  /** Pill/badge background + text + ring. */
  badge: string;
  /** Soft fill for card accents. */
  soft: string;
  /** Solid foreground for borders, dividers, icon strokes. */
  accent: string;
  /** Text color. */
  text: string;
}

export function tierStyle(tier: HealthTier): TierStyle {
  switch (tier) {
    case 'good':
      return {
        badge: 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40',
        soft: 'bg-emerald-500/10',
        accent: 'bg-emerald-400',
        text: 'text-emerald-200',
      };
    case 'warning':
      return {
        badge: 'bg-amber-500/15 text-amber-200 ring-amber-500/40',
        soft: 'bg-amber-500/10',
        accent: 'bg-amber-400',
        text: 'text-amber-200',
      };
    case 'problem':
      return {
        badge: 'bg-rose-500/15 text-rose-200 ring-rose-500/40',
        soft: 'bg-rose-500/10',
        accent: 'bg-rose-400',
        text: 'text-rose-200',
      };
    case 'neutral':
    default:
      return {
        badge: 'bg-ink-700/40 text-ink-300 ring-ink-600/40',
        soft: 'bg-ink-700/30',
        accent: 'bg-ink-500',
        text: 'text-ink-300',
      };
  }
}

/** Convenience wrapper for the existing severity badge. */
export function severityBadgeClasses(severity: Severity): string {
  return tierStyle(tierForSeverity(severity)).badge;
}

/** Backwards-compatible score-based helpers (kept for any external callers). */
export function healthScoreClasses(score: number): string {
  return tierStyle(tierForScore(score)).badge;
}

export function healthScoreLabel(score: number): string {
  if (score >= 80) return 'Healthy';
  if (score >= 50) return 'Needs attention';
  return 'Critical';
}
