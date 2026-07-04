import express from 'express';
import { generateBugFix } from '../services/llmService.js';
import { optionalAuth } from '../middleware/auth.js';
import { saveAnalysisReport } from '../db/queries.js';

export const bugfixRouter = express.Router();

bugfixRouter.post('/', optionalAuth, async (req, res) => {
  const { code, language, repositoryId } = req.body;
  if (!code) return res.status(400).json({ error: 'code is required' });

  try {
    const result = await generateBugFix({ code, language });

    // Persist the report if we have a DB-backed repository context. This is
    // best-effort: a DB hiccup shouldn't block returning the AI result.
    try {
      await saveAnalysisReport({
        repositoryId: repositoryId || null,
        reportType: 'bugfix',
        inputCode: code,
        outputText: result,
      });
    } catch (dbErr) {
      console.warn('[bugfix] Could not persist report:', dbErr.message);
    }

    res.json({ result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
