import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { repoRouter } from './routes/repo.js';
import { chatRouter } from './routes/chat.js';
import { explainRouter } from './routes/explain.js';
import { reviewRouter } from './routes/review.js';
import { authRouter } from './routes/auth.js';
import { bugfixRouter } from './routes/bugfix.js';
import { docsRouter } from './routes/docs.js';
import { prReviewRouter } from './routes/prReview.js';

/**
 * Builds the Express app without starting a listener or touching the
 * database. Kept separate from server.js so tests (see tests/*.test.js) can
 * import and exercise the app directly with supertest -- no open port, no
 * real Postgres/Qdrant connection required for route-level tests that mock
 * their dependencies.
 */
export function createApp({ dbState = { ready: false } } = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', mockMode: config.mockMode, model: config.anthropicModel, dbReady: dbState.ready });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/repo', repoRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/code/explain', explainRouter);
  app.use('/api/code/review', reviewRouter);
  app.use('/api/code/bugfix', bugfixRouter);
  app.use('/api/docs', docsRouter);
  app.use('/api/pr-review', prReviewRouter);

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
