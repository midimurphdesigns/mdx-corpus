import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import type { BuildOptions, Chunk, Corpus, Frontmatter, SourceConfig } from './types.js';
import { parseFrontmatter, stripJsx } from './parse.js';
import { chunkDocument } from './chunk.js';

export type { BuildOptions, Chunk, Corpus, Frontmatter, SourceConfig } from './types.js';
export { parseFrontmatter, stripJsx, markdownToText } from './parse.js';
export { chunkDocument, approxTokens } from './chunk.js';

const DEFAULTS = {
  chunkBy: 'heading' as const,
  maxChunkTokens: 500,
  splitHeadingDepth: 2,
};

/**
 * Walk a source directory, parse each .md/.mdx file, and emit a flat list of
 * retrieval-ready chunks. Pure: no network, no embedding calls, no side effects
 * beyond reading the filesystem.
 */
export async function buildCorpus(options: BuildOptions): Promise<Corpus> {
  const chunkBy = options.chunkBy ?? DEFAULTS.chunkBy;
  const maxChunkTokens = options.maxChunkTokens ?? DEFAULTS.maxChunkTokens;
  const splitHeadingDepth = options.splitHeadingDepth ?? DEFAULTS.splitHeadingDepth;

  const all: Chunk[] = [];
  for (const source of options.sources) {
    const files = await walkMdx(source.dir);
    for (const filePath of files) {
      const slug = toSlug(source.dir, filePath);
      const url = joinUrl(source.baseUrl, slug);
      const raw = await readFile(filePath, 'utf8');
      const { frontmatter, body } = parseFrontmatter(raw);
      const cleaned = stripJsx(body);
      const fmFiltered = filterFrontmatter(frontmatter, options.includeFrontmatter);
      const chunks = chunkDocument({
        body: cleaned,
        slug,
        url,
        kind: source.kind,
        frontmatter: fmFiltered,
        chunkBy,
        maxChunkTokens,
        splitHeadingDepth,
      });
      all.push(...chunks);
    }
  }
  return { version: 1, builtAt: new Date().toISOString(), chunks: all };
}

async function walkMdx(dir: string): Promise<string[]> {
  const out: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walkMdx(full)));
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (ext === '.md' || ext === '.mdx') out.push(full);
    }
  }
  out.sort();
  return out;
}

function toSlug(rootDir: string, filePath: string): string {
  const rel = relative(rootDir, filePath);
  return rel.replace(/\.(md|mdx)$/i, '').split(/[\\/]/).join('/');
}

function joinUrl(base: string, slug: string): string {
  const left = base.replace(/\/+$/, '');
  const right = slug.replace(/^\/+/, '');
  return `${left}/${right}`;
}

function filterFrontmatter(
  fm: Frontmatter,
  include: BuildOptions['includeFrontmatter'],
): Frontmatter {
  if (include === undefined || include === 'all') return fm;
  const out: Frontmatter = {};
  for (const key of include) {
    if (key in fm) out[key] = fm[key]!;
  }
  return out;
}
