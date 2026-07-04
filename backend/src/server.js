import { config } from './config.js';
import { initSchema } from './db/pool.js';
import { createApp } from './app.js';

const dbState = { ready: false };
const app = createApp({ dbState });

app.listen(config.port, () => {
  console.log(`CodeSense AI backend listening on http://localhost:${config.port}`);
});

// DB is optional for the core RAG/analysis features (they run fully in
// memory). Auth, history, and saved reports need it. We try to connect and
// create tables at startup, but a failure here doesn't crash the server --
// it just means auth/persistence routes will error until Postgres is up.
initSchema()
  .then(() => {
    dbState.ready = true;
    console.log('[CodeSense AI] Connected to Postgres, schema ready.');
  })
  .catch((err) => {
    console.warn(
      '[CodeSense AI] Postgres not available -- auth & history features disabled. ' +
        'Core repo analysis / RAG / chat / explain / review still work fully.\n' +
        `Reason: ${err.message}`
    );
  });
