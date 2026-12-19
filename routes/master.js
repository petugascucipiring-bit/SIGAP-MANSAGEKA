'use strict';

const express = require('express');
const ExcelJS = require('exceljs');
const { VALID_ROLES, hashPassword } = require('../middleware/auth');
const {
  parseValidatedLogoUpload,
  parseValidatedFaviconUpload,
  decodeStoredLogo,
  decodeStoredFavicon,
  toPublicSettings,
} = require('../utils/logoHelper');

const VALID_GRADES = ['X', 'XI', 'XII'];
const GRADE_RANK = { X: 1, XI: 2, XII: 3 };
const VALID_DAYS = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'FLEKSIBEL'];
const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
const MAX_IMPORT_ROWS = 1000;

const ROLE_ALIAS_MAP = {
  ADMIN: 'ADMIN',
  ADMINISTRATOR: 'ADMIN',
  GURU_MAPEL: 'GURU_MAPEL',
  GURUMAPEL: 'GURU_MAPEL',
  GURU_MATA_PELAJARAN: 'GURU_MAPEL',
  WALI_KELAS: 'WALI_KELAS',
  WALIKELAS: 'WALI_KELAS',
  GURU_BK: 'GURU_BK',
  GURUBK: 'GURU_BK',
  BK: 'GURU_BK',
  GURU_BIMBINGAN_KONSELING: 'GURU_BK',
  KEPALA_MADRASAH: 'KEPALA_MADRASAH',
  KEPALAMADRASAH: 'KEPALA_MADRASAH',
  KEPMAD: 'KEPALA_MADRASAH',
};

function normalizeHeaderKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function cellToString(cell) {
  if (!cell || cell.value === null || cell.value === undefined) return '';
  const v = cell.value;
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return String(v).trim();
  if (v instanceof Date) {
    return (
      v.getFullYear() +
      '-' +
      String(v.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(v.getDate()).padStart(2, '0')
    );
  }
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) {
      return v.richText.map((part) => part.text || '').join('').trim();
    }
    if (v.text !== undefined) return String(v.text).trim();
    if (v.result !== undefined && v.result !== null) return String(v.result).trim();
  }
  return String(v).trim();
}

function cellToTimeString(cell) {
  if (!cell || cell.value === null || cell.value === undefined) return null;
  const v = cell.value;
  if (v instanceof Date) {
    return (
      String(v.getUTCHours()).padStart(2, '0') +
      ':' +
      String(v.getUTCMinutes()).padStart(2, '0') +
      ':00'
    );
  }
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const totalMinutes = Math.round(v * 24 * 60);
    const hh = Math.floor(totalMinutes / 60) % 24;
    const mm = totalMinutes % 60;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':00';
  }
  const s = cellToString(cell);
  if (!s) return null;
  const match = s.match(/^(\d{1,2})[:.](\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = Number(match[3] || 0);
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}

function parseExcelBufferFromBase64(rawBase64) {
  if (typeof rawBase64 !== 'string' || !rawBase64.trim()) {
    return { error: 'File Excel belum dipilih atau kosong.' };
  }
  let cleaned = rawBase64.trim();
  const prefixIdx = cleaned.indexOf('base64,');
  if (prefixIdx !== -1) {
    cleaned = cleaned.slice(prefixIdx + 7);
  }
  cleaned = cleaned.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    return { error: 'Format file Excel tidak valid.' };
  }
  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.length < 4 || buffer.length > MAX_IMPORT_BYTES) {
    return { error: 'Ukuran file Excel maksimal 4 MB.' };
  }
  // XLSX adalah arsip ZIP (PK..)
  const isZip =
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) || (buffer[2] === 0x05 && buffer[3] === 0x06));
  if (!isZip) {
    return { error: 'File harus berformat Excel (.xlsx) yang valid.' };
  }
  return { buffer };
}

async function readWorkbookRows(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    return { error: 'Sheet pertama Excel kosong atau tidak memiliki baris data.' };
  }
  const headerRow = sheet.getRow(1);
  const colHeaders = {};
  headerRow.eachCell({ includeEmpty: false }, function (cell, colNumber) {
    const key = normalizeHeaderKey(cellToString(cell));
    if (key) colHeaders[colNumber] = key;
  });
  if (Object.keys(colHeaders).length === 0) {
    return { error: 'Baris header (baris ke-1) pada file Excel tidak ditemukan.' };
  }
  const rows = [];
  const limit = Math.min(sheet.rowCount, MAX_IMPORT_ROWS + 1);
  for (let r = 2; r <= limit; r++) {
    const row = sheet.getRow(r);
    const obj = { _rowNumber: r };
    let hasValue = false;
    Object.keys(colHeaders).forEach(function (colIdx) {
      const cell = row.getCell(Number(colIdx));
      const str = cellToString(cell);
      if (str !== '') hasValue = true;
      obj[colHeaders[colIdx]] = str;
      obj['_cell_' + colHeaders[colIdx]] = cell;
    });
    if (hasValue) rows.push(obj);
  }
  if (rows.length === 0) {
    return { error: 'Tidak ada baris data yang dapat diimpor dari sheet Excel.' };
  }
  return { rows, truncated: sheet.rowCount > MAX_IMPORT_ROWS + 1 };
}

function pickField(row, keys) {
  for (let i = 0; i < keys.length; i++) {
    const val = row[keys[i]];
    if (val !== undefined && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function parseRolesCell(raw) {
  if (!raw) return [];
  const parts = String(raw)
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const result = [];
  parts.forEach(function (p) {
    const norm = p.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    const mapped = ROLE_ALIAS_MAP[norm] || (VALID_ROLES.includes(norm) ? norm : null);
    if (mapped && !result.includes(mapped)) {
      result.push(mapped);
    }
  });
  return result;
}

function createMasterRouter(db, authMiddleware) {
  const router = express.Router();

  router.get('/settings', authMiddleware.requireAuth, async function (req, res) {
    try {
      const settings = await db.getSettings();
      return res.json({ settings: toPublicSettings(settings) });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat pengaturan aplikasi.' });
    }
  });

  // Sajikan logo instansi (Kemenag / Madrasah) dan favicon secara aman sebagai gambar biner tervalidasi
  router.get('/settings/logo/:type', async function (req, res) {
    try {
      const type = String(req.params.type || '').toLowerCase();
      if (type !== 'kemenag' && type !== 'madrasah' && type !== 'favicon') {
        return res.status(404).end();
      }
      const settings = await db.getSettings();
      const decoded =
        type === 'favicon'
          ? decodeStoredFavicon(settings.favicon_data)
          : decodeStoredLogo(type === 'kemenag' ? settings.logo_kemenag : settings.logo_madrasah);
      if (!decoded) {
        return res.status(404).end();
      }
      res.setHeader('Content-Type', decoded.mime);
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(decoded.buffer);
    } catch (err) {
      return res.status(500).end();
    }
  });

  router.patch(
    '/settings',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const wT = Number(req.body.weight_tugas ?? 30);
        const wU = Number(req.body.weight_uh ?? 30);
        const wTs = Number(req.body.weight_uts ?? 20);
        const wAs = Number(req.body.weight_uas ?? 20);
        if ([wT, wU, wTs, wAs].some((w) => !Number.isFinite(w) || w < 0 || w > 100)) {
          return res.status(400).json({ error: 'Setiap bobot penilaian harus bernilai antara 0 sampai 100.' });
        }
        if (Math.abs(wT + wU + wTs + wAs - 100) > 0.01) {
          return res.status(400).json({ error: 'Total bobot Tugas + UH + UTS + UAS harus tepat 100%.' });
        }
        const safePayload = {
          school_name: req.body.school_name,
          school_address: req.body.school_address,
          active_academic_year: req.body.active_academic_year,
          active_semester: req.body.active_semester,
          headmaster_name: req.body.headmaster_name,
          headmaster_nip: req.body.headmaster_nip,
          kakemenag_name: req.body.kakemenag_name,
          kakemenag_nip: req.body.kakemenag_nip,
          weight_tugas: wT,
          weight_uh: wU,
          weight_uts: wTs,
          weight_uas: wAs,
        };
        const updated = await db.updateSettings(safePayload);
        return res.json({ settings: toPublicSettings(updated) });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menyimpan pengaturan aplikasi.' });
      }
    }
  );

  router.post(
    '/settings/logos',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const updates = {};
        if (req.body.logo_kemenag !== undefined) {
          const parsed = parseValidatedLogoUpload(req.body.logo_kemenag);
          if (parsed.error) return res.status(400).json({ error: 'Logo Kemenag: ' + parsed.error });
          updates.logo_kemenag = parsed.dataUrl;
        }
        if (req.body.logo_madrasah !== undefined) {
          const parsed = parseValidatedLogoUpload(req.body.logo_madrasah);
          if (parsed.error) return res.status(400).json({ error: 'Logo Madrasah: ' + parsed.error });
          updates.logo_madrasah = parsed.dataUrl;
        }
        if (req.body.favicon_data !== undefined) {
          const parsed = parseValidatedFaviconUpload(req.body.favicon_data);
          if (parsed.error) return res.status(400).json({ error: 'Favicon: ' + parsed.error });
          updates.favicon_data = parsed.dataUrl;
        }
        if (Object.keys(updates).length === 0) {
          return res.status(400).json({ error: 'Pilih minimal satu file Logo Kemenag, Logo Madrasah, atau Favicon.' });
        }
        const updated = await db.updateSettings(updates);
        return res.json({ settings: toPublicSettings(updated) });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mengunggah logo / favicon pengaturan.' });
      }
    }
  );

  router.post(
    '/settings/favicon',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const parsed = parseValidatedFaviconUpload(req.body && req.body.favicon_data);
        if (parsed.error) return res.status(400).json({ error: 'Favicon: ' + parsed.error });
        const updated = await db.updateSettings({ favicon_data: parsed.dataUrl });
        return res.json({ settings: toPublicSettings(updated) });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mengunggah favicon pengaturan.' });
      }
    }
  );

  router.delete(
    '/settings/logos/:type',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const type = String(req.params.type || '').toLowerCase();
        if (type !== 'kemenag' && type !== 'madrasah' && type !== 'favicon') {
          return res.status(400).json({ error: 'Jenis logo/favicon tidak valid.' });
        }
        const updates =
          type === 'kemenag'
            ? { logo_kemenag: '' }
            : type === 'madrasah'
            ? { logo_madrasah: '' }
            : { favicon_data: '' };
        const updated = await db.updateSettings(updates);
        return res.json({ settings: toPublicSettings(updated) });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus logo / favicon.' });
      }
    }
  );

  router.get('/classes', authMiddleware.requireAuth, async function (req, res) {
    try {
      const classes = await db.listClasses();
      return res.json({ classes });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat daftar kelas.' });
    }
  });

  router.post(
    '/classes',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const name = String(req.body.name || '').trim();
        const gradeLevel = String(req.body.grade_level || '').trim();
        if (!name || name.length > 32) {
          return res.status(400).json({ error: 'Nama kelas wajib diisi.' });
        }
        if (!VALID_GRADES.includes(gradeLevel)) {
          return res.status(400).json({ error: 'Tingkat kelas harus X, XI, atau XII.' });
        }
        const homeroomId = req.body.homeroom_teacher_id ? Number(req.body.homeroom_teacher_id) : null;
        if (homeroomId) {
          const teacher = await db.findUserById(homeroomId);
          if (!teacher) {
            return res.status(404).json({ error: 'Calon Wali Kelas tidak ditemukan.' });
          }
          if (!teacher.is_active) {
            return res.status(400).json({ error: 'Calon Wali Kelas dalam status nonaktif.' });
          }
          if (Array.isArray(teacher.roles) && teacher.roles.includes('ADMIN')) {
            return res.status(400).json({
              error: 'Administrator bersifat independen dan tidak dapat ditambahkan sebagai Wali Kelas.',
            });
          }
          if (!Array.isArray(teacher.roles) || !teacher.roles.includes('WALI_KELAS')) {
            return res.status(400).json({
              error: 'Penugasan Wali Kelas hanya diperbolehkan untuk pengguna dengan peran Wali Kelas.',
            });
          }
        }
        const created = await db.createClass({
          name,
          grade_level: gradeLevel,
          major_program: req.body.major_program || 'Reguler',
          academic_year: req.body.academic_year,
          homeroom_teacher_id: homeroomId,
        });
        return res.status(201).json({ class: created });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Nama kelas sudah ada.' });
        }
        return res.status(500).json({ error: 'Gagal menambahkan kelas.' });
      }
    }
  );

  router.patch(
    '/classes/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        if (req.body.name !== undefined) {
          const cleanName = String(req.body.name || '').trim();
          if (!cleanName || cleanName.length > 32) {
            return res.status(400).json({ error: 'Nama kelas wajib diisi (maks. 32 karakter).' });
          }
        }
        if (req.body.grade_level && !VALID_GRADES.includes(String(req.body.grade_level))) {
          return res.status(400).json({ error: 'Tingkat kelas harus X, XI, atau XII.' });
        }
        if (req.body.homeroom_teacher_id) {
          const teacher = await db.findUserById(Number(req.body.homeroom_teacher_id));
          if (!teacher) {
            return res.status(404).json({ error: 'Calon Wali Kelas tidak ditemukan.' });
          }
          if (!teacher.is_active) {
            return res.status(400).json({ error: 'Calon Wali Kelas dalam status nonaktif.' });
          }
          if (Array.isArray(teacher.roles) && teacher.roles.includes('ADMIN')) {
            return res.status(400).json({
              error: 'Administrator bersifat independen dan tidak dapat ditambahkan sebagai Wali Kelas.',
            });
          }
          if (!Array.isArray(teacher.roles) || !teacher.roles.includes('WALI_KELAS')) {
            return res.status(400).json({
              error: 'Penugasan Wali Kelas hanya diperbolehkan untuk pengguna dengan peran Wali Kelas.',
            });
          }
        }
        const updated = await db.updateClass(req.params.id, req.body || {});
        if (!updated) return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        return res.json({ class: updated });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Nama kelas sudah digunakan.' });
        }
        return res.status(500).json({ error: 'Gagal memperbarui kelas.' });
      }
    }
  );

  router.delete(
    '/classes/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const classId = Number(req.params.id);
        if (!Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'ID kelas tidak valid.' });
        }
        const enrolled = await db.listStudents({ classId, status: 'ALL' });
        if (enrolled.length > 0) {
          return res.status(400).json({
            error: 'Kelas tidak dapat dihapus karena masih memiliki siswa terdaftar. Pindahkan siswa terlebih dahulu.',
          });
        }
        const deleted = await db.deleteClass(classId);
        if (!deleted) return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        return res.json({ success: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus kelas.' });
      }
    }
  );

  router.get('/students', authMiddleware.requireAuth, async function (req, res) {
    try {
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      const search = req.query.search ? String(req.query.search) : undefined;
      const status = req.query.status ? String(req.query.status) : 'AKTIF';
      const students = await db.listStudents({ classId, search, status });
      return res.json({ students });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat data siswa.' });
    }
  });

  router.get('/students/:id', authMiddleware.requireAuth, async function (req, res) {
    try {
      const student = await db.findStudentById(req.params.id);
      if (!student) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      const [violations, positives, achievements] = await Promise.all([
        db.listViolationCases({ studentId: student.id }),
        db.listPositiveRecords({ studentId: student.id }),
        db.listAchievements({ studentId: student.id }),
      ]);
      return res.json({ student, violations, positives, achievements });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat detail siswa.' });
    }
  });

  router.post(
    '/students',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const nis = String(req.body.nis || '').trim();
        const fullName = String(req.body.full_name || '').trim();
        const classId = Number(req.body.class_id);
        if (!nis) return res.status(400).json({ error: 'NIS wajib diisi.' });
        if (fullName.length < 2) return res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
        if (!Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Kelas wajib dipilih.' });
        }
        const student = await db.createStudent(req.body);
        return res.status(201).json({ student });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'NIS siswa sudah terdaftar.' });
        }
        return res.status(500).json({ error: 'Gagal menambahkan siswa.' });
      }
    }
  );

  router.post(
    '/students/import-csv',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const csvText = String(req.body.csv || '');
        if (!csvText.trim()) return res.status(400).json({ error: 'Data CSV kosong.' });
        const classes = await db.listClasses();
        const classByName = new Map(classes.map((c) => [c.name.toUpperCase(), c.id]));
        const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        let imported = 0;
        const errors = [];

        for (let i = 0; i < lines.length; i++) {
          const cols = lines[i].split(',').map((c) => c.trim());
          if (i === 0 && cols[0].toLowerCase() === 'nis') continue;
          if (cols.length < 5) {
            errors.push('Baris ' + (i + 1) + ': kolom minimal 5.');
            continue;
          }
          const [nis, nisn, fullName, genderRaw, className, parentName, parentPhone] = cols;
          if (!nis || !fullName || fullName.length < 2) {
            errors.push('Baris ' + (i + 1) + ': NIS dan nama lengkap wajib valid.');
            continue;
          }
          const classId = classByName.get(String(className || '').toUpperCase());
          if (!classId) {
            errors.push('Baris ' + (i + 1) + ': kelas "' + className + '" tidak ditemukan.');
            continue;
          }
          try {
            await db.createStudent({
              nis,
              nisn: nisn || '',
              full_name: fullName,
              gender: String(genderRaw || 'L').toUpperCase() === 'P' ? 'P' : 'L',
              class_id: classId,
              parent_name: parentName || '',
              parent_phone: parentPhone || '',
            });
            imported++;
          } catch (e) {
            errors.push('Baris ' + (i + 1) + ': ' + (e.message || 'gagal'));
          }
        }
        return res.json({ imported, errors });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memproses import CSV.' });
      }
    }
  );

  router.patch(
    '/students/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const student = await db.updateStudent(req.params.id, req.body || {});
        if (!student) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return res.json({ student });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memperbarui data siswa.' });
      }
    }
  );

  router.delete(
    '/students/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const deleted = await db.deleteStudent(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return res.json({ success: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus siswa.' });
      }
    }
  );

  // Kenaikan Kelas, Pindah Kelas & Kelulusan Alumni
  router.post(
    '/students/promotions',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const rawIds = Array.isArray(req.body.student_ids) ? req.body.student_ids : [];
        const studentIds = [...new Set(rawIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
        const movementType = String(req.body.movement_type || '').trim();
        let toClassId = req.body.to_class_id ? Number(req.body.to_class_id) : null;
        if (studentIds.length === 0) {
          return res.status(400).json({ error: 'Pilih minimal satu siswa.' });
        }
        if (!['NAIK_KELAS', 'PINDAH_KELAS', 'LULUS_ALUMNI', 'PINDAH_KELUAR'].includes(movementType)) {
          return res.status(400).json({ error: 'Jenis mutasi/kenaikan tidak valid.' });
        }

        if (movementType === 'LULUS_ALUMNI' || movementType === 'PINDAH_KELUAR') {
          toClassId = null;
        } else if (!Number.isInteger(toClassId) || toClassId <= 0) {
          return res.status(400).json({ error: 'Kelas tujuan wajib dipilih.' });
        }

        const [allClasses, allStudents] = await Promise.all([
          db.listClasses(),
          db.listStudents({ status: 'ALL' }),
        ]);
        const classMap = new Map(allClasses.map((c) => [Number(c.id), c]));
        const studentMap = new Map(allStudents.map((s) => [Number(s.id), s]));

        const selectedStudents = [];
        for (const sid of studentIds) {
          const st = studentMap.get(sid);
          if (!st) {
            return res.status(404).json({ error: 'Salah satu siswa yang dipilih tidak ditemukan.' });
          }
          selectedStudents.push(st);
        }

        if (movementType === 'NAIK_KELAS' || movementType === 'PINDAH_KELAS') {
          const toClass = classMap.get(toClassId);
          if (!toClass) {
            return res.status(404).json({ error: 'Kelas tujuan tidak ditemukan.' });
          }
          const toRank = GRADE_RANK[toClass.grade_level] || 0;
          for (const st of selectedStudents) {
            const fromClass = classMap.get(Number(st.class_id));
            const fromGrade = fromClass ? fromClass.grade_level : '';
            const fromRank = GRADE_RANK[fromGrade] || 0;
            if (movementType === 'NAIK_KELAS') {
              if (fromGrade === 'XII') {
                return res.status(400).json({
                  error:
                    'Siswa ' +
                    st.full_name +
                    ' berada di Kelas ' +
                    fromClass.name +
                    ' (Kelas XII) dan tidak dapat naik kelas lagi. Gunakan proses Lulus / Alumni.',
                });
              }
              if (fromRank > 0 && toRank > 0 && toRank < fromRank) {
                return res.status(400).json({
                  error:
                    'Siswa ' +
                    st.full_name +
                    ' (Kelas ' +
                    fromClass.name +
                    ') tidak dapat naik kelas ke ' +
                    toClass.name +
                    ' karena tidak boleh turun kelas.',
                });
              }
              if (fromRank > 0 && toRank > 0 && toRank === fromRank) {
                return res.status(400).json({
                  error:
                    'Siswa ' +
                    st.full_name +
                    ' (Kelas ' +
                    fromClass.name +
                    ') berada di jenjang ' +
                    fromGrade +
                    '. Gunakan proses Pindah Kelas untuk perpindahan pada jenjang yang sama.',
                });
              }
              if (fromRank > 0 && toRank > 0 && toRank !== fromRank + 1) {
                const expectedGrade = fromRank === 1 ? 'XI' : fromRank === 2 ? 'XII' : '';
                return res.status(400).json({
                  error:
                    'Pada proses Naik Kelas, siswa ' +
                    st.full_name +
                    ' (Kelas ' +
                    fromClass.name +
                    ') hanya dapat naik 1 jenjang ke Kelas ' +
                    expectedGrade +
                    '.',
                });
              }
            } else if (movementType === 'PINDAH_KELAS') {
              if (!fromClass || fromClass.grade_level !== toClass.grade_level) {
                return res.status(400).json({
                  error:
                    'Pada proses Pindah Kelas, siswa ' +
                    st.full_name +
                    ' (Kelas ' +
                    (fromClass ? fromClass.name : '-') +
                    ') hanya dapat dipindahkan ke kelas pada jenjang yang sama (' +
                    (fromGrade || '-') +
                    ').',
                });
              }
            }
          }
        } else if (movementType === 'LULUS_ALUMNI') {
          for (const st of selectedStudents) {
            const fromClass = classMap.get(Number(st.class_id));
            if (!fromClass || fromClass.grade_level !== 'XII') {
              return res.status(400).json({
                error:
                  'Proses Lulus / Alumni hanya dapat dilakukan untuk siswa Kelas XII (' +
                  st.full_name +
                  ' berada di kelas ' +
                  (fromClass ? fromClass.name : '-') +
                  ').',
              });
            }
          }
        }

        let finalNotes = String(req.body.notes || '').trim();
        if (movementType === 'PINDAH_KELUAR') {
          const reason = String(req.body.reason || '').trim();
          if (reason.length < 3) {
            return res.status(400).json({ error: 'Alasan mutasi keluar wajib diisi (minimal 3 karakter).' });
          }
          finalNotes = finalNotes ? 'Alasan: ' + reason + ' · ' + finalNotes : 'Alasan: ' + reason;
        }
        finalNotes = finalNotes.slice(0, 255);

        const result = await db.promoteOrGraduateStudents({
          student_ids: studentIds,
          movement_type: movementType,
          to_class_id: toClassId,
          academic_year: req.body.academic_year,
          graduation_year: req.body.graduation_year,
          notes: finalNotes,
          user_id: req.user.id,
        });
        return res.json(result);
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memproses kenaikan/mutasi siswa.' });
      }
    }
  );

  router.get(
    '/students-history',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const history = await db.listClassHistory();
        return res.json({ history });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memuat riwayat mutasi kelas.' });
      }
    }
  );

  // Mata Pelajaran & Jadwal Fleksibel
  router.get('/subjects', authMiddleware.requireAuth, async function (req, res) {
    try {
      const subjects = await db.listSubjects();
      return res.json({ subjects });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat daftar mata pelajaran.' });
    }
  });

  router.post(
    '/subjects',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const code = String(req.body.code || '').trim();
        const name = String(req.body.name || '').trim();
        if (!code || !name) {
          return res.status(400).json({ error: 'Kode dan nama mata pelajaran wajib diisi.' });
        }
        const subject = await db.createSubject({
          code,
          name,
          subject_group: req.body.subject_group || 'Umum',
        });
        return res.status(201).json({ subject });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Kode mata pelajaran sudah ada.' });
        }
        return res.status(500).json({ error: 'Gagal menambah mata pelajaran.' });
      }
    }
  );

  router.delete(
    '/subjects/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const subjectId = Number(req.params.id);
        if (!Number.isInteger(subjectId) || subjectId <= 0) {
          return res.status(400).json({ error: 'ID mata pelajaran tidak valid.' });
        }
        const result = await db.deleteSubject(subjectId);
        if (result && result.error) {
          return res.status(result.status || 400).json({ error: result.error });
        }
        return res.json({ deleted: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus mata pelajaran.' });
      }
    }
  );

  router.get('/teaching-assignments', authMiddleware.requireAuth, async function (req, res) {
    try {
      const teacherId = req.query.teacherId ? Number(req.query.teacherId) : undefined;
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      const assignments = await db.listTeachingAssignments({ teacherId, classId });
      return res.json({ assignments });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat jadwal mengajar.' });
    }
  });

  router.post(
    '/teaching-assignments',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const teacherId = Number(req.body.teacher_id);
        const subjectId = Number(req.body.subject_id);
        const rawClassIds = Array.isArray(req.body.class_ids)
          ? req.body.class_ids
          : req.body.class_id
          ? [req.body.class_id]
          : [];
        const classIds = [
          ...new Set(rawClassIds.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0)),
        ];
        const dayOfWeek = String(req.body.day_of_week || 'FLEKSIBEL').toUpperCase();
        if (!teacherId || !subjectId || classIds.length === 0) {
          return res.status(400).json({ error: 'Guru, mata pelajaran, dan minimal satu kelas wajib dipilih.' });
        }
        const teacher = await db.findUserById(teacherId);
        if (!teacher) {
          return res.status(404).json({ error: 'Guru pengampu tidak ditemukan.' });
        }
        if (Array.isArray(teacher.roles) && teacher.roles.includes('ADMIN')) {
          return res.status(400).json({
            error: 'Administrator bersifat independen dan bukan Guru Mata Pelajaran.',
          });
        }
        if (!VALID_DAYS.includes(dayOfWeek)) {
          return res.status(400).json({ error: 'Hari jadwal tidak valid.' });
        }
        const allClasses = await db.listClasses();
        const validClassSet = new Set(allClasses.map((c) => Number(c.id)));
        const invalidClass = classIds.find((cid) => !validClassSet.has(cid));
        if (invalidClass) {
          return res.status(404).json({ error: 'Salah satu kelas yang dipilih tidak ditemukan.' });
        }

        const created = [];
        let skippedCount = 0;
        for (const cid of classIds) {
          try {
            const assignment = await db.createTeachingAssignment({
              teacher_id: teacherId,
              subject_id: subjectId,
              class_id: cid,
              academic_year: req.body.academic_year,
              semester: req.body.semester,
              day_of_week: dayOfWeek,
              start_time: req.body.start_time || null,
              end_time: req.body.end_time || null,
              is_flexible: req.body.is_flexible !== false,
            });
            created.push(assignment);
          } catch (innerErr) {
            if (innerErr && innerErr.code === 'ER_DUP_ENTRY') {
              skippedCount++;
            } else {
              throw innerErr;
            }
          }
        }

        if (created.length === 0 && skippedCount > 0) {
          return res.status(409).json({
            error: 'Penugasan mapel untuk guru & kelas terpilih sudah terdaftar.',
          });
        }

        return res.status(201).json({
          assignment: created[0],
          assignments: created,
          created_count: created.length,
          skipped_count: skippedCount,
        });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Penugasan mapel untuk guru & kelas ini sudah terdaftar.' });
        }
        return res.status(500).json({ error: 'Gagal membuat penugasan mapel.' });
      }
    }
  );

  router.delete(
    '/teaching-assignments/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const ok = await db.deleteTeachingAssignment(req.params.id);
        if (!ok) return res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
        return res.json({ success: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus jadwal mengajar.' });
      }
    }
  );

  // Katalog Master BK
  router.get('/bk-catalog', authMiddleware.requireAuth, async function (req, res) {
    try {
      const catalog = await db.listBkCatalog();
      return res.json({ catalog });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal memuat katalog master BK.' });
    }
  });

  router.post(
    '/bk-catalog',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const code = String(req.body.code || '').trim();
        const category = String(req.body.category || 'PELANGGARAN').toUpperCase();
        const severity = String(req.body.severity || 'RINGAN').toUpperCase();
        const title = String(req.body.title || '').trim();
        if (!code || !title) {
          return res.status(400).json({ error: 'Kode dan uraian katalog wajib diisi.' });
        }
        if (!['PELANGGARAN', 'POSITIF'].includes(category)) {
          return res.status(400).json({ error: 'Kategori katalog BK harus PELANGGARAN atau POSITIF.' });
        }
        if (!['RINGAN', 'SEDANG', 'BERAT', 'POSITIF'].includes(severity)) {
          return res.status(400).json({ error: 'Tingkat katalog BK tidak valid.' });
        }
        const item = await db.createBkCatalog({
          code,
          category,
          severity,
          aspect: req.body.aspect || '',
          title,
          default_points: Number(req.body.default_points || 0),
        });
        return res.status(201).json({ item });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Kode katalog sudah ada.' });
        }
        return res.status(500).json({ error: 'Gagal menambah katalog BK.' });
      }
    }
  );

  router.delete(
    '/bk-catalog/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'ID item katalog tidak valid.' });
        }
        const deleted = await db.deleteBkCatalog(id);
        if (!deleted) {
          return res.status(404).json({ error: 'Item katalog tidak ditemukan.' });
        }
        return res.json({ success: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus item katalog BK.' });
      }
    }
  );

  // ===========================================================================
  // TEMPLATE & IMPOR EXCEL (.xlsx) UNTUK PENGGUNA, SISWA, MAPEL & JADWAL (ADMIN ONLY)
  // ===========================================================================
  router.get(
    '/admin/import/template/:type',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const type = String(req.params.type || '').toLowerCase();
        const templates = {
          users: {
            filename: 'template-impor-pengguna.xlsx',
            sheetName: 'DataPengguna',
            headers: ['username', 'full_name', 'nip', 'email', 'phone', 'roles', 'password'],
            sample: [
              'guru.contoh',
              'Drs. Budi Santoso, M.Pd.',
              '197805122005011004',
              'budi@mansageka.sch.id',
              '081234567890',
              'GURU_MAPEL, WALI_KELAS',
              'SandiAman123',
            ],
            notes: [
              'Kolom roles dapat diisi kombinasi dipisah koma: GURU_MAPEL, WALI_KELAS, GURU_BK, KEPALA_MADRASAH, atau ADMIN (independen/tunggal).',
              'Kata sandi minimal 8 karakter dan username unik (huruf, angka, titik, garis bawah, atau tanda hubung).',
            ],
          },
          students: {
            filename: 'template-impor-siswa.xlsx',
            sheetName: 'DataSiswa',
            headers: [
              'nis',
              'nisn',
              'full_name',
              'gender',
              'class_name',
              'parent_name',
              'parent_phone',
              'address',
              'entry_year',
            ],
            sample: [
              '260901',
              '0099887766',
              'Siti Rahma Aulia',
              'P',
              'X-A',
              'Bapak Hendro',
              '081328990011',
              'Wonosari, Gunungkidul',
              2026,
            ],
            notes: [
              'Kolom gender diisi L atau P. Kolom class_name harus sesuai nama kelas yang terdaftar (contoh: X-A, XI-A, XII-A).',
            ],
          },
          subjects: {
            filename: 'template-impor-mapel.xlsx',
            sheetName: 'DataMapel',
            headers: ['code', 'name', 'subject_group'],
            sample: ['SEJ-IND', 'Sejarah Indonesia', 'Umum'],
            notes: ['Kolom code wajib unik. Kelompok mapel misalnya PAI, Umum, IPA, IPS, Keagamaan.'],
          },
          schedules: {
            filename: 'template-impor-jadwal.xlsx',
            sheetName: 'JadwalMengajar',
            headers: [
              'teacher_username',
              'subject_code',
              'class_name',
              'day_of_week',
              'start_time',
              'end_time',
              'academic_year',
              'semester',
            ],
            sample: ['guru.contoh', 'MTK', 'X-A', 'SENIN', '07:15', '08:45', '2026/2027', 'GANJIL'],
            notes: [
              'Kolom teacher_username diisi username atau NIP guru yang sudah terdaftar.',
              'Kolom subject_code diisi kode mapel (misal MTK) dan class_name diisi nama kelas (misal X-A).',
              'Kolom day_of_week diisi SENIN, SELASA, RABU, KAMIS, JUMAT, SABTU, atau FLEKSIBEL.',
            ],
          },
        };

        const tpl = templates[type];
        if (!tpl) {
          return res.status(400).json({ error: 'Jenis template impor tidak dikenali.' });
        }

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'SIGAP MANSAGEKA';
        const sheet = workbook.addWorksheet(tpl.sheetName);
        const hdr = sheet.addRow(tpl.headers);
        hdr.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
        });
        sheet.addRow(tpl.sample);
        tpl.headers.forEach((_, idx) => {
          sheet.getColumn(idx + 1).width = 22;
        });

        const guide = workbook.addWorksheet('Petunjuk');
        guide.addRow(['PETUNJUK IMPOR EXCEL SIGAP MANSAGEKA']);
        guide.getRow(1).font = { bold: true, size: 12 };
        tpl.notes.forEach((line) => guide.addRow([line]));
        guide.getColumn(1).width = 96;

        const buffer = await workbook.xlsx.writeBuffer();
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', 'attachment; filename="' + tpl.filename + '"');
        return res.send(Buffer.from(buffer));
      } catch (err) {
        return res.status(500).json({ error: 'Gagal membuat template Excel.' });
      }
    }
  );

  router.post(
    '/admin/import/:type',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const type = String(req.params.type || '').toLowerCase();
        if (!['users', 'students', 'subjects', 'schedules'].includes(type)) {
          return res.status(400).json({ error: 'Jenis impor tidak didukung.' });
        }

        const parsedFile = parseExcelBufferFromBase64(req.body && req.body.fileBase64);
        if (parsedFile.error) {
          return res.status(400).json({ error: parsedFile.error });
        }

        const parsedSheet = await readWorkbookRows(parsedFile.buffer);
        if (parsedSheet.error) {
          return res.status(400).json({ error: parsedSheet.error });
        }

        const rows = parsedSheet.rows;
        let imported = 0;
        let skipped = 0;
        const errors = [];

        if (type === 'users') {
          for (const row of rows) {
            const username = pickField(row, ['username', 'user', 'nip_username']);
            const fullName = pickField(row, ['full_name', 'nama', 'nama_lengkap', 'nama_guru']);
            const nip = pickField(row, ['nip']);
            const email = pickField(row, ['email']);
            const phone = pickField(row, ['phone', 'no_hp', 'hp', 'telepon']);
            const rolesRaw = pickField(row, ['roles', 'role', 'peran']);
            const password = pickField(row, ['password', 'kata_sandi', 'sandi']);
            const roles = parseRolesCell(rolesRaw);

            if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': username "' + username + '" tidak valid (3–40 karakter tanpa spasi).');
              continue;
            }
            if (fullName.length < 3 || fullName.length > 120) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': nama lengkap minimal 3 karakter.');
              continue;
            }
            if (roles.length === 0) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': kolom roles tidak memiliki peran yang valid.');
              continue;
            }
            if (roles.includes('ADMIN') && roles.length > 1) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': peran ADMIN bersifat independen dan tidak dapat digabung dengan peran lain.');
              continue;
            }
            if (password.length < 8) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': kata sandi minimal 8 karakter wajib diisi.');
              continue;
            }
            try {
              await db.createUser({
                username,
                nip,
                full_name: fullName,
                email,
                phone,
                roles,
                password_hash: hashPassword(password),
              });
              imported++;
            } catch (e) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ' (' + username + '): ' + (e.code === 'ER_DUP_ENTRY' ? 'username sudah terdaftar.' : e.message || 'gagal disimpan.'));
            }
          }
        } else if (type === 'students') {
          const classes = await db.listClasses();
          const classByName = new Map(classes.map((c) => [c.name.trim().toUpperCase(), c.id]));

          for (const row of rows) {
            const nis = pickField(row, ['nis']);
            const nisn = pickField(row, ['nisn']);
            const fullName = pickField(row, ['full_name', 'nama', 'nama_lengkap', 'nama_siswa']);
            const genderRaw = pickField(row, ['gender', 'jk', 'jenis_kelamin']);
            const className = pickField(row, ['class_name', 'kelas', 'nama_kelas']);
            const parentName = pickField(row, ['parent_name', 'nama_ortu', 'orang_tua', 'wali']);
            const parentPhone = pickField(row, ['parent_phone', 'no_hp', 'hp_ortu', 'telepon']);
            const address = pickField(row, ['address', 'alamat']);
            const entryYearRaw = pickField(row, ['entry_year', 'tahun_masuk']);

            if (!nis || fullName.length < 2) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': NIS dan nama lengkap wajib diisi.');
              continue;
            }
            const classId = classByName.get(className.toUpperCase());
            if (!classId) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ' (' + nis + '): kelas "' + className + '" tidak ditemukan.');
              continue;
            }
            const gNorm = genderRaw.toUpperCase();
            const gender = gNorm === 'P' || gNorm.startsWith('PEREMPUAN') ? 'P' : 'L';
            const entryYear = /^\d{4}$/.test(entryYearRaw) ? Number(entryYearRaw) : undefined;

            try {
              await db.createStudent({
                nis,
                nisn,
                full_name: fullName,
                gender,
                class_id: classId,
                entry_year: entryYear,
                parent_name: parentName,
                parent_phone: parentPhone,
                address,
              });
              imported++;
            } catch (e) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ' (' + nis + '): ' + (e.code === 'ER_DUP_ENTRY' ? 'NIS sudah terdaftar.' : e.message || 'gagal disimpan.'));
            }
          }
        } else if (type === 'subjects') {
          for (const row of rows) {
            const code = pickField(row, ['code', 'kode', 'kode_mapel']).toUpperCase();
            const name = pickField(row, ['name', 'nama', 'nama_mapel', 'mata_pelajaran']);
            const subjectGroup = pickField(row, ['subject_group', 'kelompok', 'kelompok_mapel']) || 'Umum';
            if (!code || code.length > 24 || !name) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': kode (maks 24 karakter) dan nama mapel wajib diisi.');
              continue;
            }
            try {
              await db.createSubject({ code, name, subject_group: subjectGroup });
              imported++;
            } catch (e) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ' (' + code + '): ' + (e.code === 'ER_DUP_ENTRY' ? 'kode mapel sudah ada.' : e.message || 'gagal disimpan.'));
            }
          }
        } else if (type === 'schedules') {
          const [users, subjects, classes, settings] = await Promise.all([
            db.listUsers(),
            db.listSubjects(),
            db.listClasses(),
            db.getSettings(),
          ]);
          const userByKey = new Map();
          users.forEach((u) => {
            if (u.username) userByKey.set(u.username.trim().toLowerCase(), u);
            if (u.nip) userByKey.set(u.nip.trim().toLowerCase(), u);
            if (u.full_name) userByKey.set(u.full_name.trim().toLowerCase(), u);
          });
          const subjByKey = new Map();
          subjects.forEach((s) => {
            if (s.code) subjByKey.set(s.code.trim().toUpperCase(), s.id);
            if (s.name) subjByKey.set(s.name.trim().toUpperCase(), s.id);
          });
          const classByName = new Map(classes.map((c) => [c.name.trim().toUpperCase(), c.id]));

          for (const row of rows) {
            const teacherKey = pickField(row, ['teacher_username', 'username_guru', 'guru', 'nip', 'teacher']);
            const subjectKey = pickField(row, ['subject_code', 'kode_mapel', 'mapel', 'subject']);
            const className = pickField(row, ['class_name', 'kelas', 'nama_kelas']);
            const dayRaw = pickField(row, ['day_of_week', 'hari']) || 'FLEKSIBEL';
            const academicYear = pickField(row, ['academic_year', 'tahun_ajaran']) || settings.active_academic_year;
            const semRaw = (pickField(row, ['semester']) || settings.active_semester).toUpperCase();

            const teacherObj = userByKey.get(teacherKey.toLowerCase());
            if (!teacherObj) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': guru "' + teacherKey + '" tidak ditemukan.');
              continue;
            }
            if (Array.isArray(teacherObj.roles) && teacherObj.roles.includes('ADMIN')) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': akun Administrator (' + teacherKey + ') bukan Guru Mata Pelajaran.');
              continue;
            }
            const teacherId = teacherObj.id;
            const subjectId = subjByKey.get(subjectKey.toUpperCase());
            if (!subjectId) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': mata pelajaran "' + subjectKey + '" tidak ditemukan.');
              continue;
            }
            const classId = classByName.get(className.toUpperCase());
            if (!classId) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': kelas "' + className + '" tidak ditemukan.');
              continue;
            }
            const dayOfWeek = dayRaw.toUpperCase();
            if (!VALID_DAYS.includes(dayOfWeek)) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': hari "' + dayRaw + '" tidak valid.');
              continue;
            }
            const semester = semRaw === 'GENAP' ? 'GENAP' : 'GANJIL';
            const startCell = row._cell_start_time || row._cell_jam_mulai;
            const endCell = row._cell_end_time || row._cell_jam_selesai;
            const startTime = cellToTimeString(startCell);
            const endTime = cellToTimeString(endCell);

            try {
              await db.createTeachingAssignment({
                teacher_id: teacherId,
                subject_id: subjectId,
                class_id: classId,
                academic_year: academicYear,
                semester,
                day_of_week: dayOfWeek,
                start_time: startTime,
                end_time: endTime,
                is_flexible: dayOfWeek === 'FLEKSIBEL',
              });
              imported++;
            } catch (e) {
              skipped++;
              errors.push('Baris ' + row._rowNumber + ': ' + (e.code === 'ER_DUP_ENTRY' ? 'jadwal mapel sudah terdaftar.' : e.message || 'gagal disimpan.'));
            }
          }
        }

        if (parsedSheet.truncated) {
          errors.push('Catatan: file melebihi batas 1000 baris per impor; baris selebihnya tidak diproses.');
        }

        return res.json({ imported, skipped, totalRows: rows.length, errors });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memproses impor Excel.' });
      }
    }
  );

  return router;
}

module.exports = createMasterRouter;
