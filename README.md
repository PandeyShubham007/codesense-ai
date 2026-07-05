# CodeSense AI

[![CI](https://github.com/PandeyShubham007/codesense-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/PandeyShubham007/codesense-ai/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org)
[![Tests](https://img.shields.io/badge/tests-61%20passing-brightgreen)](./backend/tests)

A mini AI teammate for developers — analyze GitHub repos, chat with a codebase
using RAG, get instant code explanations, catch code smells / security
issues, auto-generate documentation, and fix bugs — with accounts, saved
history, and a one-command Docker setup.

Built as a demonstration of an AI-powered software engineering assistant:
**AI · RAG · Auth · Persistence · System Design · Backend · DevOps**.

> **Try it without any setup cost:** the app runs fully in "mock mode" with
> zero API key — every feature (repo cloning, RAG retrieval, dashboards,
> health scoring) works end-to-end; only the final LLM-generated text is a
> labeled placeholder until you add an `ANTHROPIC_API_KEY`. See
> [Running it](#running-it) below.

## Table of contents

- [What it does](#what-it-does)
- [Why it's a real system, not a toy wrapper around one API call](#why-its-a-real-system-not-a-toy-wrapper-around-one-api-call)
- [Architecture](#architecture)
- [Running it](#running-it)
- [Running the tests](#running-the-tests)
- [Using Qdrant instead of the in-memory vector store](#using-qdrant-instead-of-the-in-memory-vector-store)
- [Project structure](#project-structure)
- [Notes on scope](#notes-on-scope)

## What it does

| Feature | How |
|---|---|
| Analyze a GitHub repo | Shallow-clones a public repo, walks the file tree, reads source files |
| Detect code smells & security issues | Deterministic regex/heuristic scanner (fast, free) runs on every file before any LLM call |
| Generate documentation | AI Documentation Generator produces a real README.md from the indexed repo, on demand |
| Explain complex code | Paste any snippet, get a plain-English walkthrough |
| Suggest bug fixes | PR-review-style LLM feedback + heuristic findings on a pasted snippet |
| **AI Bug Fix Generator** | Paste broken code, get back the concrete bugs found, the corrected code, and why the fix works |
| Chat with the codebase | Full RAG pipeline: chunk → embed → retrieve top-k → answer grounded in retrieved code, with cited file/line sources |
| **Accounts & history** | JWT auth (signup/login, bcrypt-hashed passwords) — logged-in users get their repo analyses and chat history saved to Postgres |
| **Production vector store** | Swappable in-memory / Qdrant backend behind one shared async interface — set `VECTOR_STORE=qdrant` to use a real vector DB, with automatic fallback to in-memory if Qdrant is unreachable |
| **Repository Health Score** | 0-100 score (+ letter grade) computed transparently from findings severity — no black-box AI scoring, the formula is in the code and tested |
| **Interactive dashboard** | Charts for findings-by-severity and language distribution, built from the same data as the findings list |
| **AI Pull Request Review** | Paste a public repo + PR number, get a structured review (bugs, security, performance, naming, quality score) from the real diff via the GitHub API |
| **Streaming AI responses** | Chat answers stream token-by-token over Server-Sent Events, same UX pattern as claude.ai |
| **Automated tests** | 61 tests (Vitest + Supertest) covering chunking, embeddings, heuristics, auth, health scoring, PR parsing, the in-memory vector store, and API routes end-to-end |
| **One-command local deploy** | `docker compose up` runs Postgres + Qdrant + backend + frontend together |

## Why it's a real system, not a toy wrapper around one API call

1. **Heuristics before LLM calls.** Secret-scanning, `console.log` litter,
   empty catch blocks, long functions — found with regex, instantly and for
   free, before a single token is spent. The LLM is reserved for judgment
   calls a regex can't make.
2. **RAG pipeline with a swappable vector store.** `vectorStore.js` is a
   factory that selects between `memoryVectorStore.js` (zero setup) and
   `qdrantVectorStore.js` (real vector DB) based on `VECTOR_STORE` in env —
   both implement the exact same async interface (`createSession`,
   `addChunks`, `search`, `getMeta`, `hasSession`, `clear`, `stats`,
   `getSampleFiles`), so routes never know which backend is running. If
   Qdrant is configured but unreachable, it logs a warning and falls back to
   the in-memory store automatically instead of crashing.
3. **Swappable embeddings.** Anthropic's API doesn't expose an embeddings
   endpoint (Anthropic's own recommended partner is Voyage AI). Rather than
   silently fake this, `embeddingService.js` implements a transparent,
   dependency-free hashing-vectorizer embedding for the demo, with a comment
   on what a production swap to Voyage/OpenAI embeddings would look like.
   (It's a bag-of-exact-tokens hash, not a semantic embedding — it won't
   match `authenticateUser` against "authenticate" the way a real embedding
   model would. This tradeoff is intentional and documented in the code and
   in the test suite, which tests the real behavior rather than pretending
   it's smarter than it is.)
4. **Mock mode.** With no `ANTHROPIC_API_KEY` set, the whole app still runs
   end-to-end — repo cloning, chunking, embedding, retrieval, auth, and
   persistence all work for real; only the final LLM generation step returns
   clearly-labeled mock text.
5. **Auth and persistence are optional, not load-bearing.** Every core
   feature (analyze, chat, explain, review, bug-fix) works with zero
   database and zero login. Postgres persistence only activates for
   logged-in users, and a Postgres outage degrades gracefully (logged as a
   warning) instead of crashing the server.

## Architecture

```
React + TS frontend  ──HTTP──▶  Express backend
  - Repo input                   /api/auth    signup/login/refresh (bcrypt + JWT)
  - File explorer                /api/repo    clone → heuristics → chunk →
  - Findings view                             embed → vectorStore, saved to
  - Chat (RAG)                                Postgres if logged in
  - Explain/Review/Bug Fix       /api/chat    retrieve + generate, saved to
  - AI Docs Gen                               Postgres if logged in
  - Login/Signup                 /api/code/*  explain, review, bugfix (+persist)
                                  /api/docs    README generation from RAG chunks
                                        │
                                        ▼
                                  PostgreSQL: users, repositories,
                                  chat_messages, analysis_reports
```

**Path to the full target stack** (NestJS / K8s / AWS): the remaining seams
are Redis for caching/queues and deploying the included `docker-compose.yml`
behind an ALB on ECS/EKS with RDS replacing the local Postgres container —
Qdrant and Postgres are already wired in as real services, not stubs.

## Running it

### Option A — Docker (recommended, one command)

Requires Docker + Docker Compose.

```bash
docker compose up --build
```

Starts Postgres, backend (`:4000`), and frontend (`:8080`) together, schema
created automatically. Open **http://localhost:8080**.

Runs in mock mode by default. For real LLM output, create a `.env` file next
to `docker-compose.yml`:
```
ANTHROPIC_API_KEY=sk-ant-...
```
then re-run `docker compose up --build`.

### Option B — Run locally without Docker

Requires Node.js 18+ and (optionally) a running PostgreSQL instance — auth
and history need it, everything else works without it.

**Backend**
```bash
cd backend
cp .env.example .env
npm install
npm start
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, paste a public GitHub repo URL, and explore
**Overview**, **Chat with codebase**, **Explain / Review / Fix**. Sign up in
the sidebar to have your analyses and chats saved.

## Running the tests

```bash
cd backend
npm install
npm test
```

61 tests across 9 files, no external services required (they run in mock
LLM mode and don't touch Postgres/Qdrant/GitHub):

- `chunker.test.js` — line-based chunking, overlap, edge cases
- `embeddingService.test.js` — vector normalization, determinism, and the
  bag-of-tokens matching behavior (including its documented camelCase limitation)
- `codeAnalysisService.test.js` — heuristic scanner: secrets, `eval()`,
  empty catches, false-positive avoidance
- `healthScoreService.test.js` — score bounds, severity weighting, category
  caps, letter grading
- `githubService.test.js` — owner/repo parsing across URL formats (https, ssh, bare slug)
- `authService.test.js` — bcrypt hashing/verification, JWT sign/verify,
  access vs. refresh token separation
- `memoryVectorStore.test.js` — session lifecycle, chunk storage, retrieval ranking
- `api.test.js` — route-level integration tests via Supertest (validation,
  auth guards, status codes, response shapes) against the real Express app
- `prReview.test.js` — PR review route with a mocked GitHub API call
  (deterministic, doesn't hit GitHub's rate limit)

## Using Qdrant instead of the in-memory vector store

```bash
docker compose up qdrant -d   # or run any Qdrant instance
```

Then in `backend/.env`:
```
VECTOR_STORE=qdrant
QDRANT_URL=http://localhost:6333
```

Restart the backend. If Qdrant isn't reachable at startup, it logs a
warning and falls back to the in-memory store automatically — the app never
crashes because of a missing vector DB.

## Project structure

```
codesense-ai/
├── docker-compose.yml          # Postgres + Qdrant + backend + frontend, one command
├── backend/
│   ├── Dockerfile
│   ├── tests/                      # Vitest + Supertest (61 tests)
│   ├── test-support/                # mock Qdrant server used for local dev testing
│   └── src/
│       ├── server.js               # entry point: listens + inits DB
│       ├── app.js                  # Express app factory (imported directly by tests)
│       ├── config.js
│       ├── db/pool.js              # Postgres pool + schema
│       ├── db/queries.js           # data-access functions
│       ├── middleware/auth.js      # requireAuth / optionalAuth / requireRole
│       ├── routes/                 # auth, repo, chat, explain, review, bugfix, docs
│       ├── services/
│       │   ├── authService.js          # bcrypt + JWT
│       │   ├── githubService.js        # clone + read repo files
│       │   ├── codeAnalysisService.js  # heuristic smell/secret scanner
│       │   ├── embeddingService.js     # local hashing-vector embeddings
│       │   ├── vectorStore.js          # backend selector (memory vs Qdrant)
│       │   ├── memoryVectorStore.js    # in-memory RAG store
│       │   ├── qdrantVectorStore.js    # Qdrant-backed RAG store
│       │   └── llmService.js           # Claude API wrapper + mock mode
│       └── utils/chunker.js
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    └── src/
        ├── App.tsx
        ├── components/  # RepoInput, FileExplorer, AnalysisResults,
        │                # ChatPanel, CodeToolsPanel, AuthPanel
        └── api/client.ts
```

## Notes on scope

This covers Priority 1 (auth, Postgres, Docker), a production vector store
(Qdrant) with graceful fallback, automated tests, four Tier-1 roadmap items
(Health Score, Dashboard, AI PR Review, Streaming responses), and two
Priority-2 AI features (Bug Fix Generator, Documentation Generator).
Deliberately **not** included: GitHub OAuth and public deployment (both
need accounts/credentials only you can provide — see below), AWS/K8s,
Redis, multi-LLM support, and most Tier 2+ roadmap items — these need
either your own cloud accounts or significantly more time, and add less to
a resume demo than getting the current features solid, tested, and
honestly documented.

**GitHub OAuth and public deployment**: these need you to register a
GitHub OAuth App and create an account on a hosting provider (Render,
Railway, Fly.io, etc.) — steps only you can complete. Ask and this can be
built/guided next.

## License

MIT — see [LICENSE](./LICENSE).
