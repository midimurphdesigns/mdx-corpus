export type Frontmatter = Record<string, string | number | boolean | string[]>;

export type SourceConfig = {
  /** Absolute path to a directory of .md/.mdx files. Recursed depth-first. */
  dir: string;
  /** URL prefix for citations. e.g. `/blog` so a file `foo.mdx` becomes `/blog/foo`. */
  baseUrl: string;
  /** Optional label attached to every chunk from this source (e.g. "blog", "readme"). */
  kind?: string;
};

export type BuildOptions = {
  sources: SourceConfig[];
  /**
   * How to split a document into chunks.
   *
   *   "heading"  — split at each top-level heading (## by default). One chunk per section.
   *                Best for editorial content where headings are real semantic boundaries.
   *   "tokens"   — pack chunks up to `maxChunkTokens`, breaking on paragraph boundaries.
   *                Best for unstructured prose (READMEs, long-form essays).
   */
  chunkBy?: 'heading' | 'tokens';
  /** Target max tokens per chunk. Heuristic: 1 token ≈ 4 chars. Default 500. */
  maxChunkTokens?: number;
  /** Heading depth that triggers a split when chunkBy=heading. Default 2 (h2). */
  splitHeadingDepth?: number;
  /** Frontmatter keys to copy onto every chunk's metadata. Defaults to all. */
  includeFrontmatter?: string[] | 'all';
};

export type Chunk = {
  /** Stable id: `${sourceKind ?? 'doc'}:${slug}:${chunkIndex}`. */
  id: string;
  /** Plain-text content. No frontmatter, no JSX components, no markdown syntax beyond text. */
  content: string;
  /** Source provenance. */
  source: {
    /** Path relative to its source dir, without extension. */
    slug: string;
    /** Citation URL: `${baseUrl}/${slug}`. */
    url: string;
    /** Source-config `kind`, if set. */
    kind?: string;
    /** Heading the chunk lives under (most recent h1-h{splitHeadingDepth}). */
    heading?: string;
  };
  /** Filtered frontmatter (per `includeFrontmatter`). */
  frontmatter: Frontmatter;
};

export type Corpus = {
  /** Spec version. Bump on breaking shape changes. */
  version: 1;
  /** Build timestamp (ISO). */
  builtAt: string;
  chunks: Chunk[];
};
