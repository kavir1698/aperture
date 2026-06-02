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

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-2">
      <button
        onClick={handleCopy}
        className="absolute right-2 top-2 p-1.5 rounded bg-zinc-700 hover:bg-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-zinc-300" />}
      </button>
      <pre className="bg-zinc-800 rounded-lg p-4 overflow-x-auto text-sm leading-relaxed">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose prose-invert prose-zinc max-w-none prose-pre:bg-zinc-800 prose-pre:border prose-pre:border-zinc-700 prose-code:bg-zinc-800 prose-code:rounded prose-code:px-1 prose-code:py-0.5 prose-code:text-zinc-200 prose-headings:text-zinc-100 prose-p:text-zinc-300 prose-strong:text-zinc-100 prose-a:text-blue-400 prose-blockquote:border-l-blue-500 prose-blockquote:text-zinc-400">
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
                  className="max-w-full rounded-lg my-2 border border-zinc-700"
                  loading="lazy"
                />
              );
            }
            return (
              <img
                src={srcStr}
                alt={alt || ''}
                className="max-w-full rounded-lg my-2"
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
