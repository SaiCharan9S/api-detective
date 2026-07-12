import { useState } from 'react';
import { CopyIcon, DownloadIcon } from './icons';

interface CodeBlockProps {
  /** Display label for the code language — shown in the header. */
  language: string;
  /** Filename shown in the header + used for the downloaded file. */
  filename: string;
  /** Raw code to display. */
  content: string;
  /** Optional download URL — defaults to data: URL from `content`. */
  downloadName?: string;
}

const LANGUAGE_BADGE_COLOR: Record<string, string> = {
  python: 'bg-sky-500/15 text-sky-200 ring-sky-500/40',
  javascript: 'bg-amber-500/15 text-amber-200 ring-amber-500/40',
  java: 'bg-rose-500/15 text-rose-200 ring-rose-500/40',
  json: 'bg-emerald-500/15 text-emerald-200 ring-emerald-500/40',
};

function languageBadge(lang: string): string {
  return (
    LANGUAGE_BADGE_COLOR[lang.toLowerCase()] ??
    'bg-ink-700/40 text-ink-200 ring-ink-600/40'
  );
}

/**
 * Monospace code display with copy and download actions in the header.
 * Pure CSS, no syntax highlighter dependency.
 */
export function CodeBlock({ language, filename, content, downloadName }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        // Fallback for older browsers / non-https.
        const ta = document.createElement('textarea');
        ta.value = content;
        ta.setAttribute('readonly', '');
        ta.style.position = 'absolute';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const downloadHref =
    'data:text/plain;charset=utf-8,' + encodeURIComponent(content);
  const finalName = downloadName ?? filename;

  return (
    <div className="overflow-hidden rounded-xl border border-ink-700/60 bg-ink-950/80">
      <div className="flex items-center justify-between gap-2 border-b border-ink-700/60 bg-ink-900/80 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ring-1 ring-inset ${languageBadge(language)}`}
          >
            {language}
          </span>
          <span className="truncate font-mono text-xs text-ink-300" title={filename}>
            {filename}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code to clipboard"
            className="inline-flex items-center gap-1 rounded-md border border-ink-700 bg-ink-800 px-2 py-1 text-[11px] font-medium text-ink-200 transition hover:border-ink-500 hover:text-ink-100"
          >
            <CopyIcon size={12} />
            {copied ? 'Copied' : 'Copy'}
          </button>
          <a
            href={downloadHref}
            download={finalName}
            aria-label={`Download ${finalName}`}
            className="inline-flex items-center gap-1 rounded-md border border-ink-700 bg-ink-800 px-2 py-1 text-[11px] font-medium text-ink-200 transition hover:border-ink-500 hover:text-ink-100"
          >
            <DownloadIcon size={12} />
            Download
          </a>
        </div>
      </div>
      <pre className="max-h-[420px] overflow-auto px-4 py-3 text-[12px] leading-relaxed text-ink-100">
        <code className="font-mono whitespace-pre">{content}</code>
      </pre>
    </div>
  );
}
