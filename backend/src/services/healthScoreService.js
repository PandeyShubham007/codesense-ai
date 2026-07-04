/**
 * Computes a 0-100 repository health score from the heuristic findings that
 * already come out of codeAnalysisService.js. Deliberately simple and
 * transparent (a fixed penalty table) rather than a black-box formula --
 * an interviewer asking "how is this calculated" should get a real answer,
 * not "the AI decided". The LLM is not involved in this score at all.
 */

const SEVERITY_PENALTY = {
  critical: 15,
  high: 8,
  medium: 3,
  low: 1,
};

// A repo with zero findings starts at 100. Penalties are capped per
// category so one runaway finding type (e.g. 40 console.logs) can't single-
// handedly drag the score to 0 -- severity mix matters more than raw count.
const CATEGORY_CAP = {
  critical: 70,
  high: 50,
  medium: 30,
  low: 15,
};

export function computeHealthScore(findings, { filesIndexed = 0 } = {}) {
  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) {
    if (bySeverity[f.severity] !== undefined) bySeverity[f.severity] += 1;
  }

  let securityPenalty = 0;
  let qualityPenalty = 0;

  for (const f of findings) {
    const weight = SEVERITY_PENALTY[f.severity] || 0;
    if (f.type === 'security') securityPenalty += weight;
    else qualityPenalty += weight;
  }

  // Cap total penalty per severity level across both categories combined,
  // proportioned by how many findings fall in each bucket.
  for (const sev of Object.keys(CATEGORY_CAP)) {
    const cap = CATEGORY_CAP[sev];
    const count = bySeverity[sev];
    const rawPenaltyForSeverity = count * SEVERITY_PENALTY[sev];
    if (rawPenaltyForSeverity > cap) {
      // Scale down security/quality penalties proportionally for this severity
      const scale = cap / rawPenaltyForSeverity;
      securityPenalty *= scale;
      qualityPenalty *= scale;
    }
  }

  const securityScore = Math.max(0, Math.round(100 - securityPenalty));
  const qualityScore = Math.max(0, Math.round(100 - qualityPenalty));

  // Overall weights security more heavily than general code smells --
  // a repo can be messy but safe; it should score worse if it's unsafe.
  const overall = Math.round(securityScore * 0.6 + qualityScore * 0.4);

  return {
    overall,
    security: securityScore,
    quality: qualityScore,
    breakdown: {
      totalFindings: findings.length,
      bySeverity,
      filesIndexed,
    },
    grade: gradeFor(overall),
  };
}

function gradeFor(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}
