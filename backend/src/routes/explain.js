import express from 'express';
import { explainCode } from '../services/llmService.js';

export const explainRouter = express.Router();

explainRouter.post('/', async (req, res) => {
  const { code, language } = req.body;
  if (!code) return res.status(400).json({ error: 'code is required' });

  try {
    const explanation = await explainCode({ code, language });
    res.json({ explanation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
