import { useState } from 'react';

interface HeadersTableProps {
  headers: Record<string, string>;
}

export function HeadersTable({ headers }: HeadersTableProps) {
  const [query, setQuery] = useState('');
  const entries = Object.entries(headers).sort(([a], [b]) => a.localeCompare(b));
  const filtered = query
    ? entries.filter(([key, value]) =>
        `${key} ${value}`.toLowerCase().includes(query.toLowerCase()),
      )
    : entries;

  return (
    <div className="card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-ink-50">Headers</h2>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter headers…"
          className="w-full rounded-lg border border-ink-700 bg-ink-900/70 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40 sm:w-64"
        />
      </div>
      {filtered.length === 0 ? (
        <p className="mt-4 text-sm text-ink-400">No headers.</p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-lg border border-ink-700">
          <table className="min-w-full divide-y divide-ink-700 text-left text-sm">
            <thead className="bg-ink-900/70 text-xs uppercase tracking-wider text-ink-400">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Name</th>
                <th scope="col" className="px-4 py-2 font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800 font-mono text-xs text-ink-100">
              {filtered.map(([key, value]) => (
                <tr key={key} className="hover:bg-ink-900/40">
                  <td className="px-4 py-2 align-top text-sky-300">{key}</td>
                  <td className="px-4 py-2 align-top break-all">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
