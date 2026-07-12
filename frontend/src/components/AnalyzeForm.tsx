import { useState } from 'react';

interface AnalyzeFormProps {
  onSubmit: (url: string) => void;
  isLoading: boolean;
  onReset: () => void;
  hasResult: boolean;
}

const SAMPLE_URL = 'https://jsonplaceholder.typicode.com/users/1';

export function AnalyzeForm({ onSubmit, isLoading, onReset, hasResult }: AnalyzeFormProps) {
  const [url, setUrl] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(url.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-4" aria-label="Analyze API">
      <label htmlFor="api-url" className="stat-label">
        API URL
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="api-url"
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://api.example.com/users"
          spellCheck={false}
          autoComplete="off"
          className="flex-1 rounded-xl border border-ink-700 bg-ink-900/80 px-4 py-3 font-mono text-sm text-ink-100 placeholder:text-ink-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || url.trim().length === 0}
          className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-ink-900 shadow-lg shadow-sky-500/30 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-ink-400 disabled:shadow-none"
        >
          {isLoading ? 'Analyzing…' : 'Analyze'}
        </button>
        {hasResult && (
          <button
            type="button"
            onClick={onReset}
            disabled={isLoading}
            className="inline-flex items-center justify-center rounded-xl border border-ink-600 px-6 py-3 text-sm font-semibold text-ink-100 transition hover:border-ink-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reset
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => setUrl(SAMPLE_URL)}
        disabled={isLoading}
        className="self-start text-xs font-medium text-sky-300 transition hover:text-sky-200 disabled:opacity-50"
      >
        Try a sample URL
      </button>
    </form>
  );
}
