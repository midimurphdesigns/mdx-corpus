import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCorpus } from '../index.js';

let dir = '';
let blogDir = '';

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mdx-corpus-'));
  blogDir = join(dir, 'blog');
  await mkdir(blogDir, { recursive: true });

  await writeFile(
    join(blogDir, 'first-post.mdx'),
    `---
title: First Post
tags: [intro]
---

Top matter prose.

## Why this exists

Because <Stat>3</Stat> reasons matter.

## How it works

A clean explanation.`,
  );

  await writeFile(
    join(blogDir, 'no-headings.md'),
    `---
title: Plain
---

Just one paragraph of text.`,
  );
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('buildCorpus', () => {
  it('builds a flat corpus from a real directory', async () => {
    const corpus = await buildCorpus({
      sources: [{ dir: blogDir, baseUrl: '/blog', kind: 'blog' }],
    });
    expect(corpus.version).toBe(1);
    expect(corpus.chunks.length).toBeGreaterThan(0);

    const slugs = new Set(corpus.chunks.map((c) => c.source.slug));
    expect(slugs.has('first-post')).toBe(true);
    expect(slugs.has('no-headings')).toBe(true);

    const firstPost = corpus.chunks.filter((c) => c.source.slug === 'first-post');
    const whyChunk = firstPost.find((c) => c.source.heading === 'Why this exists');
    expect(whyChunk).toBeDefined();
    expect(whyChunk!.content).toContain('3 reasons');
    expect(whyChunk!.content).not.toContain('<Stat>');
    expect(whyChunk!.source.url).toBe('/blog/first-post');
  });

  it('honors includeFrontmatter filter', async () => {
    const corpus = await buildCorpus({
      sources: [{ dir: blogDir, baseUrl: '/blog' }],
      includeFrontmatter: ['title'],
    });
    for (const c of corpus.chunks) {
      expect(Object.keys(c.frontmatter)).toEqual(['title']);
    }
  });
});
