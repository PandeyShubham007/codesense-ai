import { pool } from './pool.js';

// ---------- Users ----------

export async function createUser({ email, passwordHash }) {
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     RETURNING id, email, role, created_at`,
    [email, passwordHash]
  );
  return rows[0];
}

export async function findUserByEmail(email) {
  const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return rows[0] || null;
}

export async function findUserById(id) {
  const { rows } = await pool.query(
    `SELECT id, email, role, created_at FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}

// ---------- Repositories ----------

export async function saveRepositoryAnalysis({
  userId,
  repoUrl,
  sessionId,
  filesIndexed,
  findingsSummary,
}) {
  const { rows } = await pool.query(
    `INSERT INTO repositories (user_id, repo_url, session_id, files_indexed, findings_summary)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, repo_url, session_id, files_indexed, created_at`,
    [userId, repoUrl, sessionId, filesIndexed, findingsSummary]
  );
  return rows[0];
}

export async function saveReadme(repositoryId, readmeMarkdown) {
  await pool.query(`UPDATE repositories SET readme_markdown = $1 WHERE id = $2`, [
    readmeMarkdown,
    repositoryId,
  ]);
}

export async function listRepositoriesForUser(userId) {
  const { rows } = await pool.query(
    `SELECT id, repo_url, session_id, files_indexed, findings_summary, created_at
     FROM repositories WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

export async function getRepositoryBySessionId(sessionId) {
  const { rows } = await pool.query(`SELECT * FROM repositories WHERE session_id = $1`, [
    sessionId,
  ]);
  return rows[0] || null;
}

// ---------- Chat history ----------

export async function saveChatMessage({ repositoryId, role, content, sources }) {
  await pool.query(
    `INSERT INTO chat_messages (repository_id, role, content, sources) VALUES ($1, $2, $3, $4)`,
    [repositoryId, role, content, sources ? JSON.stringify(sources) : null]
  );
}

export async function getChatHistory(repositoryId) {
  const { rows } = await pool.query(
    `SELECT role, content, sources, created_at FROM chat_messages
     WHERE repository_id = $1 ORDER BY created_at ASC`,
    [repositoryId]
  );
  return rows;
}

// ---------- Analysis reports (explain / review / bugfix / docs) ----------

export async function saveAnalysisReport({ repositoryId, reportType, inputCode, outputText }) {
  const { rows } = await pool.query(
    `INSERT INTO analysis_reports (repository_id, report_type, input_code, output_text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, report_type, created_at`,
    [repositoryId || null, reportType, inputCode || null, outputText]
  );
  return rows[0];
}
