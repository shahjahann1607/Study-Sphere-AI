import React, { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  onCopySuccess?: (msg: string) => void;
}

function CodeBlock({
  language,
  code,
  onCopySuccess,
}: {
  language: string;
  code: string;
  onCopySuccess?: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    onCopySuccess?.('Code snippet copied to clipboard');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-700/60 bg-[#070B17] text-slate-100 shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/75 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 font-mono text-sky-300">
          <Terminal className="h-3.5 w-3.5 text-violet-400" />
          <span className="uppercase tracking-wider">{language || 'code'}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/70 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-violet-500/60 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Match inline code `...`, bold **...**, italic *...*
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded-md border border-violet-500/20 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[0.86em] text-violet-300 dark:text-violet-300 [.light_&]:text-violet-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-[var(--text-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIdx = match.index + token.length;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, onCopySuccess }) => {
  // Split fenced code blocks first
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
      {segments.map((segment, idx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner;
          return <CodeBlock key={idx} language={lang} code={code} onCopySuccess={onCopySuccess} />;
        }

        const lines = segment.split('\n');
        const elements: React.ReactNode[] = [];
        let listItems: { ordered: boolean; text: string }[] = [];

        const flushList = (keyBase: string) => {
          if (listItems.length === 0) return;
          const isOrdered = listItems[0].ordered;
          const ListTag = isOrdered ? 'ol' : 'ul';
          elements.push(
            <ListTag
              key={keyBase}
              className={`my-1.5 space-y-1 pl-5 ${isOrdered ? 'list-decimal' : 'list-disc'} marker:text-violet-400`}
            >
              {listItems.map((item, i) => (
                <li key={i} className="text-[var(--text-secondary)]">
                  {renderInline(item.text)}
                </li>
              ))}
            </ListTag>
          );
          listItems = [];
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trim();
          if (!line) {
            flushList(`${idx}-list-${lineIdx}`);
            return;
          }

          if (line.startsWith('### ')) {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(
              <h4 key={`${idx}-${lineIdx}`} className="pt-1 font-display text-[15px] font-semibold text-[var(--text-primary)]">
                {renderInline(line.slice(4))}
              </h4>
            );
          } else if (line.startsWith('## ')) {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(
              <h3 key={`${idx}-${lineIdx}`} className="pt-1.5 font-display text-base font-bold text-[var(--text-primary)]">
                {renderInline(line.slice(3))}
              </h3>
            );
          } else if (line.startsWith('# ')) {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(
              <h2 key={`${idx}-${lineIdx}`} className="pt-1.5 font-display text-lg font-bold text-[var(--text-primary)]">
                {renderInline(line.slice(2))}
              </h2>
            );
          } else if (line.startsWith('> ')) {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(
              <blockquote
                key={`${idx}-${lineIdx}`}
                className="border-l-2 border-violet-500/70 bg-violet-500/5 px-3 py-1.5 text-[13.5px] italic text-[var(--text-secondary)] rounded-r-lg"
              >
                {renderInline(line.slice(2))}
              </blockquote>
            );
          } else if (line === '---') {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(<hr key={`${idx}-${lineIdx}`} className="my-2 border-[var(--border-hairline)]" />);
          } else if (/^[-*]\s+/.test(line)) {
            if (listItems.length > 0 && listItems[0].ordered) flushList(`${idx}-list-${lineIdx}`);
            listItems.push({ ordered: false, text: line.replace(/^[-*]\s+/, '') });
          } else if (/^\d+\.\s+/.test(line)) {
            if (listItems.length > 0 && !listItems[0].ordered) flushList(`${idx}-list-${lineIdx}`);
            listItems.push({ ordered: true, text: line.replace(/^\d+\.\s+/, '') });
          } else {
            flushList(`${idx}-list-${lineIdx}`);
            elements.push(
              <p key={`${idx}-${lineIdx}`} className="leading-relaxed">
                {renderInline(line)}
              </p>
            );
          }
        });
        flushList(`${idx}-end`);
        return <React.Fragment key={idx}>{elements}</React.Fragment>;
      })}
    </div>
  );
};
