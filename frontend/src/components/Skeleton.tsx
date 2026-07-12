interface SkeletonProps {
  className?: string;
}

/** A subtly pulsing block used while data is loading. */
export function Skeleton({ className = '' }: SkeletonProps) {
  return <div className={`animate-pulse rounded-md bg-ink-700/60 ${className}`} />;
}
