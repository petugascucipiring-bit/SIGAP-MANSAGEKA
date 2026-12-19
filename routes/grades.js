'use strict';

const express = require('express');
const { sendExcelWorkbook, sendWordDocument, sendPdfDocument } = require('../utils/exporter');
const {
  getWibTodayDateString,
  getDayNameFromDate,
  doesDateMatchScheduleDay,
} = require('../utils/schedule');
const {
  resolveUserClassScope,
  evaluateSubjectGradeReadAccess,
  evaluateClassGradeRecapAccess,
} = require('../utils/accessScope');

const KKM_SCORE = 75;

async function evaluateTeacherGradeAccess(db, user, subjectId, classId) {
  const todayDate = getWibTodayDateString();
  const todayDay = getDayNameFromDate(todayDate);
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  if (!roles.includes('GURU_MAPEL')) {
    return {
      canEdit: false,
      todayDate,
      todayDay,
      scheduledDays: [],
      reason: 'Hanya Guru Mata Pelajaran yang berhak mengisi nilai siswa.',
    };
  }
  const assignments = await db.listTeachingAssignments({
    teacherId: user.id,
    classId: Number(classId),
  });
  const matched = assignments.filter(
    (a) => Number(a.subject_id) === Number(subjectId) && Number(a.class_id) === Number(classId)
  );
  if (matched.length === 0) {
    return {
      canEdit: false,
      todayDate,
      todayDay,
      scheduledDays: [],
      reason: 'Anda tidak mengajar mata pelajaran ini di kelas tersebut.',
    };
  }
  const scheduledDays = matched.map((a) => a.day_of_week || 'FLEKSIBEL');
  const activeMatch = matched.find((a) => doesDateMatchScheduleDay(todayDate, a.day_of_week).valid);
  if (!activeMatch) {
    return {
      canEdit: false,
      todayDate,
      todayDay,
      scheduledDays,
      reason:
        'Entry nilai hanya dapat dilakukan sesuai hari pada jadwal mengajar Anda (' +
        scheduledDays.join(', ') +
        '), sedangkan hari ini adalah ' +
        todayDay +
        '.',
    };
  }
  return {
    canEdit: true,
    todayDate,
    todayDay,
    scheduledDays,
    reason: '',
  };
}

function isValidScore(val) {
  if (val === '' || val === null || val === undefined) return true;
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 100;
}

function parseAndValidateWeights(payload) {
  const wTugas = Number(payload && payload.weight_tugas);
  const wUh = Number(payload && payload.weight_uh);
  const wUts = Number(payload && payload.weight_uts);
  const wUas = Number(payload && payload.weight_uas);
  const list = [wTugas, wUh, wUts, wUas];
  if (list.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) {
    return { error: 'Setiap bobot penilaian harus bernilai antara 0 sampai 100.' };
  }
  const total = wTugas + wUh + wUts + wUas;
  if (Math.abs(total - 100) > 0.01) {
    return { error: 'Total bobot Tugas + UH + UTS + UAS harus tepat 100% (saat ini ' + total + '%).' };
  }
  return {
    weight_tugas: Number(wTugas.toFixed(2)),
    weight_uh: Number(wUh.toFixed(2)),
    weight_uts: Number(wUts.toFixed(2)),
    weight_uas: Number(wUas.toFixed(2)),
  };
}

async function isTeacherAssignedToSubjectClass(db, user, subjectId, classId) {
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  if (!roles.includes('GURU_MAPEL')) {
    return { ok: false, reason: 'Hanya Guru Mata Pelajaran yang dapat mengubah pembobotan nilai.' };
  }
  const assignments = await db.listTeachingAssignments({
    teacherId: user.id,
    classId: Number(classId),
  });
  const matched = assignments.some(
    (a) => Number(a.subject_id) === Number(subjectId) && Number(a.class_id) === Number(classId)
  );
  if (!matched) {
    return { ok: false, reason: 'Anda tidak mengajar mata pelajaran ini di kelas tersebut.' };
  }
  return { ok: true };
}

function summarizeGradeEntries(entries) {
  const graded = entries.filter((e) => e.nilai_akhir !== null && e.nilai_akhir !== undefined);
  const scores = graded.map((e) => Number(e.nilai_akhir));
  const classAvg = scores.length
    ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
    : null;
  const maxScore = scores.length ? Math.max(...scores) : null;
  const minScore = scores.length ? Math.min(...scores) : null;
  const passedCount = scores.filter((s) => s >= KKM_SCORE).length;
  const passRate = scores.length ? Math.round((passedCount / scores.length) * 100) : 0;

  const taskDescriptions = [];
  for (let i = 1; i <= 10; i++) {
    const key = 'ket_tugas_' + i;
    const seen = new Set();
    const notes = [];
    entries.forEach((e) => {
      const txt = String(e[key] || '').trim();
      if (txt && !seen.has(txt)) {
        seen.add(txt);
        notes.push(txt);
      }
    });
    taskDescriptions.push({
      index: i,
      key,
      label: 'Tugas ' + i,
      notes,
      summary: notes.length ? notes.join('; ') : '-',
    });
  }

  return {
    summary: {
      totalStudents: entries.length,
      gradedCount: graded.length,
      classAvg,
      maxScore,
      minScore,
      passedCount,
      passRate,
      kkm: KKM_SCORE,
    },
    taskDescriptions,
  };
}

function buildGradeNotesLines(summary, taskDescriptions) {
  const lines = [];
  if (summary && summary.gradedCount > 0) {
    lines.push(
      'Statistik Kelas: ' +
        summary.gradedCount +
        '/' +
        summary.totalStudents +
        ' siswa bernilai · Rata-rata: ' +
        summary.classAvg +
        ' · Tertinggi: ' +
        summary.maxScore +
        ' · Terendah: ' +
        summary.minScore +
        ' · Ketuntasan (KKM ' +
        summary.kkm +
        '): ' +
        summary.passedCount +
        ' siswa (' +
        summary.passRate +
        '%)'
    );
  }
  const activeNotes = (taskDescriptions || []).filter((t) => t.notes.length > 0);
  if (activeNotes.length > 0) {
    activeNotes.forEach((t) => {
      lines.push(t.label + ' (T' + t.index + '): ' + t.summary);
    });
  } else {
    lines.push('Belum ada keterangan tugas yang diisikan.');
  }
  return lines;
}

function createGradesRouter(db, authMiddleware) {
  const router = express.Router();

  router.get(
    '/grades/sheet',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL', 'WALI_KELAS', 'ADMIN']),
    async function (req, res) {
      try {
        const subjectId = Number(req.query.subjectId);
        const classId = Number(req.query.classId);
        if (!Number.isInteger(subjectId) || subjectId <= 0 || !Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Mata pelajaran dan kelas wajib dipilih.' });
        }
        const semester = req.query.semester ? String(req.query.semester).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }
        const [subjects, classes, userScope] = await Promise.all([
          db.listSubjects(),
          db.listClasses(),
          resolveUserClassScope(db, req.user),
        ]);
        if (!subjects.some((s) => s.id === subjectId)) {
          return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
        }
        if (!classes.some((c) => c.id === classId)) {
          return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        }
        const readCheck = evaluateSubjectGradeReadAccess(userScope, req.user, subjectId, classId);
        if (!readCheck.allowed) {
          return res.status(403).json({ error: readCheck.reason });
        }
        const [rows, scheduleAccess, weights] = await Promise.all([
          db.getGradeSheet({
            subjectId,
            classId,
            academicYear: req.query.academicYear ? String(req.query.academicYear).trim() : undefined,
            semester,
          }),
          evaluateTeacherGradeAccess(db, req.user, subjectId, classId),
          db.getGradeWeights({
            subjectId,
            classId,
            academicYear: req.query.academicYear ? String(req.query.academicYear).trim() : undefined,
            semester,
          }),
        ]);
        const stats = summarizeGradeEntries(rows);
        return res.json({
          entries: rows,
          summary: stats.summary,
          taskDescriptions: stats.taskDescriptions,
          scheduleAccess,
          weights,
        });
      } catch (err) {
        console.error('[SIGAP] GET /grades/sheet error:', err);
        return res.status(500).json({ error: 'Gagal memuat lembar nilai siswa.' });
      }
    }
  );

  router.put(
    '/grades/weights',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL']),
    async function (req, res) {
      try {
        const subjectId = Number(req.body.subject_id);
        const classId = Number(req.body.class_id);
        if (!Number.isInteger(subjectId) || subjectId <= 0 || !Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Mata pelajaran dan kelas wajib dipilih.' });
        }
        const semester = req.body.semester ? String(req.body.semester).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }
        const parsed = parseAndValidateWeights(req.body);
        if (parsed.error) {
          return res.status(400).json({ error: parsed.error });
        }
        const [subjects, classes] = await Promise.all([db.listSubjects(), db.listClasses()]);
        if (!subjects.some((s) => s.id === subjectId)) {
          return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
        }
        if (!classes.some((c) => c.id === classId)) {
          return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        }
        const assignCheck = await isTeacherAssignedToSubjectClass(db, req.user, subjectId, classId);
        if (!assignCheck.ok) {
          return res.status(403).json({ error: assignCheck.reason });
        }
        const weights = await db.saveGradeWeights({
          subjectId,
          classId,
          academicYear: req.body.academic_year ? String(req.body.academic_year).trim() : undefined,
          semester,
          ...parsed,
          updatedBy: req.user.id,
        });
        return res.json({ message: 'Pembobotan nilai berhasil diperbarui.', weights });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menyimpan pembobotan nilai.' });
      }
    }
  );

  router.delete(
    '/grades/weights',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL']),
    async function (req, res) {
      try {
        const subjectId = Number(req.query.subjectId || req.body.subject_id);
        const classId = Number(req.query.classId || req.body.class_id);
        if (!Number.isInteger(subjectId) || subjectId <= 0 || !Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Mata pelajaran dan kelas wajib dipilih.' });
        }
        const semesterRaw = req.query.semester || req.body.semester;
        const semester = semesterRaw ? String(semesterRaw).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }
        const assignCheck = await isTeacherAssignedToSubjectClass(db, req.user, subjectId, classId);
        if (!assignCheck.ok) {
          return res.status(403).json({ error: assignCheck.reason });
        }
        const academicYear = req.query.academicYear || req.body.academic_year;
        const weights = await db.resetGradeWeights({
          subjectId,
          classId,
          academicYear: academicYear ? String(academicYear).trim() : undefined,
          semester,
        });
        return res.json({ message: 'Bobot penilaian dikembalikan ke pengaturan default Administrator.', weights });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal mereset pembobotan nilai.' });
      }
    }
  );

  router.get(
    '/grades/class-recap',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'ADMIN']),
    async function (req, res) {
      try {
        const classId = Number(req.query.classId);
        if (!Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Kelas wajib dipilih.' });
        }
        const semester = req.query.semester ? String(req.query.semester).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }
        const [classes, userScope] = await Promise.all([
          db.listClasses(),
          resolveUserClassScope(db, req.user),
        ]);
        const cls = classes.find((c) => c.id === classId);
        if (!cls) {
          return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        }
        const recapCheck = evaluateClassGradeRecapAccess(userScope, req.user, classId);
        if (!recapCheck.allowed) {
          return res.status(403).json({
            error: recapCheck.reason,
          });
        }
        const data = await db.getGradeClassRecap({
          classId,
          academicYear: req.query.academicYear ? String(req.query.academicYear).trim() : undefined,
          semester,
        });
        return res.json({
          classInfo: cls,
          subjects: data.subjects,
          rows: data.rows,
        });
      } catch (err) {
        console.error('[SIGAP] GET /grades/class-recap error:', err);
        return res.status(500).json({ error: 'Gagal memuat rekap nilai lintas mata pelajaran.' });
      }
    }
  );

  router.post(
    '/grades/bulk',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL']),
    async function (req, res) {
      try {
        const subjectId = Number(req.body.subject_id);
        const classId = Number(req.body.class_id);
        const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
        if (
          !Number.isInteger(subjectId) ||
          subjectId <= 0 ||
          !Number.isInteger(classId) ||
          classId <= 0 ||
          entries.length === 0
        ) {
          return res.status(400).json({ error: 'Mata pelajaran, kelas, dan daftar nilai wajib diisi.' });
        }
        const semester = req.body.semester ? String(req.body.semester).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }

        const [subjects, classes] = await Promise.all([db.listSubjects(), db.listClasses()]);
        if (!subjects.some((s) => s.id === subjectId)) {
          return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
        }
        if (!classes.some((c) => c.id === classId)) {
          return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        }

        const access = await evaluateTeacherGradeAccess(db, req.user, subjectId, classId);
        if (!access.canEdit) {
          return res.status(403).json({ error: access.reason });
        }

        for (const item of entries) {
          const sid = Number(item.student_id);
          if (!Number.isInteger(sid) || sid <= 0) {
            return res.status(400).json({ error: 'ID siswa pada daftar nilai tidak valid.' });
          }
          for (let i = 1; i <= 10; i++) {
            if (!isValidScore(item['tugas_' + i])) {
              return res.status(400).json({ error: 'Nilai Tugas harus antara 0 sampai 100.' });
            }
          }
          for (let i = 1; i <= 4; i++) {
            if (!isValidScore(item['uh_' + i])) {
              return res.status(400).json({ error: 'Nilai Ulangan Harian harus antara 0 sampai 100.' });
            }
          }
          if (!isValidScore(item.uts) || !isValidScore(item.uas)) {
            return res.status(400).json({ error: 'Nilai UTS dan UAS harus antara 0 sampai 100.' });
          }
        }

        const academicYear = req.body.academic_year ? String(req.body.academic_year).trim() : undefined;
        if (req.body.weights && typeof req.body.weights === 'object') {
          const parsedWeights = parseAndValidateWeights(req.body.weights);
          if (parsedWeights.error) {
            return res.status(400).json({ error: parsedWeights.error });
          }
          await db.saveGradeWeights({
            subjectId,
            classId,
            academicYear,
            semester,
            ...parsedWeights,
            updatedBy: req.user.id,
          });
        }

        const result = await db.saveGradeBatch({
          subjectId,
          classId,
          teacherId: req.user.id,
          academicYear,
          semester,
          entries,
        });
        return res.json({ message: 'Nilai berhasil disimpan.', ...result });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menyimpan daftar nilai.' });
      }
    }
  );

  router.get(
    '/grades/export/:format',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'ADMIN']),
    async function (req, res) {
      try {
        const format = String(req.params.format || 'xlsx').toLowerCase();
        if (!['xlsx', 'docx', 'pdf'].includes(format)) {
          return res.status(400).json({ error: 'Format ekspor tidak didukung.' });
        }
        const mode = String(req.query.mode || 'detail').toLowerCase();
        const classId = Number(req.query.classId);
        if (!Number.isInteger(classId) || classId <= 0) {
          return res.status(400).json({ error: 'Kelas wajib dipilih.' });
        }
        const semester = req.query.semester ? String(req.query.semester).trim().toUpperCase() : undefined;
        if (semester && !['GANJIL', 'GENAP'].includes(semester)) {
          return res.status(400).json({ error: 'Semester harus GANJIL atau GENAP.' });
        }
        const academicYear = req.query.academicYear ? String(req.query.academicYear).trim() : undefined;

        const [subjects, classes, settings, userScope] = await Promise.all([
          db.listSubjects(),
          db.listClasses(),
          db.getSettings(),
          resolveUserClassScope(db, req.user),
        ]);
        const cls = classes.find((c) => c.id === classId);
        if (!cls) {
          return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
        }

        const userRoles = Array.isArray(req.user.roles) ? req.user.roles : [];
        const isAdminExporter = userRoles.includes('ADMIN');
        const isPureBkExporter =
          userRoles.includes('GURU_BK') &&
          !isAdminExporter &&
          !userRoles.includes('GURU_MAPEL') &&
          !userRoles.includes('WALI_KELAS');

        if (mode === 'class-recap') {
          const recapCheck = evaluateClassGradeRecapAccess(userScope, req.user, classId);
          if (!recapCheck.allowed) {
            return res.status(403).json({
              error: recapCheck.reason,
            });
          }
        } else if (isPureBkExporter) {
          return res.status(403).json({
            error: 'Guru BK tidak mengajar mata pelajaran sehingga hanya dapat mengakses Rekap Nilai Lintas Mapel Kelas.',
          });
        }

        const activeYear = academicYear || settings.active_academic_year;
        const activeSem = semester || settings.active_semester;
        const footerLines = [
          'Wonosari, ' + getWibTodayDateString(),
          isAdminExporter
            ? 'Administrator Sistem,'
            : mode === 'class-recap'
            ? isPureBkExporter
              ? 'Guru Bimbingan Konseling,'
              : 'Wali Kelas / Petugas Akademik,'
            : 'Guru Mata Pelajaran,',
          req.user.full_name,
        ];

      if (mode === 'class-recap') {
        const recap = await db.getGradeClassRecap({
          classId,
          academicYear: activeYear,
          semester: activeSem,
        });
        const columns = [
          { key: 'no', label: 'No', width: 5, align: 'right' },
          { key: 'nis', label: 'NIS', width: 11 },
          { key: 'full_name', label: 'Nama Siswa', width: 24 },
        ];
        recap.subjects.forEach((s) => {
          columns.push({ key: 'subj_' + s.id, label: s.code || s.name.slice(0, 8), width: 9, align: 'right' });
        });
        columns.push({ key: 'avg_overall', label: 'Rata2', width: 9, align: 'right' });
        columns.push({ key: 'predikat', label: 'Pred', width: 7, align: 'right' });

        const rows = recap.rows.map((r, idx) => {
          const item = {
            no: idx + 1,
            nis: r.nis,
            full_name: r.full_name,
            avg_overall: r.avg_overall ?? '-',
            predikat: r.predikat || '-',
          };
          recap.subjects.forEach((s) => {
            item['subj_' + s.id] = r.scores[s.id] ?? '-';
          });
          return item;
        });

        const title = 'REKAP NILAI LINTAS MATA PELAJARAN — KELAS ' + cls.name;
        const subtitle =
          (settings.school_name || 'MAN 1 Gunungkidul') +
          ' · Tahun Ajaran ' +
          activeYear +
          ' · Semester ' +
          activeSem;
        const notesLines = recap.subjects.map((s) => (s.code || '-') + ': ' + s.name);

        if (format === 'xlsx') {
          return await sendExcelWorkbook({
            res,
            filename: 'rekap-nilai-kelas-' + cls.name.toLowerCase().replace(/\s+/g, '-') + '.xlsx',
            title,
            subtitle,
            columns,
            rows,
            notesTitle: 'Keterangan Kode Mata Pelajaran',
            notesLines,
          });
        }
        if (format === 'docx') {
          return await sendWordDocument({
            res,
            filename: 'rekap-nilai-kelas-' + cls.name.toLowerCase().replace(/\s+/g, '-') + '.docx',
            title,
            subtitle,
            columns,
            rows,
            footerLines,
            settings,
            notesTitle: 'Keterangan Kode Mata Pelajaran',
            notesLines,
          });
        }
        return sendPdfDocument({
          res,
          filename: 'rekap-nilai-kelas-' + cls.name.toLowerCase().replace(/\s+/g, '-') + '.pdf',
          title,
          subtitle,
          columns,
          rows,
          landscape: true,
          footerLines,
          settings,
          notesTitle: 'Keterangan Kode Mata Pelajaran',
          notesLines,
        });
      }

      const subjectId = Number(req.query.subjectId);
      if (!Number.isInteger(subjectId) || subjectId <= 0) {
        return res.status(400).json({ error: 'Mata pelajaran dan kelas wajib dipilih.' });
      }
      const subj = subjects.find((s) => s.id === subjectId);
      if (!subj) {
        return res.status(404).json({ error: 'Mata pelajaran tidak ditemukan.' });
      }
      const readCheck = evaluateSubjectGradeReadAccess(userScope, req.user, subjectId, classId);
      if (!readCheck.allowed) {
        return res.status(403).json({ error: readCheck.reason });
      }

      const entries = await db.getGradeSheet({
        subjectId,
        classId,
        academicYear: activeYear,
        semester: activeSem,
      });
      const stats = summarizeGradeEntries(entries);
      const notesLines = buildGradeNotesLines(stats.summary, stats.taskDescriptions);

      let columns = [];
      let rows = [];
      let titlePrefix = 'DAFTAR NILAI DETAIL';

      if (mode === 'rekap') {
        titlePrefix = 'REKAPITULASI NILAI AKHIR';
        columns = [
          { key: 'no', label: 'No', width: 5, align: 'right' },
          { key: 'nis', label: 'NIS', width: 11 },
          { key: 'full_name', label: 'Nama Siswa', width: 26 },
          { key: 'avg_tugas', label: 'Rata Tugas', width: 11, align: 'right' },
          { key: 'avg_uh', label: 'Rata UH', width: 10, align: 'right' },
          { key: 'uts', label: 'UTS', width: 8, align: 'right' },
          { key: 'uas', label: 'UAS', width: 8, align: 'right' },
          { key: 'nilai_akhir', label: 'Nilai Akhir', width: 11, align: 'right' },
          { key: 'predikat', label: 'Predikat', width: 9, align: 'right' },
          { key: 'status_kkm', label: 'Ketuntasan', width: 14 },
        ];
        rows = entries.map((e, idx) => ({
          no: idx + 1,
          nis: e.nis,
          full_name: e.full_name,
          avg_tugas: e.avg_tugas ?? '-',
          avg_uh: e.avg_uh ?? '-',
          uts: e.uts ?? '-',
          uas: e.uas ?? '-',
          nilai_akhir: e.nilai_akhir ?? '-',
          predikat: e.predikat || '-',
          status_kkm:
            e.nilai_akhir === null || e.nilai_akhir === undefined
              ? 'Belum Lengkap'
              : Number(e.nilai_akhir) >= KKM_SCORE
              ? 'Tuntas'
              : 'Belum Tuntas',
        }));
      } else {
        columns = [
          { key: 'nis', label: 'NIS', width: 10 },
          { key: 'full_name', label: 'Nama Siswa', width: 22 },
        ];
        for (let i = 1; i <= 10; i++) {
          columns.push({ key: 'tugas_' + i, label: 'T' + i, width: 5.5, align: 'right' });
        }
        for (let i = 1; i <= 4; i++) {
          columns.push({ key: 'uh_' + i, label: 'UH' + i, width: 5.5, align: 'right' });
        }
        columns.push({ key: 'uts', label: 'UTS', width: 6.5, align: 'right' });
        columns.push({ key: 'uas', label: 'UAS', width: 6.5, align: 'right' });
        columns.push({ key: 'nilai_akhir', label: 'Akhir', width: 7.5, align: 'right' });
        columns.push({ key: 'predikat', label: 'Pred', width: 6, align: 'right' });

        rows = entries.map((e) => {
          const r = {
            nis: e.nis,
            full_name: e.full_name,
            uts: e.uts ?? '-',
            uas: e.uas ?? '-',
            nilai_akhir: e.nilai_akhir ?? '-',
            predikat: e.predikat || '-',
          };
          for (let i = 1; i <= 10; i++) r['tugas_' + i] = e['tugas_' + i] ?? '-';
          for (let i = 1; i <= 4; i++) r['uh_' + i] = e['uh_' + i] ?? '-';
          return r;
        });
      }

      const title =
        titlePrefix + ' MATA PELAJARAN ' + subj.name.toUpperCase() + ' — KELAS ' + cls.name;
      const subtitle =
        (settings.school_name || 'MAN 1 Gunungkidul') +
        ' · Tahun Ajaran ' +
        activeYear +
        ' · Semester ' +
        activeSem;

      const baseFile = mode === 'rekap' ? 'rekap-nilai-mansageka' : 'daftar-nilai-mansageka';

      if (format === 'xlsx') {
        return await sendExcelWorkbook({
          res,
          filename: baseFile + '.xlsx',
          title,
          subtitle,
          columns,
          rows,
          notesTitle: 'Statistik Kelas & Keterangan Tugas (T1–T10)',
          notesLines,
        });
      }
      if (format === 'docx') {
        return await sendWordDocument({
          res,
          filename: baseFile + '.docx',
          title,
          subtitle,
          columns,
          rows,
          footerLines,
          settings,
          notesTitle: 'Statistik Kelas & Keterangan Tugas (T1–T10)',
          notesLines,
        });
      }
      return sendPdfDocument({
        res,
        filename: baseFile + '.pdf',
        title,
        subtitle,
        columns,
        rows,
        landscape: true,
        footerLines,
        settings,
        notesTitle: 'Statistik Kelas & Keterangan Tugas (T1–T10)',
        notesLines,
      });
      } catch (err) {
        console.error('[SIGAP] GET /grades/export error:', err);
        return res.status(500).json({ error: 'Gagal mengekspor nilai siswa.' });
      }
    }
  );

  return router;
}

module.exports = createGradesRouter;
