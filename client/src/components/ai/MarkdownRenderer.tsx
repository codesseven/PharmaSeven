// PHARMA SEVEN - Safe Enterprise Markdown + Code Block Renderer (with Copy Button)
// Renders headings, tables, lists, blockquotes, links, inline code, and syntax blocks without raw HTML injection.

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-slate-700/80 bg-[#0F172A] text-slate-100 shadow-xs">
      <div className="px-3 py-1.5 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between text-[10.5px]">
        <span className="font-mono font-bold uppercase tracking-wider text-teal-300">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-700/70 hover:bg-slate-600 text-slate-200 font-semibold transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInlineNodes(text: string, keyBase: string): React.ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|\*[^*]+\*)/g;
  const parts = String(text || '').split(pattern);

  return parts.map((part, idx) => {
    const key = `${keyBase}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-teal-50 border border-teal-200/70 text-[#003F46] font-mono text-[11.5px] font-semibold"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={key}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#008F91] underline hover:text-[#003F46] font-semibold"
        >
          {linkMatch[1]}
        </a>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic text-slate-700">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const raw = String(content || '');
  // Split out fenced code blocks cleanly first
  const segments = raw.split(/(```[a-zA-Z0-9_-]*\r?\n[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[13.5px] leading-relaxed text-slate-800">
      {segments.map((seg, sIdx) => {
        const fenceMatch = seg.match(/^```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```$/);
        if (fenceMatch) {
          return <CodeBlock key={`code-${sIdx}`} language={fenceMatch[1]} code={fenceMatch[2].replace(/\n$/, '')} />;
        }

        const lines = seg.split(/\r?\n/);
        const nodes: React.ReactNode[] = [];
        let listBuffer: { ordered: boolean; items: string[] } | null = null;
        let tableBuffer: string[][] | null = null;

        const flushList = (keyIdx: number) => {
          if (!listBuffer) return;
          const Tag = listBuffer.ordered ? 'ol' : 'ul';
          nodes.push(
            <Tag
              key={`list-${sIdx}-${keyIdx}`}
              className={`pl-5 space-y-1 ${listBuffer.ordered ? 'list-decimal' : 'list-disc'} text-slate-800`}
            >
              {listBuffer.items.map((it, ii) => (
                <li key={`li-${sIdx}-${keyIdx}-${ii}`}>{renderInlineNodes(it, `li-${sIdx}-${keyIdx}-${ii}`)}</li>
              ))}
            </Tag>
          );
          listBuffer = null;
        };

        const flushTable = (keyIdx: number) => {
          if (!tableBuffer || tableBuffer.length === 0) return;
          const rows = tableBuffer.filter((r) => !r.every((c) => /^[-:\s]+$/.test(c)));
          const header = rows[0] || [];
          const body = rows.slice(1);
          nodes.push(
            <div key={`tbl-${sIdx}-${keyIdx}`} className="overflow-x-auto my-2 rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <tr>
                    {header.map((h, hi) => (
                      <th key={hi} className="px-3 py-2">
                        {renderInlineNodes(h.trim(), `th-${hi}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {body.map((row, ri) => (
                    <tr key={ri} className="bg-white">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 text-slate-700">
                          {renderInlineNodes(cell.trim(), `td-${ri}-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
          tableBuffer = null;
        };

        lines.forEach((line, lIdx) => {
          const trimmed = line.trim();

          // Markdown table row
          if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 2) {
            flushList(lIdx);
            const cells = trimmed.slice(1, -1).split('|');
            if (!tableBuffer) tableBuffer = [];
            tableBuffer.push(cells);
            return;
          } else {
            flushTable(lIdx);
          }

          if (!trimmed) {
            flushList(lIdx);
            return;
          }

          if (/^---+$/.test(trimmed)) {
            flushList(lIdx);
            nodes.push(<hr key={`hr-${sIdx}-${lIdx}`} className="border-slate-200 my-2" />);
            return;
          }

          const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
          if (headingMatch) {
            flushList(lIdx);
            const level = headingMatch[1].length;
            const cls =
              level === 1
                ? 'text-base font-black text-[#003F46] mt-2'
                : level === 2
                  ? 'text-[15px] font-extrabold text-[#003F46] mt-2'
                  : 'text-sm font-bold text-slate-900 mt-1.5';
            nodes.push(
              <div key={`h-${sIdx}-${lIdx}`} className={cls}>
                {renderInlineNodes(headingMatch[2], `h-${sIdx}-${lIdx}`)}
              </div>
            );
            return;
          }

          if (trimmed.startsWith('>')) {
            flushList(lIdx);
            nodes.push(
              <blockquote
                key={`bq-${sIdx}-${lIdx}`}
                className="px-3 py-2 rounded-xl bg-teal-50/80 border-l-4 border-[#008F91] text-xs text-[#003F46]"
              >
                {renderInlineNodes(trimmed.replace(/^>\s*/, ''), `bq-${sIdx}-${lIdx}`)}
              </blockquote>
            );
            return;
          }

          const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
          if (ulMatch) {
            if (!listBuffer || listBuffer.ordered) {
              flushList(lIdx);
              listBuffer = { ordered: false, items: [] };
            }
            listBuffer.items.push(ulMatch[1]);
            return;
          }

          const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
          if (olMatch) {
            if (!listBuffer || !listBuffer.ordered) {
              flushList(lIdx);
              listBuffer = { ordered: true, items: [] };
            }
            listBuffer.items.push(olMatch[1]);
            return;
          }

          flushList(lIdx);
          nodes.push(
            <p key={`p-${sIdx}-${lIdx}`}>{renderInlineNodes(line, `p-${sIdx}-${lIdx}`)}</p>
          );
        });

        flushList(lines.length + 1);
        flushTable(lines.length + 2);
        return <React.Fragment key={`seg-${sIdx}`}>{nodes}</React.Fragment>;
      })}
    </div>
  );
};
