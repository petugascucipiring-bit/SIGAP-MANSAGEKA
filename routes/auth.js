'use strict';

const express = require('express');
const {
  VALID_ROLES,
  hashPassword,
  verifyPassword,
  verifyConstantTimeString,
  signToken,
} = require('../middleware/auth');
const { toPublicSettings } = require('../utils/logoHelper');

function sanitizeRoles(input) {
  if (!Array.isArray(input)) return [];
  const unique = [];
  input.forEach(function (r) {
    const code = String(r || '').trim().toUpperCase();
    if (VALID_ROLES.includes(code) && !unique.includes(code)) {
      unique.push(code);
    }
  });
  return unique;
}

function hasDeletedPiketRole(input) {
  return Array.isArray(input) && input.some((r) => String(r || '').trim().toUpperCase() === 'GURU_PIKET');
}

async function resolveAssignedClassIds(db, roles, rawClassIds) {
  const canUseClasses =
    (roles.includes('GURU_MAPEL') || roles.includes('GURU_BK')) &&
    !roles.includes('ADMIN') &&
    !roles.includes('KEPALA_MADRASAH');
  if (!canUseClasses) {
    return [];
  }
  if (!Array.isArray(rawClassIds) || rawClassIds.length === 0) {
    return [];
  }
  const classes = await db.listClasses();
  const validSet = new Set(classes.map((c) => Number(c.id)));
  const unique = [];
  rawClassIds.forEach(function (id) {
    const num = Number(id);
    if (Number.isInteger(num) && validSet.has(num) && !unique.includes(num)) {
      unique.push(num);
    }
  });
  return unique;
}

async function resolveAssignedSubjectIds(db, roles, rawSubjectIds) {
  const canUseSubjects = roles.includes('GURU_MAPEL') && !roles.includes('ADMIN');
  if (!canUseSubjects) {
    return [];
  }
  if (!Array.isArray(rawSubjectIds) || rawSubjectIds.length === 0) {
    return [];
  }
  const subjects = await db.listSubjects();
  const validSet = new Set(subjects.map((s) => Number(s.id)));
  const unique = [];
  rawSubjectIds.forEach(function (id) {
    const num = Number(id);
    if (Number.isInteger(num) && validSet.has(num) && !unique.includes(num)) {
      unique.push(num);
    }
  });
  return unique;
}

function createAuthRouter(db, authMiddleware) {
  const router = express.Router();

  router.get('/auth/status', async function (req, res) {
    try {
      const adminCount = await db.countAdmins();
      const envAdminPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
      const settings = await db.getSettings();
      return res.json({
        needsSetup: adminCount === 0 && envAdminPass.length === 0,
        dbMode: db.mode,
        settings: toPublicSettings(settings),
      });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memeriksa status sistem.' });
    }
  });

  router.post('/auth/bootstrap-admin', async function (req, res) {
    try {
      const adminCount = await db.countAdmins();
      const envAdminPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
      if (adminCount > 0 || envAdminPass.length > 0) {
        return res.status(403).json({
          error: 'Akun Administrator sudah diaktifkan. Silakan masuk melalui form login.',
        });
      }

      const username = String(req.body.username || '').trim();
      const fullName = String(req.body.full_name || '').trim();
      const password = String(req.body.password || '');

      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
        return res.status(400).json({
          error: 'Username/NIP harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
        });
      }
      if (fullName.length < 3 || fullName.length > 120) {
        return res.status(400).json({ error: 'Nama lengkap minimal 3 karakter.' });
      }
      if (password.length < 8) {
        return res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
      }

      const user = await db.createUser({
        username,
        nip: username,
        full_name: fullName,
        roles: ['ADMIN'],
        password_hash: hashPassword(password),
      });

      const token = signToken(user);
      const settings = await db.getSettings();
      return res.status(201).json({
        token,
        user: {
          id: user.id,
          username: user.username,
          nip: user.nip || '',
          full_name: user.full_name,
          roles: user.roles,
        },
        settings: toPublicSettings(settings),
      });
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Username sudah terdaftar.' });
      }
      return res.status(500).json({ error: 'Gagal mengaktifkan akun Administrator.' });
    }
  });

  router.post('/auth/login', async function (req, res) {
    try {
      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '');
      if (!username || !password) {
        return res.status(400).json({ error: 'Username/NIP dan kata sandi wajib diisi.' });
      }

      const envAdminPass = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
      if (
        envAdminPass.length > 0 &&
        username.toLowerCase() === 'admin' &&
        verifyConstantTimeString(password, envAdminPass)
      ) {
        let adminUser = await db.findUserByUsername('admin');
        if (!adminUser) {
          adminUser = await db.createUser({
            username: 'admin',
            nip: 'ADMIN',
            full_name: 'Administrator SIGAP MANSAGEKA',
            roles: ['ADMIN'],
            password_hash: hashPassword(envAdminPass),
          });
        }
        const token = signToken(adminUser);
        const settings = await db.getSettings();
        return res.json({
          token,
          user: {
            id: adminUser.id,
            username: adminUser.username,
            nip: adminUser.nip || '',
            full_name: adminUser.full_name,
            roles: adminUser.roles,
            assigned_class_ids: adminUser.assigned_class_ids || [],
          },
          settings: toPublicSettings(settings),
        });
      }

      const user = await db.findUserByUsername(username);
      if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Username/NIP atau kata sandi tidak sesuai.' });
      }

      const token = signToken(user);
      const settings = await db.getSettings();
      return res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          nip: user.nip || '',
          full_name: user.full_name,
          email: user.email || '',
          phone: user.phone || '',
          roles: user.roles || [],
          assigned_class_ids: user.assigned_class_ids || [],
          assigned_subject_ids: user.assigned_subject_ids || [],
        },
        settings: toPublicSettings(settings),
      });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memproses autentikasi.' });
    }
  });

  router.get('/auth/me', authMiddleware.requireAuth, async function (req, res) {
    const settings = await db.getSettings();
    const fresh = await db.findUserById(req.user.id);
    return res.json({
      user: fresh
        ? {
            id: fresh.id,
            username: fresh.username,
            nip: fresh.nip || '',
            full_name: fresh.full_name,
            email: fresh.email || '',
            phone: fresh.phone || '',
            roles: fresh.roles || [],
            assigned_class_ids: fresh.assigned_class_ids || [],
            assigned_subject_ids: fresh.assigned_subject_ids || [],
          }
        : req.user,
      settings: toPublicSettings(settings),
      dbMode: db.mode,
    });
  });

  router.patch('/auth/profile', authMiddleware.requireAuth, async function (req, res) {
    try {
      const existing = await db.findUserById(req.user.id);
      if (!existing) {
        return res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      }
      const updates = {};
      if (req.body.full_name !== undefined) {
        const fn = String(req.body.full_name || '').trim();
        if (fn.length < 3 || fn.length > 120) {
          return res.status(400).json({ error: 'Nama lengkap harus 3–120 karakter.' });
        }
        updates.full_name = fn;
      }
      if (req.body.nip !== undefined) updates.nip = String(req.body.nip || '').trim().slice(0, 40);
      if (req.body.email !== undefined) updates.email = String(req.body.email || '').trim().slice(0, 120);
      if (req.body.phone !== undefined) updates.phone = String(req.body.phone || '').trim().slice(0, 32);

      const newPass = String(req.body.new_password || '');
      if (newPass.length > 0) {
        const curPass = String(req.body.current_password || '');
        if (!curPass || !verifyPassword(curPass, existing.password_hash)) {
          return res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
        }
        if (newPass.length < 8) {
          return res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
        }
        updates.password_hash = hashPassword(newPass);
      }

      const updated = await db.updateUser(req.user.id, updates);
      return res.json({
        user: {
          id: updated.id,
          username: updated.username,
          nip: updated.nip || '',
          full_name: updated.full_name,
          email: updated.email || '',
          phone: updated.phone || '',
          roles: updated.roles || [],
          assigned_class_ids: updated.assigned_class_ids || [],
          assigned_subject_ids: updated.assigned_subject_ids || [],
        },
      });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memperbarui profil akun.' });
    }
  });

  router.get(
    '/users',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const users = await db.listUsers();
        return res.json({ users });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
      }
    }
  );

  router.post(
    '/users',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const username = String(req.body.username || '').trim();
        const nip = String(req.body.nip || '').trim();
        const fullName = String(req.body.full_name || '').trim();
        const email = String(req.body.email || '').trim();
        const phone = String(req.body.phone || '').trim();
        if (hasDeletedPiketRole(req.body.roles)) {
          return res.status(400).json({ error: 'Peran Guru Piket telah dihapus dari sistem.' });
        }
        const roles = sanitizeRoles(req.body.roles);
        const password = String(req.body.password || '');

        if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
          return res.status(400).json({
            error: 'Username/NIP harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
          });
        }
        if (fullName.length < 3 || fullName.length > 120) {
          return res.status(400).json({ error: 'Nama lengkap minimal 3 karakter.' });
        }
        if (roles.length === 0) {
          return res.status(400).json({ error: 'Pilih minimal satu peran untuk pengguna.' });
        }
        if (roles.includes('ADMIN') && roles.length > 1) {
          return res.status(400).json({
            error: 'Administrator bersifat independen dan tidak dapat digabung dengan peran lain.',
          });
        }
        if (password.length < 8) {
          return res.status(400).json({ error: 'Kata sandi minimal 8 karakter.' });
        }

        const assignedClassIds = await resolveAssignedClassIds(db, roles, req.body.assigned_class_ids);
        const assignedSubjectIds = await resolveAssignedSubjectIds(db, roles, req.body.assigned_subject_ids);

        const created = await db.createUser({
          username,
          nip,
          full_name: fullName,
          email,
          phone,
          roles,
          assigned_class_ids: assignedClassIds,
          assigned_subject_ids: assignedSubjectIds,
          password_hash: hashPassword(password),
        });
        return res.status(201).json({
          user: {
            id: created.id,
            username: created.username,
            nip: created.nip,
            full_name: created.full_name,
            email: created.email,
            phone: created.phone,
            roles: created.roles,
            assigned_class_ids: created.assigned_class_ids || [],
            assigned_subject_ids: created.assigned_subject_ids || [],
            is_active: created.is_active,
          },
        });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Username sudah terdaftar.' });
        }
        return res.status(500).json({ error: 'Gagal membuat akun pengguna.' });
      }
    }
  );

  router.patch(
    '/users/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: 'ID pengguna tidak valid.' });
        }
        const existingUser = await db.findUserById(userId);
        if (!existingUser) {
          return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        }

        const updates = {};
        if (req.body.full_name !== undefined) updates.full_name = String(req.body.full_name).trim();
        if (req.body.nip !== undefined) updates.nip = String(req.body.nip).trim();
        if (req.body.email !== undefined) updates.email = String(req.body.email).trim();
        if (req.body.phone !== undefined) updates.phone = String(req.body.phone).trim();

        let effectiveRoles = existingUser.roles || [];
        if (req.body.roles !== undefined) {
          if (hasDeletedPiketRole(req.body.roles)) {
            return res.status(400).json({ error: 'Peran Guru Piket telah dihapus dari sistem.' });
          }
          const roles = sanitizeRoles(req.body.roles);
          if (roles.length === 0) {
            return res.status(400).json({ error: 'Minimal satu peran wajib dipilih.' });
          }
          if (roles.includes('ADMIN') && roles.length > 1) {
            return res.status(400).json({
              error: 'Administrator bersifat independen dan tidak dapat digabung dengan peran lain.',
            });
          }
          if (roles.includes('ADMIN')) {
            const [classes, assignments] = await Promise.all([
              db.listClasses(),
              db.listTeachingAssignments({ teacherId: userId }),
            ]);
            if (classes.some((c) => Number(c.homeroom_teacher_id) === userId)) {
              return res.status(400).json({
                error: 'Lepas penugasan Wali Kelas pengguna ini terlebih dahulu sebelum menjadikannya Administrator.',
              });
            }
            if (assignments.length > 0) {
              return res.status(400).json({
                error: 'Hapus jadwal mengajar pengguna ini terlebih dahulu sebelum menjadikannya Administrator.',
              });
            }
          }
          updates.roles = roles;
          effectiveRoles = roles;
        }

        if (req.body.assigned_class_ids !== undefined || req.body.roles !== undefined) {
          const rawClassInput =
            req.body.assigned_class_ids !== undefined
              ? req.body.assigned_class_ids
              : existingUser.assigned_class_ids || [];
          updates.assigned_class_ids = await resolveAssignedClassIds(db, effectiveRoles, rawClassInput);
        }

        if (req.body.assigned_subject_ids !== undefined || req.body.roles !== undefined) {
          const rawSubjectInput =
            req.body.assigned_subject_ids !== undefined
              ? req.body.assigned_subject_ids
              : existingUser.assigned_subject_ids || [];
          updates.assigned_subject_ids = await resolveAssignedSubjectIds(db, effectiveRoles, rawSubjectInput);
        }

        if (req.body.is_active !== undefined) {
          if (userId === req.user.id && !req.body.is_active) {
            return res.status(400).json({ error: 'Tidak dapat menonaktifkan akun Anda sendiri.' });
          }
          updates.is_active = Boolean(req.body.is_active);
        }
        if (req.body.password && String(req.body.password).length > 0) {
          if (String(req.body.password).length < 8) {
            return res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter.' });
          }
          updates.password_hash = hashPassword(String(req.body.password));
        }

        const updated = await db.updateUser(userId, updates);
        if (!updated) {
          return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        }
        return res.json({
          user: {
            id: updated.id,
            username: updated.username,
            nip: updated.nip,
            full_name: updated.full_name,
            roles: updated.roles,
            assigned_class_ids: updated.assigned_class_ids || [],
            assigned_subject_ids: updated.assigned_subject_ids || [],
            is_active: updated.is_active,
          },
        });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memperbarui pengguna.' });
      }
    }
  );

  router.post(
    '/users/:id/reset-password',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: 'ID pengguna tidak valid.' });
        }
        const existingUser = await db.findUserById(userId);
        if (!existingUser) {
          return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        }

        const newPassword = String(req.body.new_password || '');
        if (newPassword.length < 8 || newPassword.length > 128) {
          return res.status(400).json({ error: 'Kata sandi baru harus 8–128 karakter.' });
        }
        if (req.body.confirm_password !== undefined && String(req.body.confirm_password) !== newPassword) {
          return res.status(400).json({ error: 'Konfirmasi kata sandi baru tidak cocok.' });
        }

        const updated = await db.updateUser(userId, {
          password_hash: hashPassword(newPassword),
        });
        if (!updated) {
          return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        }
        return res.json({
          success: true,
          user: {
            id: updated.id,
            username: updated.username,
            full_name: updated.full_name,
            roles: updated.roles || [],
          },
        });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mereset kata sandi pengguna.' });
      }
    }
  );

  router.delete(
    '/users/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
          return res.status(400).json({ error: 'ID pengguna tidak valid.' });
        }
        if (userId === req.user.id) {
          return res.status(400).json({ error: 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif.' });
        }
        const deleted = await db.deleteUser(userId);
        if (!deleted) {
          return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
        }
        return res.json({ success: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus pengguna.' });
      }
    }
  );

  return router;
}

module.exports = createAuthRouter;
