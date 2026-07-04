import express from 'express';
import { fetchPRDiff, parseOwnerRepo } from '../services/githubService.js';
import { reviewPullRequest } from '../services/llmService.js';
import { saveAnalysisReport } from '../db/queries.js';

export const prReviewRouter = express.Router();

prReviewRouter.post('/', async (req, res) => {
  const { repoUrl, prNumber } = req.body;
  if (!repoUrl || !prNumber) {
    return res.status(400).json({ error: 'repoUrl and prNumber are required' });
  }

  try {
    const { owner, repo } = parseOwnerRepo(repoUrl);
    const diff = await fetchPRDiff(owner, repo, prNumber);
    const review = await reviewPullRequest({ diff });

    try {
      await saveAnalysisReport({
        repositoryId: null,
        reportType: 'pr-review',
        inputCode: `${owner}/${repo}#${prNumber}`,
        outputText: review,
      });
    } catch (dbErr) {
      console.warn('[pr-review] Could not persist report:', dbErr.message);
    }

    res.json({ owner, repo, prNumber, review, diffLength: diff.length });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
