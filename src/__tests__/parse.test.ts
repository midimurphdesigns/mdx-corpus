import { describe, it, expect } from 'vitest';
import { parseFrontmatter, stripJsx, markdownToText } from '../parse.js';

describe('parseFrontmatter', () => {
  it('parses standard YAML frontmatter', () => {
    const input = `---
title: Hello World
date: 2026-05-14
draft: false
tags: [ai, rag, mdx]
---

Body text.`;
    const { frontmatter, body } = parseFrontmatter(input);
    expect(frontmatter.title).toBe('Hello World');
    expect(frontmatter.draft).toBe(false);
    expect(frontmatter.tags).toEqual(['ai', 'rag', 'mdx']);
    expect(body).toBe('Body text.');
  });

  it('returns empty frontmatter when none is present', () => {
    const input = '# Heading\n\nBody.';
    const { frontmatter, body } = parseFrontmatter(input);
    expect(frontmatter).toEqual({});
    expect(body).toBe(input);
  });

  it('handles quoted strings with escapes', () => {
    const input = `---
ogEyebrow: "PROJECT — Kev-O"
title: 'Apostrophe\\'s here'
---
body`;
    const { frontmatter } = parseFrontmatter(input);
    expect(frontmatter.ogEyebrow).toBe('PROJECT — Kev-O');
    expect(frontmatter.title).toBe("Apostrophe's here");
  });

  it('coerces numbers', () => {
    const { frontmatter } = parseFrontmatter('---\nreadMin: 6\n---\nx');
    expect(frontmatter.readMin).toBe(6);
  });
});

describe('stripJsx', () => {
  it('keeps children of paired components', () => {
    expect(stripJsx('A <Stat>6</Stat> tools.')).toBe('A 6 tools.');
  });

  it('drops self-closing components', () => {
    expect(stripJsx('Before <Demo /> after.')).toBe('Before  after.');
  });

  it('does not touch bare angle brackets in prose', () => {
    expect(stripJsx('Use a < b for comparison.')).toBe('Use a < b for comparison.');
    expect(stripJsx('I <3 this.')).toBe('I <3 this.');
  });

  it('preserves fenced code blocks verbatim', () => {
    const src = 'Text.\n\n```ts\nconst x: Array<string> = [];\n```\n\nMore.';
    const out = stripJsx(src);
    expect(out).toContain('Array<string>');
  });

  it('strips noisy HTML like <script>', () => {
    expect(stripJsx('a <script>evil()</script> b')).toBe('a  b');
  });
});

describe('markdownToText', () => {
  it('unwraps links and images', () => {
    expect(markdownToText('See [docs](https://x.com) and ![alt](pic.png).')).toBe(
      'See docs and alt.',
    );
  });

  it('strips emphasis and headings', () => {
    expect(markdownToText('## Hi\n\n**bold** and _italic_.')).toBe('Hi\n\nbold and italic.');
  });

  it('drops code fences by default', () => {
    const out = markdownToText('Pre.\n\n```ts\ncode\n```\n\nPost.');
    expect(out).not.toContain('code');
    expect(out).toContain('Pre.');
    expect(out).toContain('Post.');
  });
});
