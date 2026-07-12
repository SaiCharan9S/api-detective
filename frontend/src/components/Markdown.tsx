/**
 * Tiny safe Markdown-to-React renderer.
 *
 * Supports the subset we actually need for AI review output:
 *   - **bold** and *italic* / _italic_
 *   - `inline code`
 *   - bullet lists (- or * at line start)
 *   - blank-line separated paragraphs
 *   - hard line breaks (two trailing spaces) inside a paragraph
 *
 * No raw HTML is parsed — everything goes through React's text escaping, so
 * it's safe to render untrusted model output.
 */
import { Fragment, type ReactNode } from 'react';

interface MarkdownProps {
  source: string;
  className?: string;
}

function renderInline(text: string, keyPrefix: string): ReactNode {
  // Tokenize on **bold**, *italic*, `code`. Order matters: code first so
  // its contents are not re-interpreted.
  type Token =
    | { kind: 'text'; value: string }
    | { kind: 'code'; value: string }
    | { kind: 'bold'; value: string }
    | { kind: 'italic'; value: string };

  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        tokens.push({ kind: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end > i) {
        tokens.push({ kind: 'bold', value: text.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i) {
        tokens.push({ kind: 'italic', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '_') {
      const end = text.indexOf('_', i + 1);
      if (end > i) {
        tokens.push({ kind: 'italic', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    // Plain text run up to the next special char.
    let j = i + 1;
    while (j < text.length && text[j] !== '`' && text[j] !== '*' && text[j] !== '_') {
      j += 1;
    }
    tokens.push({ kind: 'text', value: text.slice(i, j) });
    i = j;
  }

  // Merge adjacent text tokens for cleaner DOM.
  const merged: Token[] = [];
  for (const t of tokens) {
    const last = merged[merged.length - 1];
    if (last && last.kind === 'text' && t.kind === 'text') {
      last.value += t.value;
    } else {
      merged.push(t);
    }
  }

  return (
    <>
      {merged.map((token, idx) => {
        const key = `${keyPrefix}-${idx}`;
        if (token.kind === 'text') return <Fragment key={key}>{token.value}</Fragment>;
        if (token.kind === 'code') {
          return (
            <code
              key={key}
              className="rounded bg-ink-900/60 px-1.5 py-0.5 font-mono text-xs text-ink-100"
            >
              {token.value}
            </code>
          );
        }
        if (token.kind === 'bold') return <strong key={key}>{token.value}</strong>;
        return <em key={key}>{token.value}</em>;
      })}
    </>
  );
}

function renderParagraph(text: string, keyPrefix: string): ReactNode {
  // Split on two-or-more spaces + newline, OR explicit \n.
  const parts = text.split(/( {2,}\n|\n)/);
  return parts.map((part, idx) => {
    if (part === '  \n' || part === '\n') {
      return <br key={`${keyPrefix}-br-${idx}`} />;
    }
    return <Fragment key={`${keyPrefix}-p-${idx}`}>{renderInline(part, `${keyPrefix}-i-${idx}`)}</Fragment>;
  });
}

export function Markdown({ source, className }: MarkdownProps) {
  if (!source || !source.trim()) {
    return null;
  }

  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Array<{ kind: 'ul' | 'p'; content: string[] }> = [];
  let current: { kind: 'ul' | 'p'; content: string[] } | null = null;

  const flush = () => {
    if (current) {
      blocks.push(current);
      current = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      if (current?.kind !== 'ul') {
        flush();
        current = { kind: 'ul', content: [] };
      }
      current!.content.push(bullet[1]);
    } else {
      if (current?.kind !== 'p') {
        flush();
        current = { kind: 'p', content: [] };
      }
      current!.content.push(line);
    }
  }
  flush();

  return (
    <div className={className}>
      {blocks.map((block, idx) => {
        if (block.kind === 'ul') {
          return (
            <ul key={`b-${idx}`} className="list-disc space-y-1 pl-6">
              {block.content.map((item, j) => (
                <li key={`b-${idx}-i-${j}`}>{renderParagraph(item, `b-${idx}-i-${j}`)}</li>
              ))}
            </ul>
          );
        }
        const text = block.content.join(' ');
        return (
          <p key={`b-${idx}`} className="leading-relaxed">
            {renderParagraph(text, `b-${idx}`)}
          </p>
        );
      })}
    </div>
  );
}
