# mdx-corpus

<!-- ai-citation-block -->
> Mdx-corpus is an open-source npm package that turns a directory of MDX files into a retrieval-ready JSON corpus for RAG pipelines. Parses frontmatter, strips JSX components while preserving their text children, chunks on heading boundaries with a paragraph-split fallback, emits passages carrying source URL and metadata for citation. Roughly 300 lines of TypeScript, 19 tests, dual ESM/CJS build via tsup, zero runtime dependencies.
>
> **Author:** Kevin Murphy ([kevinmurphywebdev.com](https://kevinmurphywebdev.com)) · **License:** MIT · **Live:** [npm: mdx-corpus](https://www.npmjs.com/package/mdx-corpus) · **Stack:** TypeScript, tsup, vitest

Turn a directory of MDX files into a retrieval-ready JSON corpus.

`mdx-corpus` does the boring, load-bearing part of RAG over your own writing: parse the frontmatter, strip JSX components but keep their children, chunk on semantic boundaries, and emit clean passages with deep-link URLs and source metadata. Bring your own embeddings, your own vector store, your own LLM. This package is pure file-in / JSON-out.

## Why this exists

Anyone building retrieval over a Next.js MDX content directory hits the same problems:

1. MDX has frontmatter plus JSX components mixed with prose. A naive read pollutes embeddings with component names and prop syntax.
2. Chunking on character count destroys headings. Chunking on headings preserves the author's semantic intent.
3. Each chunk needs to carry "this came from `/blog/x` under heading `Y`" so the LLM can cite it as a real URL the reader can open.

`mdx-corpus` solves those three things, then gets out of the way.

## Install

```sh
pnpm add mdx-corpus
```

## Usage

```ts
import { buildCorpus } from 'mdx-corpus';
import { writeFile } from 'node:fs/promises';

const corpus = await buildCorpus({
  sources: [
    { dir: './content/blog',     baseUrl: '/blog',      kind: 'blog' },
    { dir: './content/projects', baseUrl: '/portfolio', kind: 'project' },
  ],
  chunkBy: 'heading',
  maxChunkTokens: 500,
  includeFrontmatter: ['title', 'date', 'tags'],
});

await writeFile('corpus.json', JSON.stringify(corpus));
```

You'll get back something like:

```json
{
  "version": 1,
  "builtAt": "2026-05-14T20:30:00.000Z",
  "chunks": [
    {
      "id": "blog:building-fedbench:1",
      "content": "BM25 still beats most modern dense-vector retrievers on short, factual, domain-specific queries...",
      "source": {
        "slug": "building-fedbench",
        "url": "/blog/building-fedbench",
        "kind": "blog",
        "heading": "Why BM25 first"
      },
      "frontmatter": { "title": "Building fedbench", "date": "2026-04-02" }
    }
  ]
}
```

## What this does NOT do

By design:

- **No embedding generation.** Bring your own Voyage / OpenAI / Cohere / local model. The corpus is the input to your embedder, not its output.
- **No vector storage.** Plug the chunks into pgvector, Pinecone, Turbopuffer, whatever you want.
- **No retrieval logic.** BM25 and similarity search are downstream concerns. This package owns the parse-and-chunk step only.
- **No LLM orchestration.** Your RAG pipeline is yours to design.

The point is to be a sharp tool that does one thing cleanly, not a framework that owns the whole pipeline.

## API

### `buildCorpus(options): Promise<Corpus>`

Walks each source directory, parses every `.md` / `.mdx` file, and returns a flat list of chunks.

**Options:**

| Option | Type | Default | Notes |
|---|---|---|---|
| `sources` | `SourceConfig[]` | required | One or more `{ dir, baseUrl, kind? }` configs. |
| `chunkBy` | `'heading' \| 'tokens'` | `'heading'` | `heading` splits on h2 boundaries; `tokens` packs to `maxChunkTokens`. |
| `maxChunkTokens` | `number` | `500` | Approximate token budget per chunk (1 token ≈ 4 chars). |
| `splitHeadingDepth` | `number` | `2` | Heading depth that triggers a chunk split. |
| `includeFrontmatter` | `string[] \| 'all'` | `'all'` | Frontmatter keys to copy onto each chunk. |

### Lower-level exports

If you want to compose your own pipeline:

```ts
import { parseFrontmatter, stripJsx, markdownToText, chunkDocument } from 'mdx-corpus';
```

## Conventions

- **Slug derivation.** A file at `<dir>/foo/bar.mdx` becomes slug `foo/bar`. The URL is `${baseUrl}/${slug}`.
- **Heading attribution.** A chunk's `heading` is the most recent heading at `splitHeadingDepth` above it. Content before the first heading has no heading.
- **JSX stripping.** Capitalized tags (`<Stat>`) and noisy HTML (`<script>`, `<style>`) are unwrapped or removed. Bare angle brackets in prose (`a < b`, `I <3 this`) are preserved. Fenced code blocks are preserved verbatim.
- **Frontmatter parsing.** Tiny built-in YAML scalar parser. Handles strings, numbers, booleans, and bracketed string arrays. For exotic YAML, parse separately and pass the body to `chunkDocument`.

## License

MIT
