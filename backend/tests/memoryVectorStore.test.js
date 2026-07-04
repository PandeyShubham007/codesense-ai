import { describe, it, expect, beforeEach } from 'vitest';
import { memoryVectorStore } from '../src/services/memoryVectorStore.js';

const SESSION = 'test-session-1';

describe('memoryVectorStore', () => {
  beforeEach(async () => {
    await memoryVectorStore.clear(SESSION);
  });

  it('reports no session before one is created', async () => {
    expect(await memoryVectorStore.hasSession(SESSION)).toBe(false);
  });

  it('creates a session and stores its metadata', async () => {
    await memoryVectorStore.createSession(SESSION, { repoUrl: 'https://github.com/x/y' });
    expect(await memoryVectorStore.hasSession(SESSION)).toBe(true);
    expect((await memoryVectorStore.getMeta(SESSION)).repoUrl).toBe('https://github.com/x/y');
  });

  it('adds chunks and reports accurate stats', async () => {
    await memoryVectorStore.createSession(SESSION);
    await memoryVectorStore.addChunks(SESSION, [
      { filePath: 'a.js', startLine: 1, endLine: 10, text: 'function login(user) { authenticate(user); }' },
      { filePath: 'a.js', startLine: 11, endLine: 20, text: 'function logout() { clearSession(); }' },
      { filePath: 'b.js', startLine: 1, endLine: 5, text: 'function renderChart(data) { draw(data); }' },
    ]);

    const stats = await memoryVectorStore.stats(SESSION);
    expect(stats.chunkCount).toBe(3);
    expect(stats.fileCount).toBe(2);
  });

  it('search ranks the most relevant chunk highest', async () => {
    await memoryVectorStore.createSession(SESSION);
    await memoryVectorStore.addChunks(SESSION, [
      { filePath: 'auth.js', startLine: 1, endLine: 10, text: 'function authenticate(user, password) { check user and password credentials }' },
      { filePath: 'chart.js', startLine: 1, endLine: 10, text: 'function render(canvas, points) { draw canvas and points on screen }' },
    ]);

    const results = await memoryVectorStore.search(SESSION, 'authenticate user password credentials', 2);

    expect(results[0].filePath).toBe('auth.js');
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it('search returns an empty array for an unknown session', async () => {
    const results = await memoryVectorStore.search('nonexistent-session', 'anything');
    expect(results).toEqual([]);
  });

  it('throws when adding chunks to a session that was never created', async () => {
    await expect(memoryVectorStore.addChunks('never-created', [])).rejects.toThrow();
  });

  it('clear removes the session entirely', async () => {
    await memoryVectorStore.createSession(SESSION);
    await memoryVectorStore.clear(SESSION);
    expect(await memoryVectorStore.hasSession(SESSION)).toBe(false);
  });
});
