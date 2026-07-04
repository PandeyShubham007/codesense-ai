/**
 * Embedding service.
 *
 * NOTE ON DESIGN TRADEOFF (worth mentioning in interviews):
 * The Anthropic API does not expose an embeddings endpoint -- Anthropic's
 * recommended embedding partner is Voyage AI. A "real" production build of
 * this system would call Voyage AI (or OpenAI/Cohere embeddings) here and
 * store vectors in Qdrant/Pinecone.
 *
 * For this demo, we implement a dependency-free local embedding using a
 * hashing vectorizer (bag-of-tokens -> fixed-size vector via hashing, similar
 * in spirit to sklearn's HashingVectorizer). It's not as semantically rich as
 * a neural embedding, but it's deterministic, free, needs no API key, and is
 * good enough to demonstrate the RAG retrieval pipeline end to end. Swapping
 * in Voyage AI later only requires changing this one file.
 */

const VECTOR_DIM = 256;

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(' ')
    .filter((t) => t.length > 1);
}

function hashToken(token) {
  let hash = 0;
  for (let i = 0; i < token.length; i += 1) {
    hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
  }
  return hash % VECTOR_DIM;
}

export function embedText(text) {
  const vector = new Array(VECTOR_DIM).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vector;

  for (const token of tokens) {
    const idx = hashToken(token);
    vector[idx] += 1;
  }

  // L2 normalize so cosine similarity behaves well
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vector.map((v) => v / norm);
}

export function cosineSimilarity(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
  }
  return dot; // vectors are already normalized, so dot product == cosine similarity
}
