import express from 'express';
import crypto from 'crypto';
import { cloneAndReadRepo } from '../services/githubService.js';
import { chunkFile } from '../utils/chunker.js';
import { vectorStore } from '../services/vectorStore.js';
import { analyzeFile, summarizeFindings } from '../services/codeAnalysisService.js';
import { computeHealthScore } from '../services/healthScoreService.js';
import { summarizeRepo } from '../services/llmService.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { saveRepositoryAnalysis, listRepositoriesForUser, getChatHistory } from '../db/queries.js';

export const repoRouter = express.Router();

repoRouter.post('/analyze', optionalAuth, async (req, res) => {
  const { repoUrl } = req.body;
  if (!repoUrl || typeof repoUrl !== 'string') {
    return res.status(400).json({ error: 'repoUrl is required' });
  }

  try {
    const { fileTree, files, totalFilesFound, filesIndexed } = await cloneAndReadRepo(repoUrl);

    // 1. Static heuristic analysis (fast, free, runs on every file)
    const allFindings = files.flatMap((f) => analyzeFile(f.filePath, f.content));
    const findingsSummary = summarizeFindings(allFindings);
    const healthScore = computeHealthScore(allFindings, { filesIndexed });

    // 2. RAG indexing: chunk + embed + store, keyed by a new session id
    const sessionId = crypto.randomUUID();
    await vectorStore.createSession(sessionId, { repoUrl, indexedAt: new Date().toISOString() });
    for (const file of files) {
      const chunks = chunkFile(file.filePath, file.content);
      await vectorStore.addChunks(sessionId, chunks);
    }

    // 3. LLM architectural summary from a small representative sample
    const sample = files
      .filter((f) => /package\.json|readme|main|index|app|server/i.test(f.filePath))
      .slice(0, 5);
    const fileSamples = sample.length > 0 ? sample : files.slice(0, 5);
    const summary = await summarizeRepo({ fileSamples, fileCount: filesIndexed });

    const stats = await vectorStore.stats(sessionId);

    // Best-effort persistence: only saved when the user is logged in
    // (optionalAuth). A DB hiccup should never block returning the analysis.
    let repositoryId = null;
    if (req.user) {
      try {
        const repoRow = await saveRepositoryAnalysis({
          userId: req.user.sub,
          repoUrl,
          sessionId,
          filesIndexed,
          findingsSummary,
        });
        repositoryId = repoRow.id;
      } catch (dbErr) {
        console.warn('[repo/analyze] Could not persist repository record:', dbErr.message);
      }
    }

    res.json({
      sessionId,
      repositoryId,
      repoUrl,
      totalFilesFound,
      filesIndexed,
      fileTree,
      summary,
      findings: allFindings,
      findingsSummary,
      healthScore,
      ragStats: stats,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Must come before /:sessionId/status so "mine" isn't treated as a sessionId
repoRouter.get('/mine', requireAuth, async (req, res) => {
  try {
    const repos = await listRepositoriesForUser(req.user.sub);
    res.json({ repositories: repos });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

repoRouter.get('/:repositoryId/history', requireAuth, async (req, res) => {
  try {
    const history = await getChatHistory(req.params.repositoryId);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

repoRouter.get('/:sessionId/status', async (req, res) => {
  const { sessionId } = req.params;
  if (!(await vectorStore.hasSession(sessionId))) {
    return res.status(404).json({ error: 'Session not found. Analyze a repo first.' });
  }
  res.json({
    meta: await vectorStore.getMeta(sessionId),
    stats: await vectorStore.stats(sessionId),
  });
});
