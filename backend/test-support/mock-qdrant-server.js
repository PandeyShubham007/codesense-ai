// Test-only helper: implements just enough of the Qdrant HTTP API for our
// QdrantVectorStore client code to be exercised end-to-end without a real
// Qdrant install. NOT shipped as part of the app -- lives outside src/.
import express from 'express';

const app = express();
app.use(express.json({ limit: '5mb' }));

const collections = new Map(); // name -> Map(pointId -> {id, vector, payload})

function cosine(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

app.put('/collections/:name', (req, res) => {
  collections.set(req.params.name, new Map());
  res.json({ result: true, status: 'ok', time: 0 });
});

app.delete('/collections/:name', (req, res) => {
  collections.delete(req.params.name);
  res.json({ result: true, status: 'ok', time: 0 });
});

app.put('/collections/:name/points', (req, res) => {
  const col = collections.get(req.params.name);
  if (!col) return res.status(404).json({ status: { error: 'Not found' } });
  for (const p of req.body.points) {
    col.set(p.id, p);
  }
  res.json({ result: { status: 'acknowledged' }, status: 'ok', time: 0 });
});

app.post('/collections/:name/points/search', (req, res) => {
  const col = collections.get(req.params.name);
  if (!col) return res.status(404).json({ status: { error: 'Not found' } });
  const { vector, limit = 5 } = req.body;
  const scored = [...col.values()].map((p) => ({
    id: p.id,
    score: cosine(vector, p.vector),
    payload: p.payload,
  }));
  scored.sort((a, b) => b.score - a.score);
  res.json({ result: scored.slice(0, limit), status: 'ok', time: 0 });
});

app.post('/collections/:name/points/scroll', (req, res) => {
  const col = collections.get(req.params.name);
  if (!col) return res.status(404).json({ status: { error: 'Not found' } });
  const points = [...col.values()].map((p) => ({ id: p.id, payload: p.payload }));
  res.json({ result: { points, next_page_offset: null }, status: 'ok', time: 0 });
});

app.listen(6333, () => console.log('Mock Qdrant listening on :6333'));
