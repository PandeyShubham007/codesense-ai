import { config } from '../config.js';
import { memoryVectorStore } from './memoryVectorStore.js';

/**
 * Selects the vector store backend at startup. Both implementations
 * (`memoryVectorStore`, `qdrantVectorStore`) expose the exact same async
 * interface: createSession, addChunks, search, getMeta, hasSession, clear,
 * getSampleFiles, stats. Routes import `vectorStore` from this file and
 * never need to know which backend is actually running.
 *
 * Qdrant is loaded lazily (dynamic import) so that a missing/unreachable
 * Qdrant instance never crashes app startup when VECTOR_STORE=memory --
 * the @qdrant/js-client-rest package is still a dependency either way, but
 * we don't construct a client or open a connection unless asked to.
 */
async function selectVectorStore() {
  if (config.vectorStoreBackend === 'qdrant') {
    try {
      const { qdrantVectorStore } = await import('./qdrantVectorStore.js');
      // Dynamic import always succeeds (it's just loading code). Actually
      // verify Qdrant is reachable before committing to it -- otherwise
      // every route using vectorStore would fail with an opaque "fetch
      // failed" the first time a repo is analyzed.
      await qdrantVectorStore.client.getCollections();
      console.log(`[VectorStore] Using Qdrant at ${config.qdrantUrl}`);
      return qdrantVectorStore;
    } catch (err) {
      console.warn(
        `[VectorStore] Qdrant unreachable at ${config.qdrantUrl} (${err.message}). ` +
          'Falling back to in-memory store. Start Qdrant (e.g. `docker compose up qdrant`) and restart the server to use it.'
      );
      return memoryVectorStore;
    }
  }
  console.log('[VectorStore] Using in-memory store (set VECTOR_STORE=qdrant to use Qdrant instead).');
  return memoryVectorStore;
}

export const vectorStore = await selectVectorStore();
