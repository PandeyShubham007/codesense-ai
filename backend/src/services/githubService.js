import simpleGit from 'simple-git';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { config } from '../config.js';

const CODE_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.go', '.rb', '.php',
  '.c', '.cpp', '.h', '.hpp', '.cs', '.rs', '.kt', '.swift', '.md', '.json',
]);

const IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', 'vendor', 'venv',
  '__pycache__', '.venv', 'target', 'coverage',
]);

/**
 * Fetches a pull request's diff via the public GitHub REST API. Works for
 * any public repo/PR with no authentication -- GitHub's unauthenticated
 * rate limit (60 req/hour per IP) is plenty for demo use. A production
 * version would add a GITHUB_TOKEN (already read in config.js) to raise
 * that limit and support private repos.
 */
export async function fetchPRDiff(owner, repo, prNumber) {
  const url = `https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`;
  const headers = {
    Accept: 'application/vnd.github.v3.diff',
    'User-Agent': 'CodeSense-AI',
  };
  if (config.githubToken) headers.Authorization = `token ${config.githubToken}`;

  const res = await fetch(url, { headers });
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`PR #${prNumber} not found on ${owner}/${repo} (or it's a private repo)`);
    }
    if (res.status === 403) {
      throw new Error('GitHub API rate limit exceeded. Try again later or add a GITHUB_TOKEN.');
    }
    throw new Error(`GitHub API error: ${res.status} ${res.statusText}`);
  }

  const diff = await res.text();
  return diff;
}

/**
 * Shallow-clones a public GitHub repo into a temp directory and returns
 * a flat list of readable source files (path + content), capped by
 * config.maxFilesToIndex / config.maxFileChars so indexing stays fast
 * and cheap for a demo.
 */
export async function cloneAndReadRepo(repoUrl) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'codesense-'));
  const git = simpleGit();

  try {
    await git.clone(repoUrl, tmpDir, ['--depth', '1']);
  } catch (err) {
    await fs.rm(tmpDir, { recursive: true, force: true });
    throw new Error(`Failed to clone repo: ${err.message}`);
  }

  const files = [];
  await walk(tmpDir, tmpDir, files);

  const limited = files.slice(0, config.maxFilesToIndex);

  const withContent = [];
  for (const relPath of limited) {
    try {
      const fullPath = path.join(tmpDir, relPath);
      const raw = await fs.readFile(fullPath, 'utf-8');
      withContent.push({
        filePath: relPath,
        content: raw.slice(0, config.maxFileChars),
        truncated: raw.length > config.maxFileChars,
      });
    } catch {
      // binary or unreadable file -- skip
    }
  }

  await fs.rm(tmpDir, { recursive: true, force: true });

  return {
    fileTree: files,
    files: withContent,
    totalFilesFound: files.length,
    filesIndexed: withContent.length,
  };
}

async function walk(rootDir, currentDir, results) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await walk(rootDir, fullPath, results);
    } else {
      const ext = path.extname(entry.name);
      if (CODE_EXTENSIONS.has(ext)) {
        results.push(path.relative(rootDir, fullPath));
      }
    }
  }
}

/** Parses "owner/repo" or a full GitHub URL into { owner, repo }. */
export function parseOwnerRepo(repoUrlOrSlug) {
  let cleaned = repoUrlOrSlug.trim().replace(/\.git$/, '').replace(/\/$/, '');
  // Normalize SSH-style "git@github.com:owner/repo" to "github.com/owner/repo"
  // so the single regex below handles both URL styles uniformly.
  if (cleaned.startsWith('git@')) {
    cleaned = cleaned.replace('git@', '').replace(':', '/');
  }
  const match = cleaned.match(/(?:github\.com\/)?([^/]+)\/([^/]+)$/);
  if (!match) throw new Error(`Could not parse owner/repo from: ${repoUrlOrSlug}`);
  return { owner: match[1], repo: match[2] };
}
