import { useState } from 'react';
import { explainCode, reviewCode, generateBugFix } from '../api/client';

export function CodeToolsPanel() {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [mode, setMode] = useState<'explain' | 'review' | 'bugfix'>('explain');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    setResult('');
    try {
      if (mode === 'explain') {
        const { explanation } = await explainCode(code, language);
        setResult(explanation);
      } else if (mode === 'bugfix') {
        const { result: bugFixResult } = await generateBugFix(code, language);
        setResult(bugFixResult);
      } else {
        const { llmReview, heuristicFindings } = await reviewCode(code, language);
        const heuristicText =
          heuristicFindings.length > 0
            ? `\n\n---\nHeuristic scan also caught ${heuristicFindings.length} pattern(s) instantly (no LLM call needed).`
            : '';
        setResult(llmReview + heuristicText);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const buttonLabel = {
    explain: 'Explain this code',
    review: 'Review this code',
    bugfix: 'Find & fix bugs',
  }[mode];

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          className="secondary"
          style={mode === 'explain' ? { borderColor: 'var(--amber)', color: 'var(--amber)' } : {}}
          onClick={() => setMode('explain')}
        >
          Explain code
        </button>
        <button
          className="secondary"
          style={mode === 'review' ? { borderColor: 'var(--amber)', color: 'var(--amber)' } : {}}
          onClick={() => setMode('review')}
        >
          Review / suggest fixes
        </button>
        <button
          className="secondary"
          style={mode === 'bugfix' ? { borderColor: 'var(--amber)', color: 'var(--amber)' } : {}}
          onClick={() => setMode('bugfix')}
        >
          AI Bug Fix
        </button>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          style={{ marginLeft: 'auto', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 10px', fontFamily: 'var(--font-mono)', fontSize: 12 }}
        >
          <option value="javascript">JavaScript</option>
          <option value="typescript">TypeScript</option>
          <option value="python">Python</option>
          <option value="java">Java</option>
          <option value="cpp">C++</option>
          <option value="go">Go</option>
        </select>
      </div>

      <textarea
        className="code-input"
        placeholder="Paste a function or code snippet here…"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />

      <div style={{ marginTop: 10, marginBottom: 18 }}>
        <button className="primary" onClick={run} disabled={loading || !code.trim()}>
          {loading ? <span className="spinner" /> : buttonLabel}
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {result && (
        <div className="card">
          <pre>{result}</pre>
        </div>
      )}
    </div>
  );
}
