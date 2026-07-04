import { describe, it, expect } from 'vitest';
import { parseOwnerRepo } from '../src/services/githubService.js';

describe('parseOwnerRepo', () => {
  it('parses a full https URL', () => {
    expect(parseOwnerRepo('https://github.com/facebook/react')).toEqual({
      owner: 'facebook',
      repo: 'react',
    });
  });

  it('parses a URL with a trailing .git', () => {
    expect(parseOwnerRepo('https://github.com/facebook/react.git')).toEqual({
      owner: 'facebook',
      repo: 'react',
    });
  });

  it('parses a URL with a trailing slash', () => {
    expect(parseOwnerRepo('https://github.com/facebook/react/')).toEqual({
      owner: 'facebook',
      repo: 'react',
    });
  });

  it('parses a bare owner/repo slug', () => {
    expect(parseOwnerRepo('facebook/react')).toEqual({ owner: 'facebook', repo: 'react' });
  });

  it('parses an ssh-style URL', () => {
    expect(parseOwnerRepo('git@github.com:facebook/react.git')).toEqual({
      owner: 'facebook',
      repo: 'react',
    });
  });

  it('throws on unparseable input', () => {
    expect(() => parseOwnerRepo('not a url at all')).toThrow();
  });
});
