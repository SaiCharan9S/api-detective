import { useEffect, useState } from 'react';
import { tierForScore, tierStyle } from '../utils/severity';

interface HealthGaugeProps {
  /** 0-100 health score. */
  score: number | null | undefined;
  /** Optional caption below the number, e.g. "Healthy" / "Needs attention". */
  label?: string;
  /** Pixel size of the ring (square). */
  size?: number;
  /** Stroke width of the progress ring in pixels. */
  stroke?: number;
}

/**
 * Circular health-score gauge. Renders an animated SVG progress ring that fills
 * from 0 to ``score`` on mount. Color is driven by the score's tier.
 */
export function HealthGauge({ score, label, size = 168, stroke = 12 }: HealthGaugeProps) {
  const hasScore = typeof score === 'number' && !Number.isNaN(score);
  const target = hasScore ? Math.max(0, Math.min(100, score as number)) : 0;

  // Animate the fill from 0 -> target when the score changes.
  const [animated, setAnimated] = useState(0);
  useEffect(() => {
    let cancelled = false;
    // Reset to 0 so the ring visibly fills.
    setAnimated(0);
    const id = window.setTimeout(() => {
      if (!cancelled) setAnimated(target);
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [target]);

  const tier = tierForScore(score);
  const style = tierStyle(tier);

  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - animated / 100);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={hasScore ? `Health score ${score} out of 100` : 'Health score unavailable'}
        className="-rotate-90"
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className="stroke-ink-700/70"
          strokeWidth={stroke}
        />
        {/* Progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className={`${style.accent} transition-all duration-1000 ease-out`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={hasScore ? offset : circumference}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {hasScore ? (
          <>
            <span className={`text-4xl font-bold tabular-nums ${style.text}`}>{score}</span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-ink-400">/ 100</span>
            {label && <span className={`mt-1 text-xs font-semibold ${style.text}`}>{label}</span>}
          </>
        ) : (
          <span className="text-sm text-ink-400">N/A</span>
        )}
      </div>
    </div>
  );
}
