import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

// No ANTHROPIC_API_KEY is set in the test environment, so the app runs in
// mock mode -- these integration tests exercise real routing, middleware,
// and request/response contracts without needing network access or a live
// LLM/Postgres/Qdrant. That's a deliberate choice: fast, hermetic, and still
// catches real bugs (wrong status codes, broken JSON shapes, validation
// gaps) that unit tests on individual services wouldn't.
const app = createApp({ dbState: { ready: false } });

describe('GET /api/health', () => {
  it('reports mock mode and basic status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.mockMode).toBe(true);
  });
});

describe('POST /api/code/explain', () => {
  it('returns an explanation for valid code', async () => {
    const res = await request(app)
      .post('/api/code/explain')
      .send({ code: 'function add(a, b) { return a + b; }', language: 'javascript' });

    expect(res.status).toBe(200);
    expect(typeof res.body.explanation).toBe('string');
    expect(res.body.explanation.length).toBeGreaterThan(0);
  });

  it('rejects a request with no code', async () => {
    const res = await request(app).post('/api/code/explain').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe('POST /api/code/review', () => {
  it('returns both an LLM review and heuristic findings', async () => {
    const res = await request(app)
      .post('/api/code/review')
      .send({ code: 'if (a = b) { doThing(); }', language: 'javascript' });

    expect(res.status).toBe(200);
    expect(typeof res.body.llmReview).toBe('string');
    expect(Array.isArray(res.body.heuristicFindings)).toBe(true);
  });
});

describe('POST /api/code/bugfix', () => {
  it('returns a bug-fix result for valid code', async () => {
    const res = await request(app)
      .post('/api/code/bugfix')
      .send({ code: 'if(hours = 40) { salary += 500; }', language: 'cpp' });

    expect(res.status).toBe(200);
    expect(typeof res.body.result).toBe('string');
  });

  it('rejects a request with no code', async () => {
    const res = await request(app).post('/api/code/bugfix').send({});
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/signup validation', () => {
  it('rejects an invalid email before touching the database', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'not-an-email', password: 'validpassword123' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/i);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'valid@example.com', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/password/i);
  });
});

describe('GET /api/auth/me without a token', () => {
  it('returns 401 when no Authorization header is present', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 401 for a malformed token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/chat without a prior analysis', () => {
  it('returns 404 for an unknown sessionId', async () => {
    const res = await request(app)
      .post('/api/chat')
      .send({ sessionId: 'does-not-exist', message: 'hello' });

    expect(res.status).toBe(404);
  });

  it('returns 400 when sessionId or message is missing', async () => {
    const res = await request(app).post('/api/chat').send({ sessionId: 'x' });
    expect(res.status).toBe(400);
  });
});
