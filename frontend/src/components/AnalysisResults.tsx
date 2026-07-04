import { useState } from 'react';
import type { AnalyzeResponse } from '../types';
import { generateDocs } from '../api/client';
import { HealthScoreCard } from './HealthScoreCard';
import { DashboardCharts } from './DashboardCharts';

interface Props {
  data: AnalyzeResponse;
}

export function AnalysisResults({ data }: Props) {
  const { summary, findings, findingsSummary, healthScore, ragStats, filesIndexed, totalFilesFound, sessionId, fileTree } = data;
  const [readme, setReadme] = useState('');
  const [loadingReadme, setLoadingReadme] = useState(false);
  const [readmeError, setReadmeError] = useState('');

  const handleGenerateReadme = async () => {
    setLoadingReadme(true);
    setReadmeError('');
    try {
      const { readme: generated } = await generateDocs(sessionId);
      setReadme(generated);
    } catch (err) {
      setReadmeError((err as Error).message);
    } finally {
      setLoadingReadme(false);
    }
  };

  return (
    <div>
      {healthScore && (
        <div style={{ marginBottom: 16 }}>
          <HealthScoreCard healthScore={healthScore} />
        </div>
      )}

      <div className="stats-row">
        <div className="stat">
          <div className="value">{filesIndexed}/{totalFilesFound}</div>
          <div className="label">Files indexed</div>
        </div>
        <div className="stat">
          <div className="value">{ragStats.chunkCount}</div>
          <div className="label">RAG chunks</div>
        </div>
        <div className="stat">
          <div className="value">{findingsSummary.total}</div>
          <div className="label">Findings</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: findingsSummary.bySeverity.critical ? '#E5534B' : undefined }}>
            {findingsSummary.bySeverity.critical || 0}
          </div>
          <div className="label">Critical</div>
        </div>
      </div>

      <p className="section-label">Dashboard</p>
      <div style={{ marginBottom: 20 }}>
        <DashboardCharts findingsSummary={findingsSummary} fileTree={fileTree} />
      </div>

      <p className="section-label">Architecture summary</p>
      <div className="card">
        <pre>{summary}</pre>
      </div>

      <p className="section-label">Code smells &amp; security findings</p>
      <div className="card">
        {findings.length === 0 && <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>No findings — clean scan.</p>}
        {findings.map((f, i) => (
          <div className="finding" key={i}>
            <span className={`severity-dot severity-${f.severity}`} />
            <div>
              <div>
                <strong>{f.rule}</strong>{' '}
                {f.occurrences ? <span className="finding-meta">×{f.occurrences}</span> : null}
              </div>
              <div className="finding-meta">
                {f.filePath}{f.line ? `:${f.line}` : ''}
              </div>
              {f.snippet && <div className="finding-meta">{f.snippet}</div>}
            </div>
          </div>
        ))}
      </div>

      <p className="section-label">AI documentation generator</p>
      <div className="card">
        {!readme && (
          <>
            <p style={{ color: 'var(--text-dim)', fontSize: 13, marginBottom: 12 }}>
              Generate a README.md from the indexed files.
            </p>
            <button className="primary" onClick={handleGenerateReadme} disabled={loadingReadme}>
              {loadingReadme ? <span className="spinner" /> : 'Generate README.md'}
            </button>
            {readmeError && <div className="error-banner" style={{ marginTop: 10 }}>{readmeError}</div>}
          </>
        )}
        {readme && <pre>{readme}</pre>}
      </div>
    </div>
  );
}
