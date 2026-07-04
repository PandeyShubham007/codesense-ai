import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import type { FindingsSummary } from '../types';

interface Props {
  findingsSummary: FindingsSummary;
  fileTree: string[];
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: '#E5534B',
  high: '#E58B4B',
  medium: '#E3B341',
  low: '#7C8794',
};

const LANGUAGE_COLORS = ['#E3B341', '#3FB68B', '#E58B4B', '#7C8794', '#E5534B', '#5C7CFA', '#B57EDC'];

const EXT_TO_LANGUAGE: Record<string, string> = {
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.ts': 'TypeScript', '.tsx': 'TypeScript',
  '.py': 'Python', '.java': 'Java', '.go': 'Go', '.rb': 'Ruby', '.php': 'PHP',
  '.c': 'C', '.cpp': 'C++', '.h': 'C/C++ Header', '.hpp': 'C++ Header',
  '.cs': 'C#', '.rs': 'Rust', '.kt': 'Kotlin', '.swift': 'Swift',
  '.md': 'Markdown', '.json': 'JSON',
};

function languageDistribution(fileTree: string[]) {
  const counts = new Map<string, number>();
  for (const file of fileTree) {
    const ext = file.slice(file.lastIndexOf('.'));
    const lang = EXT_TO_LANGUAGE[ext] || 'Other';
    counts.set(lang, (counts.get(lang) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function DashboardCharts({ findingsSummary, fileTree }: Props) {
  const severityData = Object.entries(findingsSummary.bySeverity)
    .filter(([, count]) => count > 0)
    .map(([severity, count]) => ({ severity, count }));

  const languageData = languageDistribution(fileTree);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <div className="card">
        <p className="section-label">Findings by severity</p>
        {severityData.length === 0 ? (
          <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>No findings to chart — clean scan.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={severityData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="severity" stroke="var(--text-dim)" fontSize={12} />
              <YAxis stroke="var(--text-dim)" fontSize={12} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: 'var(--panel-raised)', border: '1px solid var(--border)', fontSize: 12 }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {severityData.map((entry, i) => (
                  <Cell key={i} fill={SEVERITY_COLORS[entry.severity] || 'var(--amber)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <p className="section-label">Language distribution</p>
        {languageData.length === 0 ? (
          <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>No files indexed.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={languageData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={(entry) => entry.name}>
                {languageData.map((_, i) => (
                  <Cell key={i} fill={LANGUAGE_COLORS[i % LANGUAGE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: 'var(--panel-raised)', border: '1px solid var(--border)', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
