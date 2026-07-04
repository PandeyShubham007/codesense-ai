import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/services/authService.js';

const testUser = { id: 'user-123', email: 'test@example.com', role: 'user' };

describe('password hashing', () => {
  it('hashes a password to something other than the plaintext', async () => {
    const hash = await hashPassword('correct-horse-battery-staple');
    expect(hash).not.toBe('correct-horse-battery-staple');
    expect(hash.length).toBeGreaterThan(20);
  });

  it('verifies a correct password against its hash', async () => {
    const hash = await hashPassword('my-secret-password');
    expect(await verifyPassword('my-secret-password', hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('my-secret-password');
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('produces a different hash each time (random salt)', async () => {
    const hash1 = await hashPassword('same-password');
    const hash2 = await hashPassword('same-password');
    expect(hash1).not.toBe(hash2);
  });
});

describe('JWT tokens', () => {
  it('signs an access token that verifies back to the same user id and role', () => {
    const token = signAccessToken(testUser);
    const payload = verifyAccessToken(token);

    expect(payload.sub).toBe(testUser.id);
    expect(payload.email).toBe(testUser.email);
    expect(payload.role).toBe(testUser.role);
  });

  it('signs a refresh token marked with type "refresh"', () => {
    const token = signRefreshToken(testUser);
    const payload = verifyRefreshToken(token);

    expect(payload.sub).toBe(testUser.id);
    expect(payload.type).toBe('refresh');
  });

  it('rejects a tampered token', () => {
    const token = signAccessToken(testUser);
    const tampered = token.slice(0, -2) + 'xx';
    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  it('does not accept a refresh token as an access token (different secrets)', () => {
    const refreshToken = signRefreshToken(testUser);
    expect(() => verifyAccessToken(refreshToken)).toThrow();
  });
});
