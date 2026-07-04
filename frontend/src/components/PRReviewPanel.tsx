import { useState, FormEvent } from 'react';
import { reviewPullRequest } from '../api/client';

export function PRReviewPanel() {
  const [repoUrl, setRepoUrl] = useState('https://github.com/sindresorhus/pify');
  const [prNumber, setPrNumber] = useState('');
  const [result, setResult] = useState<{ review: string; owner: string; repo: string; prNumber: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim() || !prNumber.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await reviewPullRequest(repoUrl.trim(), Number(prNumber));
      setResult(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <p className="section-label">AI Pull Request Review</p>
      <p style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 14 }}>
        Paste any public GitHub repo and a PR number — Claude reviews the diff for bugs, security issues,
        performance, and naming, and gives it a quality score.
      </p>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        <input
          style={{ flex: 2, minWidth: 220, background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--text)', padding: '10px 12px', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 13 }}
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
        />
        <input
          style={{ flex: 1, minWidth: 100, background: 'var(--panel)', border: '1px solid var(--border)', color: 'var(--text)', padding: '10px 12px', borderRadius: 6, fontFamily: 'var(--font-mono)', fontSize: 13 }}
          value={prNumber}
          onChange={(e) => setPrNumber(e.target.value)}
          placeholder="PR # (e.g. 42)"
          type="number"
        />
        <button className="primary" type="submit" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Review PR'}
        </button>
      </form>

      {error && <div className="error-banner">{error}</div>}

      {result && (
        <div className="card">
          <p className="finding-meta" style={{ marginBottom: 10 }}>
            {result.owner}/{result.repo} #{result.prNumber}
          </p>
          <pre>{result.review}</pre>
        </div>
      )}
    </div>
  );
}
