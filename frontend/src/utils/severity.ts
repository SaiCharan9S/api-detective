/** Severity -> Tailwind classes. Green / yellow / red per spec. */
import type { Severity } from '../types/analyze';

export function severityBadgeClasses(severity: Severity): string {
  switch (severity) {
    case 'High':
      return 'bg-rose-500/20 text-rose-200 ring-rose-500/50';
    case 'Medium':
      return 'bg-amber-500/20 text-amber-200 ring-amber-500/50';
    case 'Low':
      return 'bg-emerald-500/20 text-emerald-200 ring-emerald-500/50';
  }
}

export function healthScoreClasses(score: number): string {
  if (score >= 80) return 'bg-emerald-500/20 text-emerald-200 ring-emerald-500/50';
  if (score >= 50) return 'bg-amber-500/20 text-amber-200 ring-amber-500/50';
  return 'bg-rose-500/20 text-rose-200 ring-rose-500/50';
}

export function healthScoreLabel(score: number): string {
  if (score >= 80) return 'Healthy';
  if (score >= 50) return 'Needs attention';
  return 'Critical';
}
