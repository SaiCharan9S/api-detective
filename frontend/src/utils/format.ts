/** Formatting helpers shared across the UI. */

export function formatBytes(bytes: number): string {
  if (bytes === 0 || Number.isNaN(bytes)) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 2)} ${units[exponent]}`;
}

export function formatMs(value: number): string {
  if (Number.isNaN(value)) return '—';
  if (value < 1) return `${value.toFixed(2)} ms`;
  if (value < 1000) return `${value.toFixed(1)} ms`;
  return `${(value / 1000).toFixed(2)} s`;
}

export function statusBadgeColor(status: number): string {
  if (status === 0) return 'bg-rose-500/20 text-rose-300 ring-rose-500/40';
  if (status >= 200 && status < 300) return 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40';
  if (status >= 300 && status < 400) return 'bg-sky-500/20 text-sky-300 ring-sky-500/40';
  if (status >= 400 && status < 500) return 'bg-amber-500/20 text-amber-200 ring-amber-500/40';
  return 'bg-rose-500/20 text-rose-300 ring-rose-500/40';
}
