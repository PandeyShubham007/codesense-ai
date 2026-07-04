import { verifyAccessToken } from '../services/authService.js';

/**
 * Requires a valid JWT in the Authorization header. Attaches the decoded
 * payload to req.user. Use on any route that needs to know "who is this".
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing access token' });
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired access token' });
  }
}

/**
 * Like requireAuth, but doesn't fail if there's no token -- just leaves
 * req.user undefined. Useful for routes that work for both guests and
 * logged-in users (e.g. repo analysis is usable without an account, but
 * gets saved to history only when logged in).
 */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (token) {
    try {
      req.user = verifyAccessToken(token);
    } catch {
      // ignore invalid token in optional mode
    }
  }
  next();
}

/**
 * Role-based access control. Use after requireAuth.
 * Example: router.delete('/admin/users/:id', requireAuth, requireRole('admin'), handler)
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
