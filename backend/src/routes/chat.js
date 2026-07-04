import express from 'express';
import { vectorStore } from '../services/vectorStore.js';
import { answerWithContext, streamAnswerWithContext } from '../services/llmService.js';
import { saveChatMessage } from '../db/queries.js';

export const chatRouter = express.Router();

chatRouter.post('/', async (req, res) => {
  const { sessionId, message, repositoryId } = req.body;
  if (!sessionId || !message) {
    return res.status(400).json({ error: 'sessionId and message are required' });
  }
  if (!(await vectorStore.hasSession(sessionId))) {
    return res.status(404).json({ error: 'Unknown session. Analyze a repo first via /api/repo/analyze.' });
  }

  try {
    // Retrieval step: find the most relevant chunks for this question
    const topChunks = await vectorStore.search(sessionId, message, 5);

    // Generation step: ask the LLM to answer using only that context
    const answer = await answerWithContext({ question: message, contextChunks: topChunks });
    const sources = topChunks.map((c) => ({
      filePath: c.filePath,
      startLine: c.startLine,
      endLine: c.endLine,
      score: Number(c.score.toFixed(3)),
    }));

    if (repositoryId) {
      try {
        await saveChatMessage({ repositoryId, role: 'user', content: message });
        await saveChatMessage({ repositoryId, role: 'assistant', content: answer, sources });
      } catch (dbErr) {
        console.warn('[chat] Could not persist chat history:', dbErr.message);
      }
    }

    res.json({ answer, sources });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Streaming variant using Server-Sent Events. Retrieval happens first (fast,
 * local), then tokens are pushed to the client as they arrive from the LLM
 * instead of waiting for the full answer -- the same UX pattern as
 * claude.ai's own chat. Falls back to the same mock word-by-word simulation
 * as the non-streaming route when no API key is configured.
 */
chatRouter.post('/stream', async (req, res) => {
  const { sessionId, message, repositoryId } = req.body;
  if (!sessionId || !message) {
    return res.status(400).json({ error: 'sessionId and message are required' });
  }
  if (!(await vectorStore.hasSession(sessionId))) {
    return res.status(404).json({ error: 'Unknown session. Analyze a repo first via /api/repo/analyze.' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  const send = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const topChunks = await vectorStore.search(sessionId, message, 5);
    const sources = topChunks.map((c) => ({
      filePath: c.filePath,
      startLine: c.startLine,
      endLine: c.endLine,
      score: Number(c.score.toFixed(3)),
    }));

    // Send sources immediately -- the client can render "searching your
    // repo..." then the source chips before the answer even starts streaming.
    send('sources', { sources });

    const fullAnswer = await streamAnswerWithContext(
      { question: message, contextChunks: topChunks },
      (token) => send('token', { token })
    );

    send('done', { answer: fullAnswer });
    res.end();

    if (repositoryId) {
      try {
        await saveChatMessage({ repositoryId, role: 'user', content: message });
        await saveChatMessage({ repositoryId, role: 'assistant', content: fullAnswer, sources });
      } catch (dbErr) {
        console.warn('[chat/stream] Could not persist chat history:', dbErr.message);
      }
    }
  } catch (err) {
    send('error', { error: err.message });
    res.end();
  }
});
