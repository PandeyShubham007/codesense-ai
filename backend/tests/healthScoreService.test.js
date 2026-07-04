import { describe, it, expect } from 'vitest';
import { computeHealthScore } from '../src/services/healthScoreService.js';

describe('computeHealthScore', () => {
  it('gives a perfect score to a repo with no findings', () => {
    const result = computeHealthScore([], { filesIndexed: 10 });
    expect(result.overall).toBe(100);
    expect(result.security).toBe(100);
    expect(result.quality).toBe(100);
    expect(result.grade).toBe('A');
  });

  it('penalizes security findings more than equivalent quality findings', () => {
    const securityFindings = [{ type: 'security', severity: 'high' }];
    const qualityFindings = [{ type: 'smell', severity: 'high' }];

    const securityResult = computeHealthScore(securityFindings, {});
    const qualityResult = computeHealthScore(qualityFindings, {});

    expect(securityResult.overall).toBeLessThan(qualityResult.overall);
  });

  it('caps penalty per severity so many low-severity findings do not tank the score', () => {
    const manyLowFindings = Array.from({ length: 50 }, () => ({ type: 'smell', severity: 'low' }));
    const result = computeHealthScore(manyLowFindings, {});
    // 50 low findings * 1 point = 50 raw penalty, but capped at 10 for quality
    expect(result.quality).toBeGreaterThanOrEqual(85);
  });

  it('never returns a score below 0 or above 100', () => {
    const extremeFindings = Array.from({ length: 100 }, () => ({ type: 'security', severity: 'critical' }));
    const result = computeHealthScore(extremeFindings, {});
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  it('assigns letter grades consistent with the numeric score', () => {
    expect(computeHealthScore([], {}).grade).toBe('A');
    const badFindings = Array.from({ length: 10 }, () => ({ type: 'security', severity: 'critical' }));
    const badResult = computeHealthScore(badFindings, {});
    expect(['D', 'F']).toContain(badResult.grade);
  });

  it('includes a breakdown with severity counts and file count', () => {
    const findings = [
      { type: 'security', severity: 'critical' },
      { type: 'smell', severity: 'low' },
    ];
    const result = computeHealthScore(findings, { filesIndexed: 5 });
    expect(result.breakdown.totalFindings).toBe(2);
    expect(result.breakdown.bySeverity.critical).toBe(1);
    expect(result.breakdown.bySeverity.low).toBe(1);
    expect(result.breakdown.filesIndexed).toBe(5);
  });
});
