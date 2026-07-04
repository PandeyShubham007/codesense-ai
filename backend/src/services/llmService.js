import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';

const client = config.mockMode ? null : new Anthropic({ apiKey: config.anthropicApiKey });

async function callClaude(systemPrompt, userPrompt, maxTokens = 1024) {
  const response = await client.messages.create({
    model: config.anthropicModel,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });
  return response.content.map((block) => (block.type === 'text' ? block.text : '')).join('\n');
}

// ---------- Mock responses (used when no ANTHROPIC_API_KEY is set) ----------

const MOCK = {
  explain: (code) =>
    `**[MOCK MODE — add ANTHROPIC_API_KEY for real analysis]**\n\n` +
    `This snippet (${code.split('\n').length} lines) appears to define logic that processes input and returns a result. ` +
    `In live mode, Claude would walk through control flow, name key variables/functions, flag edge cases, and note time/space complexity.`,

  review: () =>
    `**[MOCK MODE]** Sample PR review:\n\n` +
    `- Consider adding input validation before using external data.\n` +
    `- Extract the repeated block into a helper function to reduce duplication.\n` +
    `- Add a unit test covering the empty-input case.\n` +
    `- Naming: prefer descriptive names over single letters for anything beyond a loop index.`,

  chat: (question) =>
    `**[MOCK MODE]** You asked: "${question}"\n\n` +
    `In live mode, this answer would be grounded in the actual retrieved chunks from your repo (shown below as sources), ` +
    `with Claude synthesizing an answer that cites the specific files/lines it used.`,

  repoSummary: (fileCount) =>
    `**[MOCK MODE]** This repository contains ${fileCount} indexed source files. In live mode, Claude would read a sample ` +
    `of the most central files (entry points, config, largest modules) and produce a short architectural summary: ` +
    `what the project does, its main components, and how they fit together.`,

  bugFix: (code) =>
    `**[MOCK MODE — add ANTHROPIC_API_KEY for real analysis]**\n\n` +
    `In live mode, Claude would scan this ${code.split('\n').length}-line snippet for concrete bugs ` +
    `(assignment vs. comparison, off-by-one errors, null dereferences, unclosed resources, etc.), ` +
    `then return the corrected code plus a plain-English explanation of exactly what was wrong and why the fix works.`,

  docs: (fileCount) =>
    `# Project Documentation (MOCK MODE)\n\n` +
    `In live mode, Claude would generate a full README.md here based on the ${fileCount} indexed files: ` +
    `project purpose, setup instructions, folder structure, key modules, and usage examples — ` +
    `ready to save directly as your repo's README.`,

  prReview: (diffLength) =>
    `**[MOCK MODE — add ANTHROPIC_API_KEY for real analysis]**\n\n` +
    `## Summary\nThis PR changes approximately ${diffLength} characters of diff. In live mode, Claude would ` +
    `read the full diff and produce:\n\n` +
    `## Bugs\n- (specific bugs found in the changed lines)\n\n` +
    `## Security\n- (any security concerns in the diff)\n\n` +
    `## Performance\n- (inefficiencies introduced or fixed)\n\n` +
    `## Naming & Style\n- (naming/readability suggestions)\n\n` +
    `## Code Quality Score: 8/10 (example)`,
};

// ---------- Public API ----------

export async function explainCode({ code, language }) {
  if (config.mockMode) return MOCK.explain(code);
  const system = 'You are a senior software engineer explaining code clearly and concisely to another engineer. Be specific, mention complexity and edge cases where relevant.';
  const user = `Explain this ${language || ''} code:\n\n\`\`\`\n${code}\n\`\`\``;
  return callClaude(system, user);
}

export async function reviewCode({ code, language }) {
  if (config.mockMode) return MOCK.review();
  const system = 'You are reviewing a pull request as a senior engineer. Give specific, actionable feedback: bugs, edge cases, style, and one concrete suggestion per issue. Be concise, use a bullet list.';
  const user = `Review this ${language || ''} code as if it were a PR diff:\n\n\`\`\`\n${code}\n\`\`\``;
  return callClaude(system, user);
}

export async function answerWithContext({ question, contextChunks }) {
  if (config.mockMode) return MOCK.chat(question);
  const context = contextChunks
    .map((c) => `File: ${c.filePath} (lines ${c.startLine}-${c.endLine})\n${c.text}`)
    .join('\n\n---\n\n');
  const system =
    'You are a codebase assistant. Answer the question using ONLY the provided code context. ' +
    'If the context is insufficient, say so plainly. Cite file paths when relevant.';
  const user = `Context:\n\n${context}\n\n---\n\nQuestion: ${question}`;
  return callClaude(system, user, 1024);
}

/**
 * Streaming variant of answerWithContext. Calls onToken(textChunk) as
 * tokens arrive so the caller (an SSE route) can forward them to the client
 * immediately instead of waiting for the full response.
 *
 * Mock mode simulates the same word-by-word arrival pattern over the canned
 * response, so the frontend's streaming UI can be built and demoed without
 * needing a real API key -- the only difference live mode adds is that the
 * words are real model output instead of a fixed string.
 */
export async function streamAnswerWithContext({ question, contextChunks }, onToken) {
  if (config.mockMode) {
    const text = MOCK.chat(question);
    const words = text.split(' ');
    for (const word of words) {
      onToken(word + ' ');
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    return text;
  }

  const context = contextChunks
    .map((c) => `File: ${c.filePath} (lines ${c.startLine}-${c.endLine})\n${c.text}`)
    .join('\n\n---\n\n');
  const system =
    'You are a codebase assistant. Answer the question using ONLY the provided code context. ' +
    'If the context is insufficient, say so plainly. Cite file paths when relevant.';
  const user = `Context:\n\n${context}\n\n---\n\nQuestion: ${question}`;

  const stream = client.messages.stream({
    model: config.anthropicModel,
    max_tokens: 1024,
    system,
    messages: [{ role: 'user', content: user }],
  });

  let fullText = '';
  stream.on('text', (textDelta) => {
    fullText += textDelta;
    onToken(textDelta);
  });

  await stream.finalMessage();
  return fullText;
}

export async function generateBugFix({ code, language }) {
  if (config.mockMode) return MOCK.bugFix(code);
  const system =
    'You are an expert debugger. Find concrete, real bugs in the given code (not style preferences). ' +
    'Respond in this exact format:\n\n' +
    '## Bugs Found\n- (one bullet per bug, quote the exact line)\n\n' +
    '## Fixed Code\n```\n(the full corrected code)\n```\n\n' +
    '## Why This Fixes It\n(short explanation per bug)';
  const user = `Find and fix the bugs in this ${language || ''} code:\n\n\`\`\`\n${code}\n\`\`\``;
  return callClaude(system, user, 1500);
}

export async function generateDocs({ fileSamples, fileCount, repoUrl }) {
  if (config.mockMode) return MOCK.docs(fileCount);
  const sample = fileSamples
    .map((f) => `File: ${f.filePath}\n${f.content.slice(0, 1500)}`)
    .join('\n\n---\n\n');
  const system =
    'You are a senior engineer writing a README.md for a repository, based on representative source files. ' +
    'Produce clean Markdown with sections: Overview, Features, Project Structure, Setup, Usage. Be concise and concrete.';
  const user = `Repository: ${repoUrl}\nTotal files: ${fileCount}\n\nRepresentative files:\n\n${sample}\n\nWrite the README.md.`;
  return callClaude(system, user, 1500);
}

export async function reviewPullRequest({ diff }) {
  if (config.mockMode) return MOCK.prReview(diff.length);

  // Diffs can be huge; cap what we send to keep cost/latency predictable.
  // A production version would chunk large diffs and review file-by-file.
  const truncated = diff.slice(0, 15000);
  const system =
    'You are a senior engineer reviewing a GitHub pull request diff. Structure your response with these ' +
    'exact Markdown headers: ## Bugs, ## Security, ## Performance, ## Naming & Style, ## Code Quality Score ' +
    '(a single X/10 line). Be specific -- quote the changed line when flagging an issue. If a section has ' +
    'nothing to flag, write "No issues found." under it rather than omitting it.';
  const user = `Review this pull request diff:\n\n${truncated}${diff.length > 15000 ? '\n\n[diff truncated for length]' : ''}`;
  return callClaude(system, user, 1500);
}

export async function summarizeRepo({ fileSamples, fileCount }) {
  if (config.mockMode) return MOCK.repoSummary(fileCount);
  const sample = fileSamples
    .map((f) => `File: ${f.filePath}\n${f.content.slice(0, 1500)}`)
    .join('\n\n---\n\n');
  const system = 'You are a senior engineer producing a short onboarding summary of an unfamiliar codebase for a new team member.';
  const user = `Here are representative files from a repository with ${fileCount} total files:\n\n${sample}\n\nWrite a concise architectural summary (what it does, key components, notable patterns).`;
  return callClaude(system, user, 800);
}
