import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  text: string;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|https?:\/\/[^\s)]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="px-1.5 py-0.5 rounded bg-slate-800/90 text-cyan-300 font-mono text-[0.88em] border border-cyan-500/20"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a
          key={`${keyPrefix}-a-${idx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-300 underline decoration-cyan-400/50 hover:text-cyan-200 break-all"
        >
          {token}
        </a>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

const CodeBlock: React.FC<{ lang: string; code: string }> = ({ lang, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/10 bg-[#050B16]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 border-b border-white/10 text-xs text-slate-300">
        <span className="font-mono uppercase tracking-wider text-[11px] text-cyan-300/90">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ text }) => {
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-1.5 text-[14.5px] leading-relaxed text-slate-100 break-words">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={`cb-${sIdx}`} lang={lang} code={code} />;
        }

        const lines = seg.split('\n');
        return (
          <React.Fragment key={`txt-${sIdx}`}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={`sp-${sIdx}-${lIdx}`} className="h-1.5" />;
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={`h3-${sIdx}-${lIdx}`} className="text-[15px] font-bold text-cyan-200 pt-1">
                    {renderInline(trimmed.slice(4), `${sIdx}-${lIdx}`)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={`h2-${sIdx}-${lIdx}`} className="text-base font-bold text-white pt-1.5">
                    {renderInline(trimmed.slice(3), `${sIdx}-${lIdx}`)}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2 key={`h1-${sIdx}-${lIdx}`} className="text-lg font-bold text-white pt-1.5">
                    {renderInline(trimmed.slice(2), `${sIdx}-${lIdx}`)}
                  </h2>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={`ul-${sIdx}-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="text-cyan-400 mt-0.5">•</span>
                    <span className="flex-1">{renderInline(trimmed.slice(2), `${sIdx}-${lIdx}`)}</span>
                  </div>
                );
              }
              const olMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed);
              if (olMatch) {
                return (
                  <div key={`ol-${sIdx}-${lIdx}`} className="flex items-start gap-2 pl-1">
                    <span className="text-cyan-300 font-semibold min-w-[1.25rem]">{olMatch[1]}.</span>
                    <span className="flex-1">{renderInline(olMatch[2], `${sIdx}-${lIdx}`)}</span>
                  </div>
                );
              }
              return <p key={`p-${sIdx}-${lIdx}`}>{renderInline(line, `${sIdx}-${lIdx}`)}</p>;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
};
