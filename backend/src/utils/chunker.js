/**
 * Splits a source file into overlapping line-based chunks.
 *
 * Why line-based instead of naive fixed-char splitting?
 * Code has structure (functions/classes) that fixed character windows
 * cut through awkwardly. A cheap, dependency-free improvement is to chunk
 * by lines with overlap, so a function that spans a chunk boundary still
 * appears whole in at least one chunk. A production system would swap this
 * for an AST-aware chunker (e.g. tree-sitter) that splits on function/class
 * boundaries.
 */
export function chunkFile(filePath, content, { chunkSize = 40, overlap = 8 } = {}) {
  const lines = content.split('\n');
  const chunks = [];

  if (lines.length === 0) return chunks;

  let start = 0;
  let index = 0;
  while (start < lines.length) {
    const end = Math.min(start + chunkSize, lines.length);
    const text = lines.slice(start, end).join('\n').trim();
    if (text.length > 0) {
      chunks.push({
        id: `${filePath}::${index}`,
        filePath,
        startLine: start + 1,
        endLine: end,
        text,
      });
      index += 1;
    }
    if (end === lines.length) break;
    start = end - overlap;
  }

  return chunks;
}
