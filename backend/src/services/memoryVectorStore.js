import { embedText, cosineSimilarity } from './embeddingService.js';

/**
 * In-memory vector store, keyed by sessionId (one session = one indexed repo).
 *
 * PRODUCTION NOTE: This is intentionally swappable. In the target tech stack
 * (Qdrant / Pinecone) this class's public methods (`addChunks`, `search`,
 * `clear`) are exactly the interface you'd implement against a real vector
 * DB client -- upsert vectors with metadata, then ANN search by cosine/dot.
 * Keeping that interface stable here means migrating later is a one-file
 * change, not a rewrite of the RAG pipeline.
 */
class VectorStore {
  constructor() {
    this.sessions = new Map(); // sessionId -> { meta, chunks: [{...chunk, vector}] }
  }

  async createSession(sessionId, meta = {}) {
    this.sessions.set(sessionId, { meta, chunks: [] });
  }

  async addChunks(sessionId, chunks) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Unknown session: ${sessionId}`);
    const embedded = chunks.map((chunk) => ({ ...chunk, vector: embedText(chunk.text) }));
    session.chunks.push(...embedded);
  }

  async search(sessionId, query, topK = 5) {
    const session = this.sessions.get(sessionId);
    if (!session) return [];
    const queryVector = embedText(query);
    const scored = session.chunks.map((chunk) => ({
      ...chunk,
      score: cosineSimilarity(queryVector, chunk.vector),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  async getMeta(sessionId) {
    return this.sessions.get(sessionId)?.meta;
  }

  async hasSession(sessionId) {
    return this.sessions.has(sessionId);
  }

  async clear(sessionId) {
    this.sessions.delete(sessionId);
  }

  /**
   * Reconstructs approximate file content from stored chunks, for use cases
   * (like doc generation) that want representative file text but don't need
   * the original files kept around in full. Not a substitute for the real
   * file -- chunk overlap means some duplication -- but good enough for an
   * LLM summarization prompt.
   */
  async getSampleFiles(sessionId, maxFiles = 5, maxCharsPerFile = 1500) {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    const byFile = new Map();
    for (const chunk of session.chunks) {
      if (!byFile.has(chunk.filePath)) byFile.set(chunk.filePath, []);
      byFile.get(chunk.filePath).push(chunk);
    }

    const filePaths = [...byFile.keys()]
      .sort((a, b) => {
        // Prefer entry-point / config-like files first
        const score = (p) => (/package\.json|readme|main|index|app|server/i.test(p) ? 0 : 1);
        return score(a) - score(b);
      })
      .slice(0, maxFiles);

    return filePaths.map((filePath) => {
      const chunks = byFile.get(filePath).sort((a, b) => a.startLine - b.startLine);
      const content = chunks.map((c) => c.text).join('\n').slice(0, maxCharsPerFile);
      return { filePath, content };
    });
  }

  async stats(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    const fileSet = new Set(session.chunks.map((c) => c.filePath));
    return { fileCount: fileSet.size, chunkCount: session.chunks.length };
  }
}

// Singleton -- fine for a single-process demo. A multi-instance deployment
// would move this state into the real vector DB instead of process memory.
export const memoryVectorStore = new VectorStore();
