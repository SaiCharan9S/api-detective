import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export function StatCard({ label, value, mono = false }: StatCardProps) {
  return (
    <div className="card">
      <p className="stat-label">{label}</p>
      <div className={`stat-value break-words ${mono ? 'font-mono text-base' : ''}`}>{value}</div>
    </div>
  );
}
