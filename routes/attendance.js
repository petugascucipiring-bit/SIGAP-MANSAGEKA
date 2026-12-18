'use strict';

const express = require('express');
const { sendExcelWorkbook, sendWordDocument, sendPdfDocument } = require('../utils/exporter');
const {
  getWibTodayDateString,
  getDayIndexFromDate,
  doesDateMatchScheduleDay,
} = require('../utils/schedule');
const {
  resolveUserClassScope,
  canAccessAttendanceAssignment,
} = require('../utils/accessScope');

const VALID_SCOPES = ['WALI_KELAS', 'GURU_MAPEL'];
const VALID_STATUSES = ['HADIR', 'IZIN', 'SAKIT', 'ALPA'];

function createAttendanceRouter(db, authMiddleware) {
  const router = express.Router();

  // Sesi Pertemuan Guru Mapel (Nomor Pertemuan Otomatis 1, 2, 3, ... dimulai dari 1 pada setiap semester aktif)
  router.get(
    '/attendance/sessions',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL']),
    async function (req, res) {
      try {
        const assignmentId = Number(req.query.assignmentId);
        if (!assignmentId) {
          return res.status(400).json({ error: 'assignmentId wajib dipilih.' });
        }
        const assignment = await db.findTeachingAssignmentById(assignmentId);
        if (!assignment) {
          return res.status(404).json({ error: 'Jadwal mata pelajaran tidak ditemukan.' });
        }
        const settings = await db.getSettings();
        const rawSem = String(req.query.semester || settings.active_semester || 'GANJIL')
          .trim()
          .toUpperCase();
        const semester = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
        const academicYear = String(
          req.query.academicYear || settings.active_academic_year || '2026/2027'
        ).trim();
        const sessions = await db.listSubjectSessions(assignmentId, {
          academicYear,
          semester,
        });
        const maxMeeting = sessions.reduce(function (m, s) {
          return Math.max(m, Number(s.meeting_number || 0));
        }, 0);
        return res.json({
          assignment,
          sessions,
          semester,
          academicYear,
          nextMeetingNumber: maxMeeting + 1,
        });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memuat sesi pertemuan mapel.' });
      }
    }
  );

  router.post(
    '/attendance/sessions',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL']),
    async function (req, res) {
      try {
        const assignmentId = Number(req.body.assignment_id);
        if (!assignmentId) {
          return res.status(400).json({ error: 'Penugasan mapel wajib dipilih.' });
        }
        const assignment = await db.findTeachingAssignmentById(assignmentId);
        if (!assignment) {
          return res.status(404).json({ error: 'Jadwal mata pelajaran tidak ditemukan.' });
        }
        if (Number(assignment.teacher_id) !== Number(req.user.id)) {
          return res.status(403).json({
            error: 'Jadwal mata pelajaran ini diampu oleh guru lain.',
          });
        }
        const targetDate = String(req.body.session_date || getWibTodayDateString()).slice(0, 10);
        const dayCheck = doesDateMatchScheduleDay(targetDate, assignment.day_of_week);
        if (!dayCheck.valid) {
          return res.status(403).json({
            error:
              'Pertemuan mapel hanya dapat dibuat sesuai hari pada jadwal mengajar. ' +
              dayCheck.reason,
          });
        }
        const settings = await db.getSettings();
        const rawSem = String(req.body.semester || settings.active_semester || 'GANJIL')
          .trim()
          .toUpperCase();
        const semester = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
        const academicYear = String(
          req.body.academic_year || settings.active_academic_year || '2026/2027'
        ).trim();
        const session = await db.createNextSubjectSession({
          assignmentId,
          sessionDate: targetDate,
          topic: req.body.topic || '',
          academicYear,
          semester,
          userId: req.user.id,
        });
        return res.status(201).json({ session });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal membuat sesi pertemuan berikutnya.' });
      }
    }
  );

  router.get(
    '/attendance',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['WALI_KELAS', 'GURU_MAPEL']),
    async function (req, res) {
      try {
        const scope = VALID_SCOPES.includes(req.query.scope) ? req.query.scope : 'WALI_KELAS';
        let classId = req.query.classId ? Number(req.query.classId) : undefined;
        const sessionId = req.query.sessionId ? Number(req.query.sessionId) : undefined;
        const date = req.query.date ? String(req.query.date) : undefined;

        if (scope === 'GURU_MAPEL') {
          if (!req.user.roles.includes('GURU_MAPEL')) {
            return res.status(403).json({ error: 'Hanya Guru Mapel yang dapat mengakses lembar absensi mapel.' });
          }
          if (!sessionId) {
            return res.json({ records: [] });
          }
          const session = await db.findSubjectSessionById(sessionId);
          if (!session) {
            return res.status(404).json({ error: 'Sesi pertemuan tidak ditemukan.' });
          }
          const assign = await db.findTeachingAssignmentById(session.assignment_id);
          if (!assign || Number(assign.teacher_id) !== Number(req.user.id)) {
            return res.status(403).json({ error: 'Anda tidak mengampu jadwal mata pelajaran ini.' });
          }
          classId = assign.class_id;
        } else {
          if (!req.user.roles.includes('WALI_KELAS')) {
            return res.status(403).json({ error: 'Hanya Wali Kelas yang dapat mengakses lembar absensi harian kelas.' });
          }
          if (classId) {
            const classes = await db.listClasses();
            const targetClass = classes.find((c) => Number(c.id) === Number(classId));
            if (!targetClass) {
              return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
            }
            if (Number(targetClass.homeroom_teacher_id) !== Number(req.user.id)) {
              return res.status(403).json({
                error: 'Anda hanya dapat mengakses lembar absensi harian untuk kelas perwalian Anda.',
              });
            }
          } else {
            return res.json({ records: [] });
          }
        }

        const records = await db.getAttendanceSheet({ scope, classId, sessionId, date });
        return res.json({ records });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memuat lembar absensi.' });
      }
    }
  );

  router.post(
    '/attendance/bulk',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['WALI_KELAS', 'GURU_MAPEL']),
    async function (req, res) {
      try {
        const scope = String(req.body.scope || 'WALI_KELAS').toUpperCase();
        let classId = Number(req.body.class_id);
        const sessionId = req.body.session_id ? Number(req.body.session_id) : null;
        let date = String(req.body.attendance_date || '').slice(0, 10);
        const records = Array.isArray(req.body.records) ? req.body.records : [];

        if (scope === 'GURU_PIKET') {
          return res.status(403).json({ error: 'Peran Guru Piket telah dihapus dan tidak berhak melakukan absensi siswa.' });
        }
        if (!VALID_SCOPES.includes(scope)) {
          return res.status(400).json({ error: 'Jenis absensi tidak valid.' });
        }
        if (scope === 'WALI_KELAS' && !req.user.roles.includes('WALI_KELAS')) {
          return res.status(403).json({ error: 'Hanya Wali Kelas yang dapat mengisi absensi harian kelas.' });
        }
        if (scope === 'GURU_MAPEL' && !req.user.roles.includes('GURU_MAPEL')) {
          return res.status(403).json({ error: 'Hanya Guru Mapel yang dapat mengisi absensi pertemuan mapel.' });
        }
        if (scope === 'WALI_KELAS') {
          const day = getDayIndexFromDate(date);
          if (day === null) {
            return res.status(400).json({ error: 'Tanggal absensi Wali Kelas tidak valid.' });
          }
          if (day === 0 || day === 6) {
            return res.status(400).json({ error: 'Absensi Wali Kelas hanya berlaku hari Senin hingga Jumat.' });
          }
          if (!classId) {
            return res.status(400).json({ error: 'Kelas wajib dipilih.' });
          }
          const classes = await db.listClasses();
          const targetClass = classes.find((c) => Number(c.id) === Number(classId));
          if (!targetClass) {
            return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
          }
          if (Number(targetClass.homeroom_teacher_id) !== Number(req.user.id)) {
            return res.status(403).json({
              error: 'Wali Kelas hanya dapat melakukan absensi harian untuk siswa di kelas perwaliannya sendiri.',
            });
          }
        }
        let sessionSemester;
        let sessionYear;
        if (scope === 'GURU_MAPEL') {
          if (!sessionId) {
            return res.status(400).json({ error: 'Pilih atau buat nomor pertemuan terlebih dahulu.' });
          }
          const session = await db.findSubjectSessionById(sessionId);
          if (!session) {
            return res.status(404).json({ error: 'Sesi pertemuan mapel tidak ditemukan.' });
          }
          const assign = await db.findTeachingAssignmentById(session.assignment_id);
          if (!assign) {
            return res.status(404).json({ error: 'Jadwal mapel untuk pertemuan ini tidak ditemukan.' });
          }
          if (Number(assign.teacher_id) !== Number(req.user.id)) {
            return res.status(403).json({ error: 'Absensi pertemuan ini hanya dapat diisi oleh guru pengampu mapel terkait.' });
          }
          classId = assign.class_id;
          date = session.session_date || date;
          sessionSemester = session.semester;
          sessionYear = session.academic_year;
          const dayCheck = doesDateMatchScheduleDay(date, assign.day_of_week);
          if (!dayCheck.valid) {
            return res.status(403).json({
              error:
                'Absensi mapel hanya dapat diisi sesuai hari pada jadwal mengajar. ' +
                dayCheck.reason,
            });
          }
        }
        if (!classId || records.length === 0) {
          return res.status(400).json({ error: 'Kelas dan daftar siswa wajib diisi.' });
        }

        const sanitized = [];
        for (const r of records) {
          const sid = Number(r.student_id);
          const st = String(r.status || 'HADIR').toUpperCase();
          if (!sid || !VALID_STATUSES.includes(st)) {
            return res.status(400).json({ error: 'Status kehadiran harus HADIR, IZIN, SAKIT, atau ALPA.' });
          }
          sanitized.push({
            student_id: sid,
            status: st,
            keterangan: String(r.keterangan || '').slice(0, 255),
          });
        }

        const rawSem = req.body.semester ? String(req.body.semester).trim().toUpperCase() : sessionSemester;
        const normalizedSem = rawSem === 'GANJIL' || rawSem === 'GENAP' ? rawSem : undefined;

        const result = await db.saveAttendanceBatch({
          scope,
          classId,
          sessionId,
          date,
          academicYear: req.body.academic_year || sessionYear,
          semester: normalizedSem,
          records: sanitized,
          userId: req.user.id,
        });
        return res.json({ message: 'Absensi berhasil disimpan.', ...result });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menyimpan absensi.' });
      }
    }
  );

  router.get('/attendance/recap', authMiddleware.requireAuth, async function (req, res) {
    try {
      const periodType = String(req.query.periodType || 'BULANAN').toUpperCase();
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      const assignmentId = req.query.assignmentId ? Number(req.query.assignmentId) : undefined;
      const userScope = await resolveUserClassScope(db, req.user);

      if (classId && (!Number.isInteger(classId) || classId <= 0)) {
        return res.status(400).json({ error: 'ID kelas tidak valid.' });
      }
      if (assignmentId && (!Number.isInteger(assignmentId) || assignmentId <= 0)) {
        return res.status(400).json({ error: 'ID jadwal mata pelajaran tidak valid.' });
      }
      if (!userScope.all && classId && !userScope.classIds.has(classId)) {
        return res.status(403).json({
          error: 'Anda hanya dapat melihat rekap absensi pada kelas yang Anda ajar/ampu.',
        });
      }
      if (assignmentId) {
        const assignment = await db.findTeachingAssignmentById(assignmentId);
        if (!assignment) {
          return res.status(404).json({ error: 'Jadwal mata pelajaran tidak ditemukan.' });
        }
        if (!canAccessAttendanceAssignment(userScope, req.user, assignment)) {
          return res.status(403).json({
            error: 'Anda tidak memiliki akses ke rekap absensi jadwal mata pelajaran tersebut.',
          });
        }
      }

      const recap = await db.getAttendanceRecap({
        scope: req.query.scope || 'ALL',
        classId,
        allowedClassIds: userScope.all ? undefined : Array.from(userScope.classIds),
        assignmentId,
        periodType,
        date: req.query.date || getWibTodayDateString(),
        month: req.query.month,
        semester: req.query.semester,
        academicYear: req.query.academicYear,
      });
      return res.json({ recap });
    } catch (err) {
      console.error('[SIGAP] GET /attendance/recap error:', err);
      return res.status(500).json({ error: 'Gagal memuat rekapitulasi absensi.' });
    }
  });

  router.get('/attendance/export/:format', authMiddleware.requireAuth, async function (req, res) {
    try {
      const format = String(req.params.format || 'xlsx').toLowerCase();
      const periodType = String(req.query.periodType || 'BULANAN').toUpperCase();
      const scope = String(req.query.scope || 'ALL').toUpperCase();
      const classId = req.query.classId ? Number(req.query.classId) : undefined;
      const assignmentId = req.query.assignmentId ? Number(req.query.assignmentId) : undefined;
      const targetDate = String(req.query.date || getWibTodayDateString()).slice(0, 10);

      if (classId && (!Number.isInteger(classId) || classId <= 0)) {
        return res.status(400).json({ error: 'ID kelas tidak valid.' });
      }
      if (assignmentId && (!Number.isInteger(assignmentId) || assignmentId <= 0)) {
        return res.status(400).json({ error: 'ID jadwal mata pelajaran tidak valid.' });
      }

      const [userScope, assignment] = await Promise.all([
        resolveUserClassScope(db, req.user),
        assignmentId ? db.findTeachingAssignmentById(assignmentId) : Promise.resolve(null),
      ]);

      if (!userScope.all && classId && !userScope.classIds.has(classId)) {
        return res.status(403).json({
          error: 'Anda hanya dapat mengekspor rekap absensi pada kelas yang Anda ajar/ampu.',
        });
      }
      if (assignmentId) {
        if (!assignment) {
          return res.status(404).json({ error: 'Jadwal mata pelajaran tidak ditemukan.' });
        }
        if (!canAccessAttendanceAssignment(userScope, req.user, assignment)) {
          return res.status(403).json({
            error: 'Anda tidak memiliki akses untuk mengekspor rekap absensi jadwal tersebut.',
          });
        }
      }

      const [recap, settings, classes] = await Promise.all([
        db.getAttendanceRecap({
          scope,
          classId,
          allowedClassIds: userScope.all ? undefined : Array.from(userScope.classIds),
          assignmentId,
          periodType,
          date: targetDate,
          month: req.query.month,
          semester: req.query.semester,
          academicYear: req.query.academicYear,
        }),
        db.getSettings(),
        db.listClasses(),
      ]);

      const cls = classId ? classes.find((c) => c.id === classId) : null;

      const columns = [
        { key: 'nis', label: 'NIS', width: 12 },
        { key: 'full_name', label: 'Nama Lengkap', width: 28 },
        { key: 'class_name', label: 'Kelas', width: 10 },
        { key: 'HADIR', label: 'Hadir', width: 9, align: 'right' },
        { key: 'IZIN', label: 'Izin', width: 9, align: 'right' },
        { key: 'SAKIT', label: 'Sakit', width: 9, align: 'right' },
        { key: 'ALPA', label: 'Alpa', width: 9, align: 'right' },
        { key: 'total', label: 'Total', width: 9, align: 'right' },
        { key: 'persentase_str', label: 'Kehadiran', width: 12, align: 'right' },
      ];

      const rows = recap.map((r) => ({
        ...r,
        persentase_str: r.persentase + '%',
      }));

      const scopeLabel =
        scope === 'WALI_KELAS'
          ? 'Wali Kelas'
          : scope === 'GURU_MAPEL'
            ? assignment
              ? 'Guru Mapel (' + assignment.subject_name + ')'
              : 'Guru Mapel'
            : 'Semua Jenis Absensi';

      const periodDetail =
        periodType === 'HARIAN'
          ? 'Tanggal ' + targetDate
          : periodType === 'BULANAN'
            ? 'Bulan ' + (req.query.month || getWibTodayDateString().slice(0, 7))
            : periodType === 'SEMESTER'
              ? 'Semester ' + (req.query.semester || settings.active_semester) + ' · TA ' + (req.query.academicYear || settings.active_academic_year)
              : 'Tahun Ajaran ' + (req.query.academicYear || settings.active_academic_year);

      const title = 'REKAPITULASI ABSENSI SISWA (' + periodType + ')';
      const subtitle =
        (settings.school_name || 'MAN 1 Gunungkidul') +
        ' · ' +
        scopeLabel +
        (cls ? ' · Kelas ' + cls.name : userScope.all ? ' · Semua Kelas' : ' · Kelas Ampuan') +
        ' · ' +
        periodDetail;

      const footerLines = [
        'Wonosari, ' + getWibTodayDateString(),
        'Mengetahui, Kepala Madrasah',
        settings.headmaster_name || '(......................................)',
        settings.headmaster_nip ? 'NIP. ' + settings.headmaster_nip : '',
      ].filter(Boolean);

      if (format === 'xlsx') {
        return await sendExcelWorkbook({
          res,
          filename: 'rekap-absensi-mansageka.xlsx',
          title,
          subtitle,
          columns,
          rows,
        });
      }
      if (format === 'docx') {
        return await sendWordDocument({
          res,
          filename: 'rekap-absensi-mansageka.docx',
          title,
          subtitle,
          columns,
          rows,
          footerLines,
          settings,
        });
      }
      if (format === 'pdf') {
        return sendPdfDocument({
          res,
          filename: 'rekap-absensi-mansageka.pdf',
          title,
          subtitle,
          columns,
          rows,
          landscape: false,
          footerLines,
          settings,
        });
      }
      return res.status(400).json({ error: 'Format ekspor tidak didukung (gunakan xlsx, docx, atau pdf).' });
    } catch (err) {
      console.error('[SIGAP] GET /attendance/export error:', err);
      return res.status(500).json({ error: 'Gagal mengekspor rekapitulasi absensi.' });
    }
  });

  return router;
}

module.exports = createAttendanceRouter;
