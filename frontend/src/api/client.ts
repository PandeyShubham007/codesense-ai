import type { AnalyzeResponse, ChatSource, AuthResponse, User } from '../types';

const BASE = '/api';

// Simple in-memory token store for this session. Kept out of localStorage
// deliberately -- this is a demo app, and avoiding persisted tokens keeps
// the auth flow simple to reason about. A production app would use
// httpOnly cookies or secure storage instead.
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

function authHeaders(): Record<string, string> {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error || 'Request failed');
  }
  return res.json();
}

// ---------- Auth ----------

export async function signup(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${BASE}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle(res);
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle(res);
}

export async function fetchMe(): Promise<{ user: User }> {
  const res = await fetch(`${BASE}/auth/me`, { headers: authHeaders() });
  return handle(res);
}

// ---------- Repo analysis ----------

export async function analyzeRepo(repoUrl: string): Promise<AnalyzeResponse> {
  const res = await fetch(`${BASE}/repo/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ repoUrl }),
  });
  return handle<AnalyzeResponse>(res);
}

export async function sendChatMessage(
  sessionId: string,
  message: string,
  repositoryId?: string | null
): Promise<{ answer: string; sources: ChatSource[] }> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message, repositoryId: repositoryId || undefined }),
  });
  return handle(res);
}

/**
 * Streams a chat answer via Server-Sent Events. Calls onSources once with
 * the retrieved chunks, then onToken repeatedly as text arrives, then
 * onDone with the full assembled answer. Uses fetch + a manual stream
 * reader (not EventSource) because EventSource can't send a POST body.
 */
export async function streamChatMessage(
  sessionId: string,
  message: string,
  repositoryId: string | null | undefined,
  handlers: {
    onSources?: (sources: ChatSource[]) => void;
    onToken?: (token: string) => void;
    onDone?: (fullAnswer: string) => void;
    onError?: (error: string) => void;
  }
): Promise<void> {
  const res = await fetch(`${BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message, repositoryId: repositoryId || undefined }),
  });

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({ error: 'Stream request failed' }));
    handlers.onError?.(body.error || 'Stream request failed');
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // SSE frames are separated by a blank line; each frame has "event: x\ndata: {...}"
    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';

    for (const frame of frames) {
      const eventMatch = frame.match(/^event: (.+)$/m);
      const dataMatch = frame.match(/^data: (.+)$/m);
      if (!eventMatch || !dataMatch) continue;

      const event = eventMatch[1];
      const data = JSON.parse(dataMatch[1]);

      if (event === 'sources') handlers.onSources?.(data.sources);
      else if (event === 'token') handlers.onToken?.(data.token);
      else if (event === 'done') handlers.onDone?.(data.answer);
      else if (event === 'error') handlers.onError?.(data.error);
    }
  }
}

export async function explainCode(code: string, language?: string): Promise<{ explanation: string }> {
  const res = await fetch(`${BASE}/code/explain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, language }),
  });
  return handle(res);
}

export async function reviewCode(
  code: string,
  language?: string
): Promise<{ llmReview: string; heuristicFindings: unknown[] }> {
  const res = await fetch(`${BASE}/code/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, language }),
  });
  return handle(res);
}

export async function generateBugFix(
  code: string,
  language?: string,
  repositoryId?: string | null
): Promise<{ result: string }> {
  const res = await fetch(`${BASE}/code/bugfix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ code, language, repositoryId: repositoryId || undefined }),
  });
  return handle(res);
}

export async function generateDocs(sessionId: string): Promise<{ readme: string }> {
  const res = await fetch(`${BASE}/docs/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  });
  return handle(res);
}

export async function reviewPullRequest(
  repoUrl: string,
  prNumber: number
): Promise<{ owner: string; repo: string; prNumber: number; review: string; diffLength: number }> {
  const res = await fetch(`${BASE}/pr-review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoUrl, prNumber }),
  });
  return handle(res);
}

export async function checkHealth(): Promise<{
  status: string;
  mockMode: boolean;
  model: string;
  dbReady: boolean;
}> {
  const res = await fetch(`${BASE}/health`);
  return handle(res);
}
