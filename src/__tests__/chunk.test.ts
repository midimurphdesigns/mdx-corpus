import { describe, it, expect } from 'vitest';
import { chunkDocument, approxTokens } from '../chunk.js';

const baseInput = {
  slug: 'test-doc',
  url: '/blog/test-doc',
  kind: 'blog',
  frontmatter: { title: 'T' },
  chunkBy: 'heading' as const,
  maxChunkTokens: 500,
  splitHeadingDepth: 2,
};

describe('chunkDocument', () => {
  it('splits at h2 headings by default', () => {
    const body = `Intro paragraph.

## Section A

Body A.

## Section B

Body B.`;
    const chunks = chunkDocument({ ...baseInput, body });
    expect(chunks.length).toBe(3);
    expect(chunks[0]!.source.heading).toBeUndefined();
    expect(chunks[1]!.source.heading).toBe('Section A');
    expect(chunks[2]!.source.heading).toBe('Section B');
  });

  it('emits stable, indexed ids', () => {
    const body = '## A\nx\n\n## B\ny';
    const chunks = chunkDocument({ ...baseInput, body });
    expect(chunks[0]!.id).toBe('blog:test-doc:0');
    expect(chunks[1]!.id).toBe('blog:test-doc:1');
  });

  it('produces a single chunk when no headings present', () => {
    const body = 'Just prose, no headings.';
    const chunks = chunkDocument({ ...baseInput, body });
    expect(chunks.length).toBe(1);
    expect(chunks[0]!.content).toBe('Just prose, no headings.');
  });

  it('respects token budget by packing paragraphs', () => {
    const para = 'word '.repeat(200).trim(); // ~1000 chars, ~250 tokens
    const body = `${para}\n\n${para}\n\n${para}`;
    const chunks = chunkDocument({ ...baseInput, body, maxChunkTokens: 300 });
    // Each para is ~250 tokens; pack into chunks ≤300. Expect 3 chunks (one per para).
    expect(chunks.length).toBe(3);
    for (const c of chunks) {
      expect(approxTokens(c.content)).toBeLessThanOrEqual(310);
    }
  });

  it('attaches url and frontmatter to each chunk', () => {
    const chunks = chunkDocument({ ...baseInput, body: '## A\nbody' });
    expect(chunks[0]!.source.url).toBe('/blog/test-doc');
    expect(chunks[0]!.frontmatter.title).toBe('T');
  });
});
