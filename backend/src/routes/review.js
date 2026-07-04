import express from 'express';
import { reviewCode } from '../services/llmService.js';
import { analyzeFile } from '../services/codeAnalysisService.js';

export const reviewRouter = express.Router();

reviewRouter.post('/', async (req, res) => {
  const { code, language, filePath } = req.body;
  if (!code) return res.status(400).json({ error: 'code is required' });

  try {
    const [llmReview, heuristicFindings] = await Promise.all([
      reviewCode({ code, language }),
      Promise.resolve(analyzeFile(filePath || 'snippet', code)),
    ]);
    res.json({ llmReview, heuristicFindings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
