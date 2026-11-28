import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function extractTextFromChildren(node: React.ReactNode): string {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromChildren).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromChildren(node.props.children);
  }
  return '';
}

const CodeBlockWrapper: React.FC<{
  className?: string;
  children?: React.ReactNode;
}> = ({ className, children }) => {
  const [copied, setCopied] = useState(false);

  const childEl = React.Children.toArray(children)[0];
  let language = 'code';
  let rawCode = '';

  if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(childEl)) {
    const cls = childEl.props.className || '';
    const match = /language-([\w-]+)/.exec(cls);
    if (match?.[1]) {
      language = match[1];
    }
    rawCode = extractTextFromChildren(childEl.props.children);
  } else {
    rawCode = extractTextFromChildren(children);
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode.replace(/\n$/, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/90 dark:bg-[#0D1017]">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.07] bg-slate-200/60 dark:bg-white/[0.03] px-3.5 py-2">
        <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400">
          {language}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-300/50 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Copy code snippet"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className={`overflow-x-auto p-4 text-[13.5px] leading-relaxed font-mono ${className || ''}`}>
        {children}
      </pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  return (
    <div className="prose-container text-[15px] leading-[1.7] text-slate-800 dark:text-slate-200 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-5 mb-2.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-4 mb-2 text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-3.5 mb-1.5 text-base font-semibold text-slate-900 dark:text-white">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-3 ml-5 list-disc space-y-1.5 marker:text-slate-400 dark:marker:text-slate-500">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3 ml-5 list-decimal space-y-1.5 marker:text-slate-400 dark:marker:text-slate-500">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          a: ({ href, children }) => {
            const safeHref =
              href && /^(https?:\/\/|mailto:|#)/i.test(href) ? href : undefined;
            return (
              <a
                href={safeHref}
                target={safeHref?.startsWith('http') ? '_blank' : undefined}
                rel={safeHref?.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
              >
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="my-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.02] px-4 py-2.5 text-slate-700 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.08]">
              <table className="w-full border-collapse text-left text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-white/[0.08]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 font-semibold text-xs tracking-wide">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-t border-slate-200/70 dark:border-white/[0.06]">
              {children}
            </td>
          ),
          pre: ({ children }) => <CodeBlockWrapper>{children}</CodeBlockWrapper>,
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className?.includes('language-') || className?.includes('hljs'));
            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <code
                className="rounded-md bg-slate-200/75 dark:bg-white/[0.08] px-1.5 py-0.5 text-[13px] font-mono text-slate-900 dark:text-slate-100"
                {...props}
              >
                {children}
              </code>
            );
          },
          hr: () => (
            <hr className="my-4 border-slate-200 dark:border-white/[0.08]" />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
