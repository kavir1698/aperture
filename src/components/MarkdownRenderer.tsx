'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ children, className }: { children: React.ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false);
  const code = String(children).replace(/\n$/, '');
  const match = /language-(\w+)/.exec(className || '');
  const lang = match ? match[1] : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-3">
      {lang && (
        <div className="absolute left-3 top-2 text-[10px] text-zinc-500 uppercase tracking-wider font-medium">
          {lang}
        </div>
      )}
      <button
        onClick={handleCopy}
        className="absolute right-2 top-2 p-1.5 rounded-md bg-zinc-700 hover:bg-zinc-600 opacity-0 group-hover:opacity-100 transition-all duration-150"
        aria-label="Copy code"
      >
        {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-zinc-300" />}
      </button>
      <pre className="bg-zinc-800/80 rounded-xl p-4 pt-7 overflow-x-auto text-sm leading-relaxed border border-zinc-700/50">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose prose-invert prose-zinc max-w-none prose-pre:bg-transparent prose-pre:p-0 prose-pre:border-0 prose-code:bg-zinc-800 prose-code:rounded-md prose-code:px-1.5 prose-code:py-0.5 prose-code:text-zinc-200 prose-code:text-xs prose-headings:text-zinc-100 prose-headings:font-semibold prose-headings:tracking-tight prose-p:text-zinc-300 prose-p:leading-relaxed prose-strong:text-zinc-100 prose-a:text-blue-400 prose-a:no-underline hover:prose-a:underline prose-blockquote:border-l-blue-500/50 prose-blockquote:text-zinc-400 prose-blockquote:not-italic prose-li:text-zinc-300 prose-th:text-zinc-300 prose-th:font-medium prose-td:text-zinc-400 prose-table:border-zinc-700/50 prose-hr:border-zinc-800">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight, rehypeRaw]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ children, className, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            if (match) {
              return (
                <CodeBlock className={className}>
                  {children}
                </CodeBlock>
              );
            }
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          img({ src, alt }) {
            const srcStr = typeof src === 'string' ? src : '';
            if (srcStr.startsWith('data:image')) {
              return (
                <img
                  src={srcStr}
                  alt={alt || 'Generated image'}
                  className="max-w-full rounded-xl my-3 border border-zinc-700/50 shadow-lg"
                  loading="lazy"
                />
              );
            }
            return (
              <img
                src={srcStr}
                alt={alt || ''}
                className="max-w-full rounded-xl my-3"
                loading="lazy"
              />
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
