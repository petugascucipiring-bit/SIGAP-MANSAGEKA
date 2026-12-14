'use strict';

const crypto = require('crypto');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const VALID_ROLES = [
  'ADMIN',
  'GURU_MAPEL',
  'WALI_KELAS',
  'GURU_BK',
  'KEPALA_MADRASAH',
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return 'scrypt$' + salt + '$' + derived;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const salt = parts[1];
  const expectedHex = parts[2];
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function verifyConstantTimeString(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(user) {
  const roles = Array.isArray(user.roles) ? user.roles : [];
  const payload = {
    uid: user.id,
    username: user.username,
    roles: roles,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return encodedPayload + '.' + signature;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const encodedPayload = parts[0];
  const signature = parts[1];
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (!payload || !payload.uid || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch (err) {
    return null;
  }
}

function hasAnyRole(user, allowedRoles) {
  if (!user || !Array.isArray(user.roles)) return false;
  return allowedRoles.some(function (r) {
    return user.roles.includes(r);
  });
}

function createAuthMiddleware(db) {
  async function requireAuth(req, res, next) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    }
    const token = header.slice(7).trim();
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Sesi kedaluwarsa atau tidak valid. Silakan masuk ulang.' });
    }
    try {
      const user = await db.findUserById(payload.uid);
      if (!user || !user.is_active) {
        return res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
      }
      req.user = {
        id: user.id,
        username: user.username,
        nip: user.nip || '',
        full_name: user.full_name,
        roles: Array.isArray(user.roles) ? user.roles : [],
        assigned_class_ids: Array.isArray(user.assigned_class_ids) ? user.assigned_class_ids : [],
      };
      next();
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memverifikasi sesi pengguna.' });
    }
  }

  function requireRoles(allowedRoles) {
    return function (req, res, next) {
      if (!req.user) {
        return res.status(401).json({ error: 'Otentikasi diperlukan.' });
      }
      if (!hasAnyRole(req.user, allowedRoles)) {
        return res.status(403).json({
          error: 'Akses ditolak. Peran Anda tidak memiliki izin untuk tindakan ini.',
        });
      }
      next();
    };
  }

  return {
    requireAuth,
    requireRoles,
  };
}

module.exports = {
  VALID_ROLES,
  hashPassword,
  verifyPassword,
  verifyConstantTimeString,
  signToken,
  verifyToken,
  hasAnyRole,
  createAuthMiddleware,
};
