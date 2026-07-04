import type { HealthScore } from '../types';

interface Props {
  healthScore: HealthScore;
}

const GRADE_COLOR: Record<string, string> = {
  A: 'var(--teal)',
  B: 'var(--teal)',
  C: 'var(--amber)',
  D: '#E58B4B',
  F: 'var(--red)',
};

export function HealthScoreCard({ healthScore }: Props) {
  const { overall, security, quality, grade, breakdown } = healthScore;
  const color = GRADE_COLOR[grade] || 'var(--amber)';

  // Simple ring gauge drawn as SVG -- avoids pulling in a chart lib for one shape
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (overall / 100) * circumference;

  return (
    <div className="card" style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: 100, height: 100, flexShrink: 0 }}>
        <svg width="100" height="100" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--border)" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color }}>
            {overall}
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-dim)' }}>
            /100
          </span>
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>Repository Health</span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              fontWeight: 700,
              color,
              border: `1px solid ${color}`,
              borderRadius: 4,
              padding: '1px 8px',
            }}
          >
            Grade {grade}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 20, fontSize: 13 }}>
          <div>
            <div style={{ color: 'var(--text-dim)', fontSize: 11, textTransform: 'uppercase' }}>Security</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{security}/100</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-dim)', fontSize: 11, textTransform: 'uppercase' }}>Code Quality</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{quality}/100</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-dim)', fontSize: 11, textTransform: 'uppercase' }}>Findings</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{breakdown.totalFindings}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
