import { useState, FormEvent } from 'react';

interface Props {
  onAnalyze: (repoUrl: string) => void;
  loading: boolean;
}

export function RepoInput({ onAnalyze, loading }: Props) {
  const [repoUrl, setRepoUrl] = useState('https://github.com/expressjs/express');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (repoUrl.trim()) onAnalyze(repoUrl.trim());
  };

  return (
    <form className="repo-form" onSubmit={handleSubmit}>
      <p className="section-label">Repository</p>
      <input
        value={repoUrl}
        onChange={(e) => setRepoUrl(e.target.value)}
        placeholder="https://github.com/owner/repo"
        disabled={loading}
      />
      <button className="primary" type="submit" disabled={loading}>
        {loading ? <span className="spinner" /> : 'Analyze repository'}
      </button>
    </form>
  );
}
