'use strict';

const express = require('express');
const {
  sendBeritaAcaraWord,
  sendBeritaAcaraPdf,
  sendExcelWorkbook,
  sendWordDocument,
  sendPdfDocument,
} = require('../utils/exporter');

const VALID_SEVERITIES = ['RINGAN', 'SEDANG', 'BERAT'];
const VALID_ASPECTS = ['SOSIAL', 'ORGANISASI', 'KERAJINAN', 'KETERTIBAN'];
const VALID_LEVELS = ['SEKOLAH', 'KECAMATAN', 'KABUPATEN', 'PROVINSI', 'NASIONAL', 'INTERNASIONAL'];
const VALID_ACTIONS = ['TANGANI', 'ESKALASI', 'SELESAI', 'PUTUSKAN'];
const VALID_FINAL_DECISIONS = [
  'PEMBINAAN_LANJUT',
  'SKORSING',
  'PENGEMBALIAN_SEMENTARA',
  'MUTASI',
  'DIKELUARKAN',
];

const STAGE_LABEL_TEXT = {
  GURU_MAPEL: 'Tahap 1 - Guru Mapel',
  WALI_KELAS: 'Tahap 2 - Wali Kelas',
  GURU_BK: 'Tahap 3 - Guru BK',
  KEPALA_MADRASAH: 'Tahap 4 - Kepala Madrasah',
  SELESAI: 'Selesai',
};

function parseSemesterParam(val) {
  const s = String(val || '').trim().toUpperCase();
  return s === 'GANJIL' || s === 'GENAP' ? s : undefined;
}

async function resolveCoachingScope(db, user) {
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  if (roles.includes('ADMIN') || roles.includes('KEPALA_MADRASAH')) {
    return { all: true, classIds: null };
  }

  const uid = Number(user && user.id);
  const allowed = new Set();
  const assignedClassIds = Array.isArray(user && user.assigned_class_ids)
    ? user.assigned_class_ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0)
    : [];

  const needsTeaching = roles.includes('GURU_MAPEL') || roles.includes('WALI_KELAS');
  const needsHomeroom = roles.includes('WALI_KELAS');

  const [teachingList, classList] = await Promise.all([
    needsTeaching && uid ? db.listTeachingAssignments({ teacherId: uid }) : Promise.resolve([]),
    needsHomeroom && uid ? db.listClasses() : Promise.resolve([]),
  ]);

  if (roles.includes('GURU_MAPEL')) {
    if (teachingList.length > 0) {
      teachingList.forEach((a) => {
        const cid = Number(a.class_id);
        if (Number.isInteger(cid) && cid > 0) allowed.add(cid);
      });
    } else if (!roles.includes('GURU_BK')) {
      assignedClassIds.forEach((cid) => allowed.add(cid));
    }
  }

  if (roles.includes('WALI_KELAS')) {
    classList.forEach((c) => {
      if (Number(c.homeroom_teacher_id) === uid) {
        const cid = Number(c.id);
        if (Number.isInteger(cid) && cid > 0) allowed.add(cid);
      }
    });
    teachingList.forEach((a) => {
      const cid = Number(a.class_id);
      if (Number.isInteger(cid) && cid > 0) allowed.add(cid);
    });
  }

  if (roles.includes('GURU_BK')) {
    assignedClassIds.forEach((cid) => allowed.add(cid));
  }

  return { all: false, classIds: allowed };
}

function filterByCoachingScope(list, scope) {
  if (!scope || scope.all) return list;
  if (!scope.classIds || scope.classIds.size === 0) return [];
  return list.filter((item) => scope.classIds.has(Number(item.class_id)));
}

function createCoachingRouter(db, authMiddleware) {
  const router = express.Router();

  router.get('/coaching/cases', authMiddleware.requireAuth, async function (req, res) {
    try {
      const stage = req.query.stage ? String(req.query.stage).trim().toUpperCase() : undefined;
      const severity = req.query.severity ? String(req.query.severity).trim().toUpperCase() : undefined;
      const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
      const semester = parseSemesterParam(req.query.semester);
      const [allCases, scope] = await Promise.all([
        db.listViolationCases({
          stage,
          severity,
          studentId: Number.isInteger(studentId) && studentId > 0 ? studentId : undefined,
          semester,
        }),
        resolveCoachingScope(db, req.user),
      ]);
      const cases = filterByCoachingScope(allCases, scope);
      return res.json({ cases });
    } catch (err) {
      console.error('[SIGAP] GET /coaching/cases error:', err);
      return res.status(500).json({ error: 'Gagal memuat kasus pelanggaran.' });
    }
  });

  router.post(
    '/coaching/cases',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles([
      'GURU_MAPEL',
      'WALI_KELAS',
      'GURU_BK',
      'KEPALA_MADRASAH',
    ]),
    async function (req, res) {
      try {
        const studentId = Number(req.body.student_id);
        const severity = String(req.body.severity || 'RINGAN').trim().toUpperCase();
        const manualCriteria = String(req.body.manual_criteria || '').trim();
        if (!Number.isInteger(studentId) || studentId <= 0 || !VALID_SEVERITIES.includes(severity) || manualCriteria.length < 3) {
          return res.status(400).json({
            error: 'Siswa, kategori pelanggaran (Ringan/Sedang/Berat), dan kriteria manual minimal 3 karakter wajib diisi.',
          });
        }
        const [student, scope] = await Promise.all([
          db.findStudentById(studentId),
          resolveCoachingScope(db, req.user),
        ]);
        if (!student) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        if (!scope.all && !scope.classIds.has(Number(student.class_id))) {
          return res.status(403).json({
            error: 'Anda hanya dapat mencatat pelanggaran untuk siswa di kelas sesuai penugasan Anda.',
          });
        }
        const catalogId = req.body.catalog_id ? Number(req.body.catalog_id) : null;
        const semester = parseSemesterParam(req.body.semester);
        const created = await db.createViolationCase({
          student_id: studentId,
          severity,
          manual_criteria: manualCriteria,
          catalog_id: Number.isInteger(catalogId) && catalogId > 0 ? catalogId : null,
          description: req.body.description || '',
          occurred_on: req.body.occurred_on,
          semester,
          initial_stage: 'GURU_MAPEL',
          reported_by: req.user.id,
        });
        if (!created) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return res.status(201).json({ caseData: created });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mencatat pelanggaran siswa.' });
      }
    }
  );

  // Penanganan Berjenjang + Pembuatan Berita Acara Otomatis
  router.post(
    '/coaching/cases/:id/handle',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles([
      'GURU_MAPEL',
      'WALI_KELAS',
      'GURU_BK',
      'KEPALA_MADRASAH',
    ]),
    async function (req, res) {
      try {
        const caseId = Number(req.params.id);
        if (!Number.isInteger(caseId) || caseId <= 0) {
          return res.status(400).json({ error: 'ID kasus pembinaan tidak valid.' });
        }

        const existingCases = await db.listViolationCases({});
        const current = existingCases.find((c) => c.id === caseId);
        if (!current) return res.status(404).json({ error: 'Kasus pelanggaran tidak ditemukan.' });
        if (current.current_stage === 'SELESAI') {
          return res.status(400).json({ error: 'Kasus pembinaan ini sudah selesai ditangani.' });
        }

        const userRoles = Array.isArray(req.user.roles) ? req.user.roles : [];
        const stage = current.current_stage;
        const minutes = Array.isArray(current.minutes) ? current.minutes : [];
        const hasMapelDelegation = minutes.some(
          (m) => m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS'
        );
        const hasWaliDelegation = minutes.some(
          (m) => m.stage === 'WALI_KELAS' && m.escalated_to === 'GURU_BK'
        );
        const hasBkDelegation = minutes.some(
          (m) => m.stage === 'GURU_BK' && m.escalated_to === 'KEPALA_MADRASAH'
        );

        if (stage === 'GURU_MAPEL') {
          if (!userRoles.includes('GURU_MAPEL')) {
            if (userRoles.includes('WALI_KELAS')) {
              return res.status(403).json({
                error: 'Wali Kelas belum dapat ikut menangani karena Guru Mapel belum melimpahkan kasus ini kepada Wali Kelas.',
              });
            }
            if (userRoles.includes('GURU_BK')) {
              return res.status(403).json({
                error: 'Guru BK baru dapat menangani setelah ada pelimpahan dari Wali Kelas.',
              });
            }
            if (userRoles.includes('KEPALA_MADRASAH')) {
              return res.status(403).json({
                error: 'Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.',
              });
            }
            return res.status(403).json({
              error: 'Tahap 1 hanya dapat ditangani oleh Guru Mata Pelajaran.',
            });
          }
          const stage1OwnerId = current.stage1_owner_id ? Number(current.stage1_owner_id) : null;
          const stage1OwnerName = current.stage1_owner_name || current.reporter_name || 'Guru Mapel';
          if (stage1OwnerId !== null && stage1OwnerId !== Number(req.user.id)) {
            return res.status(403).json({
              error: userRoles.includes('WALI_KELAS') && !userRoles.includes('GURU_MAPEL')
                ? `Siswa ini sedang dalam proses pembinaan oleh Guru Mapel (${stage1OwnerName}). Wali Kelas baru dapat menangani setelah Guru Mapel melimpahkan kasus secara resmi kepada Wali Kelas.`
                : `Siswa ini sedang ditangani oleh Guru Mapel lain (${stage1OwnerName}). Guru Mapel lain tidak dapat ikut campur menangani kasus ini kecuali melakukan/mencatat pembinaan sendiri untuk siswa tersebut.`,
            });
          }
          if (stage1OwnerId === null && userRoles.includes('WALI_KELAS')) {
            return res.status(403).json({
              error: 'Wali Kelas belum dapat menangani sebelum ada pelimpahan resmi dari Guru Mapel.',
            });
          }
          if (Number(current.mapel_count || 0) >= 3) {
            return res.status(400).json({
              error: 'Guru Mapel maksimal menangani 3 kali pada kasus ini dan harus dialihkan ke Wali Kelas.',
            });
          }
        } else if (stage === 'WALI_KELAS') {
          if (!hasMapelDelegation) {
            return res.status(403).json({
              error: 'Wali Kelas belum dapat ikut menangani karena belum ada pelimpahan dari Guru Mapel.',
            });
          }
          if (!userRoles.includes('WALI_KELAS')) {
            if (userRoles.includes('GURU_BK')) {
              return res.status(403).json({
                error: 'Guru BK baru dapat menangani setelah ada pelimpahan dari Wali Kelas.',
              });
            }
            if (userRoles.includes('KEPALA_MADRASAH')) {
              return res.status(403).json({
                error: 'Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.',
              });
            }
            return res.status(403).json({
              error: 'Tahap 2 ini hanya dapat ditangani oleh Wali Kelas setelah pelimpahan dari Guru Mapel.',
            });
          }
          if (current.homeroom_teacher_id && Number(current.homeroom_teacher_id) !== Number(req.user.id)) {
            const waliLabel = current.homeroom_teacher_name || 'Wali Kelas terdaftar';
            return res.status(403).json({
              error: `Penanganan Tahap 2 untuk kelas ${current.class_name} hanya dapat dilakukan oleh Wali Kelas kelas tersebut (${waliLabel}).`,
            });
          }
          if (Number(current.walikelas_count || 0) >= 3) {
            return res.status(400).json({
              error: 'Wali Kelas maksimal menangani 3 kali dan harus dialihkan ke Guru BK.',
            });
          }
        } else if (stage === 'GURU_BK') {
          if (!hasWaliDelegation) {
            return res.status(403).json({
              error: 'Guru BK baru dapat menangani setelah ada pelimpahan dari Wali Kelas.',
            });
          }
          if (!userRoles.includes('GURU_BK')) {
            if (userRoles.includes('KEPALA_MADRASAH')) {
              return res.status(403).json({
                error: 'Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.',
              });
            }
            return res.status(403).json({
              error: 'Tahap 3 ini hanya dapat ditangani oleh Guru BK setelah pelimpahan dari Wali Kelas.',
            });
          }
          const bkAssigned = Array.isArray(req.user.assigned_class_ids)
            ? req.user.assigned_class_ids.map((id) => Number(id))
            : [];
          if (!bkAssigned.includes(Number(current.class_id))) {
            return res.status(403).json({
              error: `Penanganan Tahap 3 untuk kelas ${current.class_name} hanya dapat dilakukan oleh Guru BK yang ditugaskan pada kelas/jenjang tersebut.`,
            });
          }
          if (Number(current.bk_count || 0) >= 3) {
            return res.status(400).json({
              error: 'Guru BK maksimal menangani 3 kali dan harus dialihkan ke Kepala Madrasah.',
            });
          }
        } else if (stage === 'KEPALA_MADRASAH') {
          if (!hasBkDelegation) {
            return res.status(403).json({
              error: 'Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.',
            });
          }
          if (!userRoles.includes('KEPALA_MADRASAH')) {
            return res.status(403).json({
              error: 'Tahap 4 ini hanya dapat diputuskan oleh Kepala Madrasah setelah pelimpahan dari Guru BK.',
            });
          }
        }

        const summary = String(req.body.summary || '').trim();
        if (summary.length < 5) {
          return res.status(400).json({ error: 'Uraian berita acara penanganan minimal 5 karakter.' });
        }

        const action = String(req.body.action || 'TANGANI').trim().toUpperCase();
        if (!VALID_ACTIONS.includes(action)) {
          return res.status(400).json({ error: 'Jenis tindakan penanganan tidak valid.' });
        }

        const activeMapelCount = Number(current.student_mapel_active_count || current.mapel_count || 0);
        if (
          stage === 'GURU_MAPEL' &&
          action === 'SELESAI' &&
          (Number(current.mapel_count || 0) + 1 >= 3 || activeMapelCount + 1 >= 3)
        ) {
          return res.status(400).json({
            error: 'Penanganan ke-3 oleh Guru Mapel pada siswa ini wajib dialihkan/dilimpahkan kepada Wali Kelas.',
          });
        }

        const finalDecision = req.body.final_decision
          ? String(req.body.final_decision).trim().toUpperCase()
          : undefined;

        if (current.current_stage === 'KEPALA_MADRASAH') {
          if (!finalDecision || !VALID_FINAL_DECISIONS.includes(finalDecision)) {
            return res.status(400).json({
              error: 'Kepala Madrasah wajib memilih keputusan akhir (Skorsing, Pengembalian Sementara, Mutasi, Dikeluarkan, atau Pembinaan Lanjut).',
            });
          }
        }

        const result = await db.handleViolationCase(caseId, {
          action,
          summary,
          follow_up_plan: req.body.follow_up_plan || '',
          student_commitment: req.body.student_commitment || '',
          parent_present: Boolean(req.body.parent_present),
          final_decision: finalDecision,
          final_decision_note: req.body.final_decision_note || '',
          user: req.user,
        });
        if (!result) {
          return res.status(400).json({ error: 'Kasus tidak dapat diproses.' });
        }

        return res.json(result);
      } catch (err) {
        if (err && err.statusCode && err.message) {
          return res.status(err.statusCode).json({ error: err.message });
        }
        return res.status(500).json({ error: 'Gagal memproses penanganan & berita acara.' });
      }
    }
  );

  // Hapus Riwayat Penanganan / Kasus Pelanggaran Siswa
  router.delete(
    '/coaching/cases/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles([
      'ADMIN',
      'GURU_MAPEL',
      'WALI_KELAS',
      'GURU_BK',
      'KEPALA_MADRASAH',
    ]),
    async function (req, res) {
      try {
        const caseId = Number(req.params.id);
        if (!Number.isInteger(caseId) || caseId <= 0) {
          return res.status(400).json({ error: 'ID riwayat penanganan siswa tidak valid.' });
        }

        const existingCases = await db.listViolationCases({});
        const current = existingCases.find((c) => c.id === caseId);
        if (!current) {
          return res.status(404).json({ error: 'Riwayat penanganan siswa tidak ditemukan.' });
        }

        const userRoles = Array.isArray(req.user.roles) ? req.user.roles : [];
        const uid = Number(req.user.id);
        const stage = current.current_stage;
        const stage1OwnerId = current.stage1_owner_id ? Number(current.stage1_owner_id) : null;
        const reporterId = current.reported_by ? Number(current.reported_by) : null;
        const homeroomId = current.homeroom_teacher_id ? Number(current.homeroom_teacher_id) : null;

        const scope = await resolveCoachingScope(db, req.user);
        if (!scope.all && !scope.classIds.has(Number(current.class_id))) {
          return res.status(403).json({
            error: 'Anda tidak memiliki akses ke riwayat penanganan untuk kelas siswa ini.',
          });
        }

        let allowed = userRoles.includes('ADMIN');
        if (!allowed) {
          if (stage === 'GURU_MAPEL') {
            if (stage1OwnerId !== null) {
              allowed = stage1OwnerId === uid;
            } else {
              allowed =
                (reporterId !== null && reporterId === uid) ||
                userRoles.includes('GURU_BK') ||
                userRoles.includes('KEPALA_MADRASAH');
            }
          } else if (stage === 'WALI_KELAS') {
            allowed =
              (userRoles.includes('WALI_KELAS') && (!homeroomId || homeroomId === uid)) ||
              userRoles.includes('GURU_BK') ||
              userRoles.includes('KEPALA_MADRASAH');
          } else if (stage === 'GURU_BK') {
            allowed = userRoles.includes('GURU_BK') || userRoles.includes('KEPALA_MADRASAH');
          } else if (stage === 'KEPALA_MADRASAH') {
            allowed = userRoles.includes('KEPALA_MADRASAH');
          } else if (stage === 'SELESAI') {
            allowed =
              userRoles.includes('KEPALA_MADRASAH') ||
              userRoles.includes('GURU_BK') ||
              (userRoles.includes('WALI_KELAS') && (!homeroomId || homeroomId === uid)) ||
              (stage1OwnerId !== null && stage1OwnerId === uid) ||
              (reporterId !== null && reporterId === uid);
          }
        }

        if (!allowed) {
          if (stage === 'GURU_MAPEL' && stage1OwnerId !== null && stage1OwnerId !== uid) {
            return res.status(403).json({
              error: `Riwayat penanganan ini sedang ditangani oleh ${current.stage1_owner_name || 'Guru Mapel lain'} sehingga tidak dapat dihapus oleh petugas lain.`,
            });
          }
          return res.status(403).json({
            error: 'Anda tidak memiliki hak untuk menghapus riwayat penanganan siswa pada tahap ini.',
          });
        }

        const deleted = await db.deleteViolationCase(caseId);
        if (!deleted) {
          return res.status(404).json({ error: 'Riwayat penanganan siswa tidak ditemukan.' });
        }
        return res.json({ ok: true, id: caseId });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus riwayat penanganan siswa.' });
      }
    }
  );

  // Unduh Berita Acara Penanganan (.docx atau .pdf)
  router.get('/coaching/minutes/:id/export/:format', authMiddleware.requireAuth, async function (req, res) {
    try {
      const minuteId = Number(req.params.id);
      if (!Number.isInteger(minuteId) || minuteId <= 0) {
        return res.status(400).json({ error: 'ID berita acara tidak valid.' });
      }
      const format = String(req.params.format || 'pdf').toLowerCase();
      if (!['docx', 'pdf'].includes(format)) {
        return res.status(400).json({ error: 'Format berita acara harus docx atau pdf.' });
      }
      const [found, scope] = await Promise.all([
        db.getMinuteById(minuteId),
        resolveCoachingScope(db, req.user),
      ]);
      if (!found || !found.caseData) {
        return res.status(404).json({ error: 'Berita acara tidak ditemukan.' });
      }
      if (!scope.all && !scope.classIds.has(Number(found.caseData.class_id))) {
        return res.status(403).json({ error: 'Anda tidak memiliki akses ke berita acara untuk kelas siswa ini.' });
      }
      const settings = await db.getSettings();
      const safeDoc = found.minute.document_number.replace(/[^a-zA-Z0-9_-]/g, '_');

      if (format === 'docx') {
        return await sendBeritaAcaraWord({
          res,
          filename: 'berita-acara-' + safeDoc + '.docx',
          settings,
          minute: found.minute,
          caseData: found.caseData,
        });
      }
      return sendBeritaAcaraPdf({
        res,
        filename: 'berita-acara-' + safeDoc + '.pdf',
        settings,
        minute: found.minute,
        caseData: found.caseData,
      });
    } catch (err) {
      return res.status(500).json({ error: 'Gagal mengunduh berita acara.' });
    }
  });

  // Catatan Positif (Sosial, Organisasi, Kerajinan, Ketertiban)
  router.get('/coaching/positives', authMiddleware.requireAuth, async function (req, res) {
    try {
      const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
      const aspect = req.query.aspect ? String(req.query.aspect).trim().toUpperCase() : undefined;
      const semester = parseSemesterParam(req.query.semester);
      const [allPositives, scope] = await Promise.all([
        db.listPositiveRecords({
          studentId: Number.isInteger(studentId) && studentId > 0 ? studentId : undefined,
          aspect,
          semester,
        }),
        resolveCoachingScope(db, req.user),
      ]);
      const positives = filterByCoachingScope(allPositives, scope);
      return res.json({ positives });
    } catch (err) {
      console.error('[SIGAP] GET /coaching/positives error:', err);
      return res.status(500).json({ error: 'Gagal memuat catatan positif.' });
    }
  });

  router.post(
    '/coaching/positives',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles([
      'GURU_MAPEL',
      'WALI_KELAS',
      'GURU_BK',
      'KEPALA_MADRASAH',
    ]),
    async function (req, res) {
      try {
        const studentId = Number(req.body.student_id);
        const aspect = String(req.body.aspect || 'SOSIAL').trim().toUpperCase();
        const manualCriteria = String(req.body.manual_criteria || '').trim();
        if (!Number.isInteger(studentId) || studentId <= 0 || !VALID_ASPECTS.includes(aspect) || manualCriteria.length < 3) {
          return res.status(400).json({ error: 'Siswa, aspek catatan positif, dan kriteria manual wajib diisi.' });
        }
        const [student, scope] = await Promise.all([
          db.findStudentById(studentId),
          resolveCoachingScope(db, req.user),
        ]);
        if (!student) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        if (!scope.all && !scope.classIds.has(Number(student.class_id))) {
          return res.status(403).json({
            error: 'Anda hanya dapat mencatat catatan positif untuk siswa di kelas sesuai penugasan Anda.',
          });
        }
        const semester = parseSemesterParam(req.body.semester);
        const record = await db.createPositiveRecord({
          student_id: studentId,
          aspect,
          manual_criteria: manualCriteria,
          description: req.body.description || '',
          recorded_on: req.body.recorded_on,
          semester,
          recorded_by: req.user.id,
        });
        if (!record) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return res.status(201).json({ positive: record });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menyimpan catatan positif.' });
      }
    }
  );

  // Prestasi Siswa (Sekolah s.d. Internasional — HANYA OLEH WALI KELAS)
  router.get('/coaching/achievements', authMiddleware.requireAuth, async function (req, res) {
    try {
      const studentId = req.query.studentId ? Number(req.query.studentId) : undefined;
      const level = req.query.level ? String(req.query.level).trim().toUpperCase() : undefined;
      const semester = parseSemesterParam(req.query.semester);
      const [allAchievements, scope] = await Promise.all([
        db.listAchievements({
          studentId: Number.isInteger(studentId) && studentId > 0 ? studentId : undefined,
          level,
          semester,
        }),
        resolveCoachingScope(db, req.user),
      ]);
      const achievements = filterByCoachingScope(allAchievements, scope);
      return res.json({ achievements });
    } catch (err) {
      console.error('[SIGAP] GET /coaching/achievements error:', err);
      return res.status(500).json({ error: 'Gagal memuat daftar prestasi siswa.' });
    }
  });

  router.post(
    '/coaching/achievements',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['WALI_KELAS']),
    async function (req, res) {
      try {
        const studentId = Number(req.body.student_id);
        const title = String(req.body.title || '').trim();
        const level = String(req.body.level || 'SEKOLAH').trim().toUpperCase();
        const rankResult = String(req.body.rank_result || '').trim();
        if (!Number.isInteger(studentId) || studentId <= 0 || title.length < 3 || !VALID_LEVELS.includes(level) || !rankResult) {
          return res.status(400).json({
            error: 'Siswa, nama kejuaraan/prestasi, tingkat (Sekolah s.d. Internasional), dan capaian peringkat wajib diisi.',
          });
        }
        const [student, classes] = await Promise.all([
          db.findStudentById(studentId),
          db.listClasses(),
        ]);
        if (!student) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });

        const uid = Number(req.user.id);
        const studentClass = classes.find((c) => Number(c.id) === Number(student.class_id));
        const myHomeroomClasses = classes.filter((c) => Number(c.homeroom_teacher_id) === uid);
        if (!studentClass || Number(studentClass.homeroom_teacher_id) !== uid) {
          if (myHomeroomClasses.length === 0) {
            return res.status(403).json({
              error: 'Anda belum ditugaskan sebagai Wali Kelas di kelas mana pun sehingga tidak dapat mencatat prestasi siswa.',
            });
          }
          return res.status(403).json({
            error:
              'Wali Kelas hanya dapat mencatat prestasi untuk siswa di kelas perwaliannya (' +
              myHomeroomClasses.map((c) => c.name).join(', ') +
              ').',
          });
        }

        const semester = parseSemesterParam(req.body.semester);
        const achievement = await db.createAchievement({
          student_id: studentId,
          title,
          level,
          rank_result: rankResult,
          organizer: req.body.organizer || '',
          achieved_on: req.body.achieved_on,
          semester,
          certificate_note: req.body.certificate_note || '',
          recorded_by: req.user.id,
        });
        if (!achievement) return res.status(404).json({ error: 'Siswa tidak ditemukan.' });
        return res.status(201).json({ achievement });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mencatat prestasi siswa.' });
      }
    }
  );

  // Ekspor Rekap Pembinaan (cases | positives | achievements)
  router.get('/coaching/export/:format', authMiddleware.requireAuth, async function (req, res) {
    try {
      const format = String(req.params.format || 'xlsx').toLowerCase();
      if (!['xlsx', 'docx', 'pdf'].includes(format)) {
        return res.status(400).json({ error: 'Format ekspor tidak didukung.' });
      }
      const tab = String(req.query.tab || 'cases').toLowerCase();
      const semester = parseSemesterParam(req.query.semester);
      const [settings, scope] = await Promise.all([
        db.getSettings(),
        resolveCoachingScope(db, req.user),
      ]);
      const footerLines = [
        'Wonosari, ' + new Date().toISOString().slice(0, 10),
        'Petugas Pembinaan Siswa,',
        req.user.full_name,
      ];

      let title = '';
      let subtitle =
        (settings.school_name || 'MAN 1 Gunungkidul') +
        ' · Tahun Ajaran ' +
        (settings.active_academic_year || '2026/2027') +
        (semester ? ' · Semester ' + (semester === 'GENAP' ? 'Genap' : 'Ganjil') : '');
      let columns = [];
      let rows = [];
      let filenameBase = 'rekap-pembinaan';

      if (tab === 'positives') {
        const aspect = req.query.aspect ? String(req.query.aspect).trim().toUpperCase() : undefined;
        const list = filterByCoachingScope(await db.listPositiveRecords({ aspect, semester }), scope);
        title = 'REKAP CATATAN PERILAKU POSITIF SISWA';
        filenameBase = 'rekap-catatan-positif';
        columns = [
          { key: 'no', label: 'No', width: 5, align: 'right' },
          { key: 'recorded_on', label: 'Tanggal', width: 12 },
          { key: 'nis', label: 'NIS', width: 11 },
          { key: 'student_name', label: 'Nama Siswa', width: 24 },
          { key: 'class_name', label: 'Kelas', width: 12 },
          { key: 'aspect', label: 'Aspek', width: 14 },
          { key: 'manual_criteria', label: 'Kriteria Positif', width: 30 },
          { key: 'recorder_name', label: 'Pencatat', width: 18 },
        ];
        rows = list.map((p, idx) => ({
          no: idx + 1,
          recorded_on: p.recorded_on,
          nis: p.nis,
          student_name: p.student_name,
          class_name: p.class_name,
          aspect: p.aspect,
          manual_criteria: p.manual_criteria,
          recorder_name: p.recorder_name,
        }));
      } else if (tab === 'achievements') {
        const level = req.query.level ? String(req.query.level).trim().toUpperCase() : undefined;
        const list = filterByCoachingScope(await db.listAchievements({ level, semester }), scope);
        title = 'REKAP PRESTASI PESERTA DIDIK (INPUT WALI KELAS)';
        filenameBase = 'rekap-prestasi-siswa';
        columns = [
          { key: 'no', label: 'No', width: 5, align: 'right' },
          { key: 'achieved_on', label: 'Tanggal', width: 12 },
          { key: 'nis', label: 'NIS', width: 11 },
          { key: 'student_name', label: 'Nama Siswa', width: 22 },
          { key: 'class_name', label: 'Kelas', width: 11 },
          { key: 'level', label: 'Tingkat', width: 14 },
          { key: 'title', label: 'Kejuaraan / Prestasi', width: 26 },
          { key: 'rank_result', label: 'Capaian', width: 16 },
          { key: 'recorder_name', label: 'Wali Kelas', width: 18 },
        ];
        rows = list.map((a, idx) => ({
          no: idx + 1,
          achieved_on: a.achieved_on,
          nis: a.nis,
          student_name: a.student_name,
          class_name: a.class_name,
          level: a.level,
          title: a.title,
          rank_result: a.rank_result,
          recorder_name: a.recorder_name,
        }));
      } else {
        const stage = req.query.stage ? String(req.query.stage).trim().toUpperCase() : undefined;
        const severity = req.query.severity ? String(req.query.severity).trim().toUpperCase() : undefined;
        const list = filterByCoachingScope(await db.listViolationCases({ stage, severity, semester }), scope);
        title = 'REKAP KASUS PELANGGARAN & PEMBINAAN BERJENJANG';
        filenameBase = 'rekap-pelanggaran-berjenjang';
        columns = [
          { key: 'no', label: 'No', width: 5, align: 'right' },
          { key: 'occurred_on', label: 'Tanggal', width: 12 },
          { key: 'nis', label: 'NIS', width: 11 },
          { key: 'student_name', label: 'Nama Siswa', width: 22 },
          { key: 'class_name', label: 'Kelas', width: 11 },
          { key: 'severity', label: 'Kategori', width: 10 },
          { key: 'manual_criteria', label: 'Kriteria Pelanggaran', width: 26 },
          { key: 'stage_label', label: 'Tahap Saat Ini', width: 20 },
          { key: 'progress', label: 'Eskalasi (M/W/BK)', width: 15 },
          { key: 'final_decision', label: 'Keputusan', width: 18 },
        ];
        rows = list.map((c, idx) => ({
          no: idx + 1,
          occurred_on: c.occurred_on,
          nis: c.nis,
          student_name: c.student_name,
          class_name: c.class_name,
          severity: c.severity,
          manual_criteria: c.manual_criteria,
          stage_label: STAGE_LABEL_TEXT[c.current_stage] || c.current_stage,
          progress: `${c.mapel_count}/3 · ${c.walikelas_count}/3 · ${c.bk_count}/3`,
          final_decision: c.final_decision && c.final_decision !== 'BELUM_ADA' ? c.final_decision : '-',
        }));
      }

      if (format === 'xlsx') {
        return await sendExcelWorkbook({
          res,
          filename: filenameBase + '.xlsx',
          title,
          subtitle,
          columns,
          rows,
        });
      }
      if (format === 'docx') {
        return await sendWordDocument({
          res,
          filename: filenameBase + '.docx',
          title,
          subtitle,
          columns,
          rows,
          footerLines,
          settings,
        });
      }
      return sendPdfDocument({
        res,
        filename: filenameBase + '.pdf',
        title,
        subtitle,
        columns,
        rows,
        landscape: true,
        footerLines,
        settings,
      });
    } catch (err) {
      console.error('[SIGAP] GET /coaching/export error:', err);
      return res.status(500).json({ error: 'Gagal mengekspor data pembinaan siswa.' });
    }
  });

  return router;
}

module.exports = createCoachingRouter;
