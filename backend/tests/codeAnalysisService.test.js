import { describe, it, expect } from 'vitest';
import { analyzeFile, summarizeFindings } from '../src/services/codeAnalysisService.js';

describe('analyzeFile', () => {
  it('flags a hardcoded API key as a critical security finding', () => {
    const code = `const config = { apiKey: "sk-abcdefghijklmnop1234567890" };`;
    const findings = analyzeFile('config.js', code);

    const secretFinding = findings.find((f) => f.rule === 'Hardcoded API key/secret');
    expect(secretFinding).toBeDefined();
    expect(secretFinding.severity).toBe('critical');
  });

  it('flags console.log usage as a low-severity smell', () => {
    const code = `function debug() {\n  console.log("here");\n}`;
    const findings = analyzeFile('debug.js', code);

    const finding = findings.find((f) => f.rule === 'console.log left in code');
    expect(finding).toBeDefined();
    expect(finding.severity).toBe('low');
    expect(finding.occurrences).toBe(1);
  });

  it('flags eval() usage as high severity', () => {
    const code = `function run(input) { return eval(input); }`;
    const findings = analyzeFile('run.js', code);

    const finding = findings.find((f) => f.rule === 'Use of eval()');
    expect(finding).toBeDefined();
    expect(finding.severity).toBe('high');
  });

  it('flags empty catch blocks', () => {
    const code = `try {\n  risky();\n} catch (e) {}`;
    const findings = analyzeFile('try.js', code);

    expect(findings.some((f) => f.rule === 'Empty catch block')).toBe(true);
  });

  it('returns no findings for clean code', () => {
    const code = `function add(a, b) {\n  return a + b;\n}`;
    const findings = analyzeFile('clean.js', code);
    expect(findings).toEqual([]);
  });

  it('does not false-positive on strict equality (===)', () => {
    const code = `if (a === b) { doThing(); }`;
    const findings = analyzeFile('strict.js', code);
    expect(findings.some((f) => f.rule === '== instead of ===')).toBe(false);
  });
});

describe('summarizeFindings', () => {
  it('tallies findings by severity', () => {
    const findings = [
      { severity: 'critical' },
      { severity: 'critical' },
      { severity: 'low' },
      { severity: 'medium' },
    ];
    const summary = summarizeFindings(findings);

    expect(summary.total).toBe(4);
    expect(summary.bySeverity.critical).toBe(2);
    expect(summary.bySeverity.low).toBe(1);
    expect(summary.bySeverity.medium).toBe(1);
    expect(summary.bySeverity.high).toBe(0);
  });

  it('handles an empty findings list', () => {
    const summary = summarizeFindings([]);
    expect(summary.total).toBe(0);
  });
});
