import 'dotenv/config';

const hasKey = Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim().length > 0);

export const config = {
  port: process.env.PORT || 4000,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
  githubToken: process.env.GITHUB_TOKEN || '',
  maxFilesToIndex: Number(process.env.MAX_FILES_TO_INDEX || 60),
  maxFileChars: Number(process.env.MAX_FILE_CHARS || 20000),
  // Mock mode auto-activates when no API key is present, so the app is
  // demoable out of the box. Real mode kicks in the moment a key is added.
  mockMode: !hasKey,

  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://codesense:codesense@localhost:5432/codesense',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-access-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-only-change-me-refresh-secret',

  // 'memory' (default, zero setup) or 'qdrant' (production-shaped vector DB).
  // Falls back to memory automatically if Qdrant can't be reached.
  vectorStoreBackend: (process.env.VECTOR_STORE || 'memory').toLowerCase(),
  qdrantUrl: process.env.QDRANT_URL || 'http://localhost:6333',
};

if (config.mockMode) {
  console.log('[CodeSense AI] No ANTHROPIC_API_KEY found -> running in MOCK MODE (canned LLM responses).');
} else {
  console.log(`[CodeSense AI] Running in LIVE MODE with model ${config.anthropicModel}.`);
}
