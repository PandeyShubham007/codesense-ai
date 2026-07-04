import { describe, it, expect } from 'vitest';
import { embedText, cosineSimilarity } from '../src/services/embeddingService.js';

describe('embeddingService', () => {
  it('produces a normalized vector (unit length)', () => {
    const vector = embedText('function calculateTotal(items) { return items.length; }');
    const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
    expect(magnitude).toBeCloseTo(1, 5);
  });

  it('returns a zero vector for empty input', () => {
    const vector = embedText('');
    expect(vector.every((v) => v === 0)).toBe(true);
  });

  it('gives identical text a cosine similarity of ~1 with itself', () => {
    const text = 'const express = require("express"); const app = express();';
    const a = embedText(text);
    const b = embedText(text);
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 5);
  });

  it('scores texts sharing vocabulary higher than unrelated texts', () => {
    // Note: embedText is a simple bag-of-tokens hash, not a semantic
    // embedding -- it only sees exact token overlap and does not split
    // camelCase identifiers (e.g. "authenticateUser" stays one token, so it
    // would NOT match "authenticate" or "user" separately). This test uses
    // space-separated words to exercise the matching behavior the
    // implementation actually provides.
    const query = embedText('authenticate user password credentials');
    const relevant = embedText('def authenticate(user, password): check user and password credentials');
    const unrelated = embedText('def render(canvas, points): draw canvas and points on screen');

    const relevantScore = cosineSimilarity(query, relevant);
    const unrelatedScore = cosineSimilarity(query, unrelated);

    expect(relevantScore).toBeGreaterThan(unrelatedScore);
    expect(relevantScore).toBeGreaterThan(0);
  });

  it('is deterministic -- same input always produces the same vector', () => {
    const text = 'deterministic embedding test';
    expect(embedText(text)).toEqual(embedText(text));
  });
});
