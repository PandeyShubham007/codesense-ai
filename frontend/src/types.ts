export interface Finding {
  type: 'security' | 'smell';
  rule: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  filePath: string;
  line?: number;
  occurrences?: number;
  snippet?: string;
}

export interface FindingsSummary {
  total: number;
  bySeverity: Record<string, number>;
}

export interface RagStats {
  fileCount: number;
  chunkCount: number;
}

export interface HealthScore {
  overall: number;
  security: number;
  quality: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  breakdown: {
    totalFindings: number;
    bySeverity: Record<string, number>;
    filesIndexed: number;
  };
}

export interface AnalyzeResponse {
  sessionId: string;
  repositoryId: string | null;
  repoUrl: string;
  totalFilesFound: number;
  filesIndexed: number;
  fileTree: string[];
  summary: string;
  findings: Finding[];
  findingsSummary: FindingsSummary;
  healthScore: HealthScore;
  ragStats: RagStats;
}

export interface ChatSource {
  filePath: string;
  startLine: number;
  endLine: number;
  score: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}

export interface User {
  id: string;
  email: string;
  role: 'user' | 'admin';
  created_at: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}
