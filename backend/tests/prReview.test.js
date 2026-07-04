import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

vi.mock('../src/services/githubService.js', async () => {
  const actual = await vi.importActual('../src/services/githubService.js');
  return {
    ...actual,
    fetchPRDiff: vi.fn().mockResolvedValue(
      'diff --git a/index.js b/index.js\n+function add(a, b) { return a + b; }\n'
    ),
  };
});

vi.mock('../src/db/queries.js', () => ({
  saveAnalysisReport: vi.fn().mockResolvedValue({ id: 'report-1' }),
}));

const { createApp } = await import('../src/app.js');

describe('POST /api/pr-review', () => {
  const app = createApp();

  it('reviews a PR given a repo URL and PR number', async () => {
    const res = await request(app)
      .post('/api/pr-review')
      .send({ repoUrl: 'https://github.com/facebook/react', prNumber: 1 });

    expect(res.status).toBe(200);
    expect(res.body.owner).toBe('facebook');
    expect(res.body.repo).toBe('react');
    expect(res.body.prNumber).toBe(1);
    expect(res.body.review).toContain('MOCK MODE');
    expect(res.body.diffLength).toBeGreaterThan(0);
  });

  it('rejects a request missing prNumber', async () => {
    const res = await request(app)
      .post('/api/pr-review')
      .send({ repoUrl: 'https://github.com/facebook/react' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('rejects a request missing repoUrl', async () => {
    const res = await request(app).post('/api/pr-review').send({ prNumber: 1 });
    expect(res.status).toBe(400);
  });

  it('returns 400 with a clear message when the repo URL cannot be parsed', async () => {
    const res = await request(app)
      .post('/api/pr-review')
      .send({ repoUrl: 'not-a-valid-url', prNumber: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/could not parse/i);
  });
});
