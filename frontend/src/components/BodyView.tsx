import { useMemo, useState } from 'react';

interface BodyViewProps {
  body: unknown;
  contentType: string;
}

function formatBody(body: unknown, contentType: string): { formatted: string; isJson: boolean } {
  if (body === null || body === undefined) {
    return { formatted: '', isJson: false };
  }

  const isJson = contentType.toLowerCase().includes('json') || typeof body === 'object';
  if (isJson) {
    try {
      return { formatted: JSON.stringify(body, null, 2), isJson: true };
    } catch {
      return { formatted: String(body), isJson: false };
    }
  }

  if (typeof body === 'string') {
    return { formatted: body, isJson: false };
  }
  return { formatted: String(body), isJson: false };
}

export function BodyView({ body, contentType }: BodyViewProps) {
  const { formatted, isJson } = useMemo(() => formatBody(body, contentType), [body, contentType]);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!formatted) return;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard might not be available; silently ignore
    }
  };

  const isEmpty = formatted.length === 0;

  return (
    <div className="card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink-50">Response body</h2>
          <p className="text-xs text-ink-400">
            {isJson ? 'Pretty-formatted JSON' : contentType || 'Raw body'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          disabled={isEmpty}
          className="self-start rounded-lg border border-ink-600 px-3 py-1.5 text-xs font-semibold text-ink-100 transition hover:border-ink-400 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      {isEmpty ? (
        <p className="mt-4 text-sm text-ink-400">No body returned.</p>
      ) : (
        <pre className="mt-4 max-h-[480px] overflow-auto rounded-lg border border-ink-700 bg-ink-900/80 p-4 font-mono text-xs leading-relaxed text-ink-100">
          <code>{formatted}</code>
        </pre>
      )}
    </div>
  );
}
