/**
 * Cheap, deterministic static heuristics that run BEFORE the LLM is ever
 * called. This mirrors a real-world design: don't spend LLM tokens finding
 * things a regex can find. The LLM is reserved for judgment calls
 * (architecture, readability, "is this actually a bug") that heuristics
 * can't make.
 */

const SECRET_PATTERNS = [
  { name: 'Hardcoded API key/secret', regex: /(api[_-]?key|secret|token)\s*[:=]\s*['"][a-zA-Z0-9_\-]{16,}['"]/i },
  { name: 'AWS Access Key', regex: /AKIA[0-9A-Z]{16}/ },
  { name: 'Private key block', regex: /-----BEGIN (RSA|EC|DSA|OPENSSH) PRIVATE KEY-----/ },
];

const SMELL_CHECKS = [
  { name: 'console.log left in code', regex: /console\.log\(/g, severity: 'low' },
  { name: 'TODO / FIXME comment', regex: /\b(TODO|FIXME)\b/g, severity: 'low' },
  { name: 'Empty catch block', regex: /catch\s*\([^)]*\)\s*{\s*}/g, severity: 'medium' },
  { name: 'Use of eval()', regex: /\beval\s*\(/g, severity: 'high' },
  { name: '== instead of ===', regex: /[^=!]==[^=]/g, severity: 'low' },
];

export function analyzeFile(filePath, content) {
  const findings = [];
  const lines = content.split('\n');

  // Secret scanning
  for (const pattern of SECRET_PATTERNS) {
    lines.forEach((line, i) => {
      if (pattern.regex.test(line)) {
        findings.push({
          type: 'security',
          rule: pattern.name,
          severity: 'critical',
          filePath,
          line: i + 1,
          snippet: line.trim().slice(0, 120),
        });
      }
    });
  }

  // Smell scanning
  for (const check of SMELL_CHECKS) {
    const matches = content.match(check.regex);
    if (matches) {
      findings.push({
        type: 'smell',
        rule: check.name,
        severity: check.severity,
        filePath,
        occurrences: matches.length,
      });
    }
  }

  // Long function heuristic: count lines between consecutive function-like
  // declarations (works loosely across JS/TS/Python/Java-ish syntax).
  const fnStartRegex = /(function\s+\w+\s*\(|=>\s*{|def\s+\w+\s*\(|\w+\s*\([^)]*\)\s*{)/;
  let fnStart = -1;
  lines.forEach((line, i) => {
    if (fnStartRegex.test(line)) {
      if (fnStart !== -1 && i - fnStart > 60) {
        findings.push({
          type: 'smell',
          rule: 'Long function (>60 lines)',
          severity: 'medium',
          filePath,
          line: fnStart + 1,
        });
      }
      fnStart = i;
    }
  });

  return findings;
}

export function summarizeFindings(allFindings) {
  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of allFindings) {
    bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
  }
  return { total: allFindings.length, bySeverity };
}
