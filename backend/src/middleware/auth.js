const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Accepts a valid bearer token or access-token cookie.
 * A stale cookie does not override a newer bearer token.
 */
const bearerToken = (req) => {
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7) : null;
};

const readAccessToken = (req) => {
  const candidates = [bearerToken(req), req.cookies?.accessToken].filter(Boolean);
  let lastError = null;
  for (const token of candidates) {
    try {
      return { decoded: jwt.verify(token, process.env.JWT_SECRET) };
    } catch (error) {
      lastError = error;
    }
  }
  return { error: lastError };
};

const protect = async (req, res, next) => {
  try {
    const { decoded, error } = readAccessToken(req);

    if (!decoded) {
      if (!error) {
        return res.status(401).json({ message: 'No autorizado. Token requerido.' });
      }
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Token expirado.', code: 'TOKEN_EXPIRED' });
      }
      return res.status(401).json({ message: 'Token inválido.' });
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Usuario no encontrado o inactivo.' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido.' });
  }
};

/**
 * Middleware: protect + admin role required.
 */
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ message: 'Acceso denegado. Solo administradores.' });
};

/**
 * Middleware: optionally attach user if token present in cookie or Authorization header (non-blocking).
 */
const optionalAuth = async (req, res, next) => {
  try {
    const { decoded } = readAccessToken(req);
    if (!decoded) return next();

    const user = await User.findById(decoded.id).select('-password');
    if (user && user.isActive) req.user = user;
  } catch {
    // token invalid/expired - continue as guest
  }
  next();
};

module.exports = { protect, adminOnly, optionalAuth };
