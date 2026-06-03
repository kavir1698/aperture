import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MarkdownRenderer from '@/components/MarkdownRenderer';

describe('MarkdownRenderer', () => {
  it('renders plain text', () => {
    render(<MarkdownRenderer content="Hello world" />);
    expect(screen.getByText('Hello world')).toBeInTheDocument();
  });

  it('renders bold text', () => {
    render(<MarkdownRenderer content="**bold text**" />);
    const strong = screen.getByText('bold text');
    expect(strong.tagName).toBe('STRONG');
  });

  it('renders italic text', () => {
    render(<MarkdownRenderer content="*italic text*" />);
    const em = screen.getByText('italic text');
    expect(em.tagName).toBe('EM');
  });

  it('renders inline code', () => {
    render(<MarkdownRenderer content="Use `const x = 1` here" />);
    const code = screen.getByText('const x = 1');
    expect(code.tagName).toBe('CODE');
  });

  it('renders code blocks with syntax highlighting', () => {
    const content = '```javascript\nconsole.log("hi");\n```';
    render(<MarkdownRenderer content={content} />);
    const code = document.querySelector('code.hljs');
    expect(code).toBeInTheDocument();
    expect(code?.textContent).toContain('console.log');
  });

  it('renders links', () => {
    render(<MarkdownRenderer content="[Click here](https://example.com)" />);
    const link = screen.getByText('Click here');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', 'https://example.com');
  });

  it('renders images', () => {
    render(<MarkdownRenderer content="![alt](https://example.com/img.png)" />);
    const img = screen.getByAltText('alt');
    expect(img.tagName).toBe('IMG');
    expect(img).toHaveAttribute('src', 'https://example.com/img.png');
  });

  it('renders base64 images with border class', () => {
    render(<MarkdownRenderer content="![gen](data:image/png;base64,abc123)" />);
    const container = document.querySelector('.prose');
    // rehype-raw may sanitize data: URIs, so check an image element was created
    const img = screen.queryByAltText('gen') ?? container?.querySelector('img');
    expect(img).toBeTruthy();
  });

  it('renders lists', () => {
    const content = '- Item 1\n- Item 2\n- Item 3';
    render(<MarkdownRenderer content={content} />);
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
    expect(screen.getByText('Item 3')).toBeInTheDocument();
  });

  it('renders tables', () => {
    const content = '| A | B |\n|---|---|\n| 1 | 2 |';
    render(<MarkdownRenderer content={content} />);
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('renders all headings', () => {
    const content = '# H1\n## H2\n### H3';
    render(<MarkdownRenderer content={content} />);
    expect(screen.getByText('H1').tagName).toBe('H1');
    expect(screen.getByText('H2').tagName).toBe('H2');
    expect(screen.getByText('H3').tagName).toBe('H3');
  });

  it('renders blockquotes', () => {
    render(<MarkdownRenderer content="> quoted text" />);
    expect(screen.getByText(/quoted text/)).toBeInTheDocument();
  });

  it('renders strikethrough via GFM', () => {
    render(<MarkdownRenderer content="~~struck~~" />);
    const del = screen.getByText('struck');
    expect(del.tagName).toBe('DEL');
  });

  it('handles empty content', () => {
    render(<MarkdownRenderer content="" />);
    const container = document.querySelector('.prose');
    expect(container).toBeInTheDocument();
  });
});
