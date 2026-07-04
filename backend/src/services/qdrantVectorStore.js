import { QdrantClient } from '@qdrant/js-client-rest';
import crypto from 'crypto';
import { embedText } from './embeddingService.js';
import { config } from '../config.js';

const VECTOR_SIZE = 256; // must match embeddingService.js's VECTOR_DIM
const COLLECTION_PREFIX = 'codesense_';

/**
 * Production-shaped vector store backed by Qdrant.
 *
 * Design note: Qdrant collections store vectors + payload (filePath,
 * startLine, endLine, text) per session, but we keep a small in-memory Map
 * for session *metadata* (repoUrl, indexedAt, running fileCount/chunkCount).
 * This mirrors how a real system is usually split: the vector DB is
 * optimized for ANN search over embeddings, while lightweight session/user
 * metadata lives in the relational DB (Postgres, already wired up
 * separately for logged-in users) or, for anonymous/ephemeral sessions like
 * this demo's, in process memory. Putting scalar counters in Qdrant payload
 * just to avoid a Map would mean a network round-trip for every stat read.
 */
class QdrantVectorStore {
  constructor() {
    this.client = new QdrantClient({ url: config.qdrantUrl, checkCompatibility: false });
    this.sessionMeta = new Map(); // sessionId -> { meta, fileCount, chunkCount }
  }

  collectionName(sessionId) {
    return `${COLLECTION_PREFIX}${sessionId}`;
  }

  async createSession(sessionId, meta = {}) {
    await this.client.createCollection(this.collectionName(sessionId), {
      vectors: { size: VECTOR_SIZE, distance: 'Cosine' },
    });
    this.sessionMeta.set(sessionId, { meta, fileCount: 0, chunkCount: 0 });
  }

  async addChunks(sessionId, chunks) {
    const session = this.sessionMeta.get(sessionId);
    if (!session) throw new Error(`Unknown session: ${sessionId}`);

    const points = chunks.map((chunk) => ({
      id: crypto.randomUUID(),
      vector: embedText(chunk.text),
      payload: {
        filePath: chunk.filePath,
        startLine: chunk.startLine,
        endLine: chunk.endLine,
        text: chunk.text,
      },
    }));

    if (points.length === 0) return;

    await this.client.upsert(this.collectionName(sessionId), { points });

    session.chunkCount += points.length;
    const fileSet = new Set(chunks.map((c) => c.filePath));
    session.fileCount = new Set([...session._files || [], ...fileSet]).size;
    session._files = new Set([...(session._files || []), ...fileSet]);
  }

  async search(sessionId, query, topK = 5) {
    if (!this.sessionMeta.has(sessionId)) return [];
    const queryVector = embedText(query);

    const results = await this.client.search(this.collectionName(sessionId), {
      vector: queryVector,
      limit: topK,
      with_payload: true,
    });

    return results.map((r) => ({
      filePath: r.payload.filePath,
      startLine: r.payload.startLine,
      endLine: r.payload.endLine,
      text: r.payload.text,
      score: r.score,
    }));
  }

  async getMeta(sessionId) {
    return this.sessionMeta.get(sessionId)?.meta;
  }

  async hasSession(sessionId) {
    return this.sessionMeta.has(sessionId);
  }

  async clear(sessionId) {
    if (this.sessionMeta.has(sessionId)) {
      await this.client.deleteCollection(this.collectionName(sessionId));
      this.sessionMeta.delete(sessionId);
    }
  }

  async getSampleFiles(sessionId, maxFiles = 5, maxCharsPerFile = 1500) {
    if (!this.sessionMeta.has(sessionId)) return [];

    // Scroll through points (paginated read) since we need every chunk's
    // payload to reconstruct representative file text -- there's no
    // "group by payload field" primitive in Qdrant's basic search API.
    const { points } = await this.client.scroll(this.collectionName(sessionId), {
      limit: 500,
      with_payload: true,
      with_vector: false,
    });

    const byFile = new Map();
    for (const point of points) {
      const { filePath, startLine, text } = point.payload;
      if (!byFile.has(filePath)) byFile.set(filePath, []);
      byFile.get(filePath).push({ startLine, text });
    }

    const filePaths = [...byFile.keys()]
      .sort((a, b) => {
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
    const session = this.sessionMeta.get(sessionId);
    if (!session) return null;
    return { fileCount: session.fileCount, chunkCount: session.chunkCount };
  }
}

export const qdrantVectorStore = new QdrantVectorStore();
