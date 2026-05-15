import type { Chunk, Frontmatter } from './types.js';
import { markdownToText } from './parse.js';

/**
 * Approximate token count. 1 token ≈ 4 chars of English text. Good enough for
 * chunk-size targeting; not a substitute for a real tokenizer at inference.
 */
export function approxTokens(s: string): number {
  return Math.ceil(s.length / 4);
}

type ChunkInput = {
  body: string;
  slug: string;
  url: string;
  kind?: string;
  frontmatter: Frontmatter;
  chunkBy: 'heading' | 'tokens';
  maxChunkTokens: number;
  splitHeadingDepth: number;
};

export function chunkDocument(input: ChunkInput): Chunk[] {
  const { body, chunkBy, maxChunkTokens, splitHeadingDepth } = input;
  const sections =
    chunkBy === 'heading'
      ? splitByHeading(body, splitHeadingDepth)
      : [{ heading: undefined, body }];

  const chunks: Chunk[] = [];
  let index = 0;
  for (const section of sections) {
    const text = markdownToText(section.body);
    if (!text) continue;
    const pieces = packToBudget(text, maxChunkTokens);
    for (const piece of pieces) {
      chunks.push({
        id: `${input.kind ?? 'doc'}:${input.slug}:${index}`,
        content: piece,
        source: {
          slug: input.slug,
          url: input.url,
          kind: input.kind,
          heading: section.heading,
        },
        frontmatter: input.frontmatter,
      });
      index++;
    }
  }
  return chunks;
}

type Section = { heading?: string; body: string };

/**
 * Split a markdown body at headings of `depth`. A document with no matching
 * headings yields a single section.
 */
function splitByHeading(body: string, depth: number): Section[] {
  const hashes = '#'.repeat(depth);
  const lines = body.split(/\r?\n/);
  const sections: Section[] = [];
  let current: Section = { heading: undefined, body: '' };

  for (const line of lines) {
    const match = line.match(new RegExp(`^${hashes}\\s+(.+?)\\s*$`));
    if (match) {
      if (current.body.trim()) sections.push(current);
      current = { heading: match[1], body: '' };
    } else {
      current.body += line + '\n';
    }
  }
  if (current.body.trim()) sections.push(current);
  if (sections.length === 0) sections.push({ heading: undefined, body });
  return sections;
}

/**
 * Pack a text run into chunks no larger than `maxTokens`, splitting on
 * paragraph boundaries (double-newline). If a single paragraph exceeds the
 * budget, fall back to sentence splitting; if a single sentence does, hard-cut.
 */
function packToBudget(text: string, maxTokens: number): string[] {
  if (approxTokens(text) <= maxTokens) return [text];

  const paragraphs = text.split(/\n{2,}/);
  const out: string[] = [];
  let buf = '';

  const flush = () => {
    if (buf.trim()) out.push(buf.trim());
    buf = '';
  };

  for (const para of paragraphs) {
    const candidate = buf ? `${buf}\n\n${para}` : para;
    if (approxTokens(candidate) <= maxTokens) {
      buf = candidate;
      continue;
    }
    flush();
    if (approxTokens(para) <= maxTokens) {
      buf = para;
    } else {
      for (const piece of splitOversizedParagraph(para, maxTokens)) {
        out.push(piece);
      }
    }
  }
  flush();
  return out;
}

function splitOversizedParagraph(para: string, maxTokens: number): string[] {
  const sentences = para.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  let buf = '';
  for (const sent of sentences) {
    const candidate = buf ? `${buf} ${sent}` : sent;
    if (approxTokens(candidate) <= maxTokens) {
      buf = candidate;
    } else {
      if (buf) out.push(buf);
      if (approxTokens(sent) <= maxTokens) {
        buf = sent;
      } else {
        // Hard-cut by character budget.
        const charBudget = maxTokens * 4;
        for (let i = 0; i < sent.length; i += charBudget) {
          out.push(sent.slice(i, i + charBudget));
        }
        buf = '';
      }
    }
  }
  if (buf) out.push(buf);
  return out;
}
