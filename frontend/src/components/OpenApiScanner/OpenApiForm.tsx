import { useState } from 'react';
import { PETSTORE_SAMPLE } from './SampleSpec';

interface OpenApiFormProps {
  onSubmit: (spec: string) => void;
  isLoading: boolean;
  onReset: () => void;
  hasResult: boolean;
}

export function OpenApiForm({ onSubmit, isLoading, onReset, hasResult }: OpenApiFormProps) {
  const [spec, setSpec] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(spec);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="card flex flex-col gap-4"
      aria-label="Scan OpenAPI spec"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="openapi-spec" className="stat-label">
          OpenAPI / Swagger JSON
        </label>
        <p className="text-xs text-ink-500">
          Paste a raw OpenAPI 3.x or Swagger 2.0 JSON document. Static analysis
          runs on the spec — no live requests are made.
        </p>
      </div>
      <textarea
        id="openapi-spec"
        value={spec}
        onChange={(event) => setSpec(event.target.value)}
        placeholder='{"openapi": "3.0.0", "info": {...}, "paths": {...}}'
        spellCheck={false}
        autoComplete="off"
        rows={10}
        className="w-full resize-y rounded-xl border border-ink-700 bg-ink-900/80 px-4 py-3 font-mono text-xs text-ink-100 placeholder:text-ink-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/40"
        disabled={isLoading}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isLoading || spec.trim().length === 0}
          className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-ink-900 shadow-lg shadow-sky-500/30 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-ink-400 disabled:shadow-none"
        >
          {isLoading ? 'Scanning…' : 'Scan spec'}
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
        <button
          type="button"
          onClick={() => setSpec(PETSTORE_SAMPLE)}
          disabled={isLoading}
          className="self-start text-xs font-medium text-sky-300 transition hover:text-sky-200 disabled:opacity-50"
        >
          Load sample (Petstore)
        </button>
      </div>
    </form>
  );
}
