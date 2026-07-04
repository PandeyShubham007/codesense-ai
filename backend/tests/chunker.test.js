import { describe, it, expect } from 'vitest';
import { chunkFile } from '../src/utils/chunker.js';

describe('chunkFile', () => {
  it('returns a single chunk for content shorter than chunkSize', () => {
    const content = Array.from({ length: 5 }, (_, i) => `line ${i}`).join('\n');
    const chunks = chunkFile('a.js', content, { chunkSize: 40, overlap: 8 });

    expect(chunks).toHaveLength(1);
    expect(chunks[0].filePath).toBe('a.js');
    expect(chunks[0].startLine).toBe(1);
    expect(chunks[0].endLine).toBe(5);
    expect(chunks[0].text).toContain('line 0');
    expect(chunks[0].text).toContain('line 4');
  });

  it('splits long content into multiple overlapping chunks', () => {
    const content = Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n');
    const chunks = chunkFile('big.js', content, { chunkSize: 40, overlap: 8 });

    expect(chunks.length).toBeGreaterThan(1);
    // Consecutive chunks should overlap: chunk 2 should start before chunk 1 ends
    expect(chunks[1].startLine).toBeLessThan(chunks[0].endLine);
  });

  it('gives every chunk a unique id derived from file path and index', () => {
    const content = Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n');
    const chunks = chunkFile('unique.js', content, { chunkSize: 40, overlap: 8 });
    const ids = chunks.map((c) => c.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('unique.js::0');
  });

  it('returns no chunks for empty content', () => {
    expect(chunkFile('empty.js', '')).toEqual([]);
  });

  it('skips whitespace-only chunks', () => {
    const content = '\n\n   \n\n';
    const chunks = chunkFile('blank.js', content);
    expect(chunks).toEqual([]);
  });
});
