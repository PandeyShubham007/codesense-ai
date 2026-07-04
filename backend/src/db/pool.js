import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
});

pool.on('error', (err) => {
  console.error('[Postgres] Unexpected error on idle client', err);
});

/**
 * Creates all tables if they don't exist yet. Called once on server startup.
 * Kept as plain SQL (no ORM) so the schema is easy to read end-to-end for
 * anyone reviewing the project.
 */
export async function initSchema() {
  // gen_random_uuid() needs pgcrypto (or PG 13+'s built-in uuid support via pgcrypto)
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS repositories (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      repo_url TEXT NOT NULL,
      session_id UUID NOT NULL,
      files_indexed INT NOT NULL DEFAULT 0,
      findings_summary JSONB,
      readme_markdown TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      repository_id UUID REFERENCES repositories(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      sources JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS analysis_reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      repository_id UUID REFERENCES repositories(id) ON DELETE CASCADE,
      report_type TEXT NOT NULL, -- 'explain' | 'review' | 'bugfix' | 'docs'
      input_code TEXT,
      output_text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  console.log('[Postgres] Schema ready.');
}
