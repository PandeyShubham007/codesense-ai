import { useEffect, useState } from 'react';
import { RepoInput } from './components/RepoInput';
import { FileExplorer } from './components/FileExplorer';
import { AnalysisResults } from './components/AnalysisResults';
import { ChatPanel } from './components/ChatPanel';
import { CodeToolsPanel } from './components/CodeToolsPanel';
import { AuthPanel } from './components/AuthPanel';
import { PRReviewPanel } from './components/PRReviewPanel';
import { analyzeRepo, checkHealth, setAccessToken } from './api/client';
import type { AnalyzeResponse, User } from './types';

type Tab = 'overview' | 'chat' | 'tools' | 'pr-review';

export default function App() {
  const [data, setData] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [health, setHealth] = useState<{ mockMode: boolean; model: string; dbReady: boolean } | null>(null);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    checkHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  const handleAnalyze = async (repoUrl: string) => {
    setLoading(true);
    setError('');
    try {
      const result = await analyzeRepo(repoUrl);
      setData(result);
      setTab('overview');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setAccessToken(null);
    setUser(null);
  };

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark">{'>_'}</span>
          <span className="brand-name">CodeSense AI</span>
          <span className="brand-tag">// mini AI teammate for developers</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {health && (
            <span className={`mode-badge ${health.mockMode ? 'mock' : 'live'}`}>
              {health.mockMode ? 'Mock mode' : `Live · ${health.model}`}
            </span>
          )}
          {health && (
            <span className={`mode-badge ${health.dbReady ? 'live' : 'mock'}`}>
              {health.dbReady ? 'DB connected' : 'DB offline'}
            </span>
          )}
          {user ? (
            <span style={{ fontSize: 13, color: 'var(--text-dim)', display: 'flex', gap: 8, alignItems: 'center' }}>
              {user.email}
              <button className="secondary" onClick={handleLogout}>Log out</button>
            </span>
          ) : null}
        </div>
      </header>

      <div className="main">
        <aside className="sidebar">
          <RepoInput onAnalyze={handleAnalyze} loading={loading} />
          {error && <div className="error-banner">{error}</div>}
          {data && <FileExplorer fileTree={data.fileTree} />}
          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p className="section-label">Or, use tools standalone</p>
            <button className="secondary" style={{ width: '100%' }} onClick={() => setTab('tools')}>
              Explain / review / fix a snippet
            </button>
            <button className="secondary" style={{ width: '100%' }} onClick={() => setTab('pr-review')}>
              Review a pull request
            </button>
          </div>

          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
            {user ? (
              <p style={{ fontSize: 13, color: 'var(--text-dim)' }}>
                Logged in as <strong style={{ color: 'var(--text)' }}>{user.email}</strong>. Your repo
                analyses and chats are being saved.
              </p>
            ) : (
              <AuthPanel onAuth={setUser} />
            )}
          </div>
        </aside>

        <main className="content">
          {!data && tab !== 'tools' && tab !== 'pr-review' && (
            <div className="empty-state">
              <span className="glyph">{'{ }'}</span>
              <p>Analyze a public GitHub repo to get started,<br />or jump straight to the tools on the left.</p>
            </div>
          )}

          {(data || tab === 'tools' || tab === 'pr-review') && (
            <>
              <div className="tabs">
                {data && (
                  <>
                    <div className={`tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
                      Overview
                    </div>
                    <div className={`tab ${tab === 'chat' ? 'active' : ''}`} onClick={() => setTab('chat')}>
                      Chat with codebase
                    </div>
                  </>
                )}
                <div className={`tab ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')}>
                  Explain / Review / Fix
                </div>
                <div className={`tab ${tab === 'pr-review' ? 'active' : ''}`} onClick={() => setTab('pr-review')}>
                  PR Review
                </div>
              </div>

              {tab === 'overview' && data && <AnalysisResults data={data} />}
              {tab === 'chat' && data && <ChatPanel sessionId={data.sessionId} repositoryId={data.repositoryId} />}
              {tab === 'tools' && <CodeToolsPanel />}
              {tab === 'pr-review' && <PRReviewPanel />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
