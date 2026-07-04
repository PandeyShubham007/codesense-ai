import express from 'express';
import { generateDocs } from '../services/llmService.js';
import { vectorStore } from '../services/vectorStore.js';
import { getRepositoryBySessionId, saveReadme } from '../db/queries.js';

export const docsRouter = express.Router();

docsRouter.post('/generate', async (req, res) => {
  const { sessionId } = req.body;
  if (!sessionId) return res.status(400).json({ error: 'sessionId is required' });
  if (!(await vectorStore.hasSession(sessionId))) {
    return res.status(404).json({ error: 'Unknown session. Analyze a repo first.' });
  }

  try {
    const meta = await vectorStore.getMeta(sessionId);
    const stats = await vectorStore.stats(sessionId);
    const fileSamples = await vectorStore.getSampleFiles(sessionId, 5, 1500);

    const readme = await generateDocs({
      fileSamples,
      fileCount: stats.fileCount,
      repoUrl: meta.repoUrl,
    });

    // Best-effort persistence -- doesn't block returning the README if DB is down
    try {
      const repoRow = await getRepositoryBySessionId(sessionId);
      if (repoRow) await saveReadme(repoRow.id, readme);
    } catch (dbErr) {
      console.warn('[docs] Could not persist README:', dbErr.message);
    }

    res.json({ readme });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
