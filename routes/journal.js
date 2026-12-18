'use strict';

const express = require('express');
const { sendExcelWorkbook, sendWordDocument, sendPdfDocument } = require('../utils/exporter');
const {
  getWibTodayDateString,
  getDayIndexFromDate,
  getDayNameFromDate,
} = require('../utils/schedule');

const JOURNAL_ROLES = ['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH'];
const JOURNAL_READ_ROLES = ['ADMIN', 'GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH'];

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatMonthLabel(monthStr) {
  const m = String(monthStr || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthStr || '-';
  const idx = Number(m[2]) - 1;
  return (MONTH_NAMES_ID[idx] || m[2]) + ' ' + m[1];
}

function formatDateIndonesian(dateStr) {
  const m = String(dateStr || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateStr || '-';
  const idx = Number(m[2]) - 1;
  return Number(m[3]) + ' ' + (MONTH_NAMES_ID[idx] || m[2]) + ' ' + m[1];
}

function getSlotLabel(slotNum) {
  const n = Number(slotNum);
  if (n >= 1 && n <= 10) return 'Jam ke-' + n + ' (1 JP)';
  if (n === 11) return 'Jam Tambahan 1 (Luar JP)';
  if (n === 12) return 'Jam Tambahan 2 (Luar JP)';
  return 'Slot ' + n;
}

function buildCategoryMap(categories) {
  const map = {};
  (categories || []).forEach(function (c) {
    if (c && c.code) {
      map[c.code] = {
        label: c.label || c.code,
        is_teaching: Boolean(c.is_teaching) || c.code === 'MENGAJAR',
      };
    }
  });
  return map;
}

function getCategoryLabel(code, categoryMap) {
  if (!code) return '-';
  if (categoryMap && categoryMap[code]) return categoryMap[code].label;
  return code;
}

function formatNip(nip) {
  const clean = String(nip || '').trim();
  return clean ? 'NIP. ' + clean : 'NIP. ............................';
}

function buildJournalDualSignature(targetUser, settings, signDate, actorUser) {
  const dateText = 'Wonosari, ' + formatDateIndonesian(signDate || getWibTodayDateString());

  if (!targetUser) {
    return {
      isHeadmaster: false,
      leftTop: 'Mengetahui,',
      leftTitle: 'Kepala Madrasah,',
      leftName:
        (settings && settings.headmaster_name && settings.headmaster_name.trim()) ||
        '........................................',
      leftNip: formatNip(settings && settings.headmaster_nip),
      rightTop: dateText,
      rightTitle: 'Administrator Sistem,',
      rightName: (actorUser && actorUser.full_name) || '........................................',
      rightNip: formatNip(actorUser && actorUser.nip),
    };
  }

  const isHeadmaster = Array.isArray(targetUser.roles) && targetUser.roles.includes('KEPALA_MADRASAH');

  if (isHeadmaster) {
    return {
      isHeadmaster: true,
      leftTop: 'Mengetahui,',
      leftTitle: 'Kepala Kantor Kementerian Agama,',
      leftName:
        (settings && settings.kakemenag_name && settings.kakemenag_name.trim()) ||
        '........................................',
      leftNip: formatNip(settings && settings.kakemenag_nip),
      rightTop: dateText,
      rightTitle: 'Kepala Madrasah,',
      rightName:
        (targetUser && targetUser.full_name) ||
        (settings && settings.headmaster_name) ||
        '........................................',
      rightNip: formatNip((targetUser && targetUser.nip) || (settings && settings.headmaster_nip)),
    };
  }

  return {
    isHeadmaster: false,
    leftTop: 'Mengetahui,',
    leftTitle: 'Kepala Madrasah,',
    leftName:
      (settings && settings.headmaster_name && settings.headmaster_name.trim()) ||
      '........................................',
    leftNip: formatNip(settings && settings.headmaster_nip),
    rightTop: dateText,
    rightTitle: 'Guru yang Bersangkutan,',
    rightName: (targetUser && targetUser.full_name) || '........................................',
    rightNip: formatNip(targetUser && targetUser.nip),
  };
}

function validateWorkdayDate(dateStr) {
  const clean = String(dateStr || '').trim().slice(0, 10);
  const dayIdx = getDayIndexFromDate(clean);
  if (dayIdx === null) {
    return { valid: false, date: clean, dayName: null, reason: 'Format tanggal tidak valid (gunakan YYYY-MM-DD).' };
  }
  const dayName = getDayNameFromDate(clean);
  if (dayIdx === 0 || dayIdx === 6) {
    return {
      valid: false,
      date: clean,
      dayName,
      reason:
        'Hari ' +
        dayName +
        ' (' +
        clean +
        ') bukan hari kerja. Jurnal Harian hanya dapat diisi pada hari kerja Senin s.d. Jumat.',
    };
  }
  return { valid: true, date: clean, dayName, reason: '' };
}

function buildEmptySlots() {
  const list = [];
  for (let i = 1; i <= 12; i++) {
    list.push({
      slot_number: i,
      activity_category: '',
      activity_detail: '',
      target_info: '',
    });
  }
  return list;
}

function computeJournalStats(journals, categoryMap) {
  let teachingSlots = 0;
  let nonTeachingSlots = 0;
  let jpSlots = 0;
  let extraSlots = 0;
  const categoryCounts = {};

  (journals || []).forEach(function (j) {
    (j.slots || []).forEach(function (s) {
      const cat = String(s.activity_category || '').trim();
      const det = String(s.activity_detail || '').trim();
      if (!cat && !det) return;
      if (Number(s.slot_number) <= 10) jpSlots++;
      else extraSlots++;

      const isTeach =
        cat === 'MENGAJAR' || Boolean(categoryMap && categoryMap[cat] && categoryMap[cat].is_teaching);
      if (isTeach) teachingSlots++;
      else nonTeachingSlots++;

      const key = cat || 'LAINNYA';
      categoryCounts[key] = (categoryCounts[key] || 0) + 1;
    });
  });

  return {
    daysFilled: (journals || []).length,
    jpSlots,
    extraSlots,
    totalActiveSlots: jpSlots + extraSlots,
    teachingSlots,
    nonTeachingSlots,
    categoryCounts,
  };
}

function formatUserRoleLabel(roles) {
  const map = {
    ADMIN: 'Administrator',
    GURU_MAPEL: 'Guru Mata Pelajaran',
    WALI_KELAS: 'Wali Kelas',
    GURU_BK: 'Guru BK',
    KEPALA_MADRASAH: 'Kepala Madrasah',
  };
  return (roles || []).map((r) => map[r] || r).join(', ') || '-';
}

async function resolveJournalTargetUser(db, req) {
  const isAdmin = Array.isArray(req.user.roles) && req.user.roles.includes('ADMIN');
  if (!isAdmin) {
    return { targetUserId: req.user.id, targetUser: req.user, isAll: false };
  }
  const rawUid = String(req.query.userId || 'ALL').trim();
  if (!rawUid || rawUid.toUpperCase() === 'ALL') {
    return { targetUserId: 'ALL', targetUser: null, isAll: true };
  }
  const uid = Number(rawUid);
  if (!Number.isInteger(uid) || uid <= 0) {
    return { errorStatus: 400, error: 'ID pengguna GTK tidak valid.' };
  }
  const targetUser = await db.findUserById(uid);
  if (!targetUser) {
    return { errorStatus: 404, error: 'Akun GTK / Kepala Madrasah tidak ditemukan.' };
  }
  return { targetUserId: targetUser.id, targetUser, isAll: false };
}

function createJournalRouter(db, authMiddleware) {
  const router = express.Router();

  // Master Jenis Kegiatan Jurnal (dibaca semua user terautentikasi, dikelola ADMIN)
  router.get('/journal-categories', authMiddleware.requireAuth, async function (req, res) {
    try {
      const categories = await db.listJournalCategories();
      return res.json({ categories });
    } catch (err) {
      console.error('[SIGAP] GET /journal-categories error:', err);
      return res.status(500).json({ error: 'Gagal memuat daftar jenis kegiatan jurnal.' });
    }
  });

  router.post(
    '/journal-categories',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const label = String(req.body.label || '').trim();
        const code = req.body.code ? String(req.body.code).trim() : '';
        const isTeaching = Boolean(req.body.is_teaching);
        if (!label) {
          return res.status(400).json({ error: 'Nama jenis kegiatan wajib diisi.' });
        }
        const category = await db.createJournalCategory({
          code,
          label,
          is_teaching: isTeaching,
        });
        return res.status(201).json({ category });
      } catch (err) {
        if (err && err.code === 'ER_DUP_ENTRY') {
          return res.status(409).json({ error: 'Kode jenis kegiatan sudah terdaftar.' });
        }
        return res.status(500).json({ error: 'Gagal menambah jenis kegiatan jurnal.' });
      }
    }
  );

  router.patch(
    '/journal-categories/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'ID jenis kegiatan tidak valid.' });
        }
        const label = req.body.label !== undefined ? String(req.body.label).trim() : undefined;
        if (label !== undefined && !label) {
          return res.status(400).json({ error: 'Nama jenis kegiatan tidak boleh kosong.' });
        }
        const isTeaching = req.body.is_teaching !== undefined ? Boolean(req.body.is_teaching) : undefined;
        const category = await db.updateJournalCategory(id, {
          label,
          is_teaching: isTeaching,
        });
        if (!category) {
          return res.status(404).json({ error: 'Jenis kegiatan tidak ditemukan.' });
        }
        return res.json({ category });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal memperbarui jenis kegiatan jurnal.' });
      }
    }
  );

  router.delete(
    '/journal-categories/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(['ADMIN']),
    async function (req, res) {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          return res.status(400).json({ error: 'ID jenis kegiatan tidak valid.' });
        }
        const deleted = await db.deleteJournalCategory(id);
        if (!deleted) {
          return res.status(404).json({ error: 'Jenis kegiatan tidak ditemukan.' });
        }
        return res.json({ deleted: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus jenis kegiatan jurnal.' });
      }
    }
  );

  router.get(
    '/journals',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(JOURNAL_READ_ROLES),
    async function (req, res) {
      try {
        const month = String(req.query.month || getWibTodayDateString().slice(0, 7)).trim();
        if (!/^\d{4}-\d{2}$/.test(month)) {
          return res.status(400).json({ error: 'Format bulan tidak valid (YYYY-MM).' });
        }
        const resolved = await resolveJournalTargetUser(db, req);
        if (resolved.error) {
          return res.status(resolved.errorStatus || 400).json({ error: resolved.error });
        }

        const rawSem = String(req.query.semester || '').trim().toUpperCase();
        const semester = rawSem === 'GANJIL' || rawSem === 'GENAP' ? rawSem : undefined;

        const [journals, settings, categories] = await Promise.all([
          db.listTeacherJournals({ userId: resolved.targetUserId, month, semester }),
          db.getSettings(),
          db.listJournalCategories(),
        ]);
        const categoryMap = buildCategoryMap(categories);
        const enriched = journals.map((j) => ({
          ...j,
          day_name: getDayNameFromDate(j.journal_date) || '-',
        }));
        return res.json({
          month,
          semester: semester || '',
          monthLabel: formatMonthLabel(month),
          targetUser: resolved.targetUser
            ? {
                id: resolved.targetUser.id,
                full_name: resolved.targetUser.full_name,
                nip: resolved.targetUser.nip || '',
                roles: resolved.targetUser.roles || [],
              }
            : null,
          journals: enriched,
          stats: computeJournalStats(enriched, categoryMap),
          dualSignature: buildJournalDualSignature(resolved.targetUser, settings, getWibTodayDateString(), req.user),
        });
      } catch (err) {
        console.error('[SIGAP] GET /journals error:', err);
        return res.status(500).json({ error: 'Gagal memuat data jurnal harian.' });
      }
    }
  );

  router.get(
    '/journals/day',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(JOURNAL_ROLES),
    async function (req, res) {
      try {
        const dateStr = String(req.query.date || getWibTodayDateString()).trim().slice(0, 10);
        const dayCheck = validateWorkdayDate(dateStr);
        const existing = dayCheck.dayName
          ? await db.getTeacherJournalByDate({ userId: req.user.id, date: dateStr })
          : null;
        return res.json({
          date: dateStr,
          dayName: dayCheck.dayName || '-',
          isWorkday: dayCheck.valid,
          reason: dayCheck.reason,
          journal: existing || {
            id: null,
            user_id: req.user.id,
            journal_date: dateStr,
            summary_note: '',
            slots: buildEmptySlots(),
          },
        });
      } catch (err) {
        console.error('[SIGAP] GET /journals/day error:', err);
        return res.status(500).json({ error: 'Gagal memuat jurnal harian pada tanggal dipilih.' });
      }
    }
  );

  router.put(
    '/journals/day',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(JOURNAL_ROLES),
    async function (req, res) {
      try {
        const dateStr = String(req.body.journal_date || '').trim().slice(0, 10);
        const dayCheck = validateWorkdayDate(dateStr);
        if (!dayCheck.valid) {
          return res.status(400).json({ error: dayCheck.reason });
        }

        const categories = await db.listJournalCategories();
        const validCategoryCodes = new Set(categories.map((c) => String(c.code || '').trim()));

        const rawSlots = Array.isArray(req.body.slots) ? req.body.slots : [];
        const normalizedSlots = [];
        let activeCount = 0;

        for (let i = 1; i <= 12; i++) {
          const item = rawSlots.find((s) => Number(s.slot_number) === i) || {};
          const cat = String(item.activity_category || '').trim();
          const detail = String(item.activity_detail || '').trim();
          const target = String(item.target_info || '').trim();

          if (cat && !validCategoryCodes.has(cat)) {
            return res.status(400).json({
              error: 'Jenis kegiatan pada ' + getSlotLabel(i) + ' tidak valid atau sudah dihapus.',
            });
          }
          if ((cat || target) && !detail) {
            return res.status(400).json({
              error: 'Uraian kegiatan pada ' + getSlotLabel(i) + ' wajib diisi jika jenis kegiatan dipilih.',
            });
          }
          if (detail && !cat) {
            return res.status(400).json({
              error: 'Pilih jenis kegiatan pada ' + getSlotLabel(i) + '.',
            });
          }
          if (cat && detail) {
            activeCount++;
          }
          normalizedSlots.push({
            slot_number: i,
            activity_category: cat,
            activity_detail: detail,
            target_info: target,
          });
        }

        if (activeCount === 0) {
          return res.status(400).json({
            error: 'Isi minimal satu jam pelajaran atau jam tambahan sebelum menyimpan jurnal harian.',
          });
        }

        const rawSem = String(req.body.semester || '').trim().toUpperCase();
        const semester = rawSem === 'GANJIL' || rawSem === 'GENAP' ? rawSem : undefined;
        const saved = await db.saveTeacherJournal({
          userId: req.user.id,
          date: dateStr,
          semester,
          summaryNote: req.body.summary_note || '',
          slots: normalizedSlots,
        });

        return res.json({
          journal: {
            ...saved,
            day_name: dayCheck.dayName,
          },
        });
      } catch (err) {
        console.error('[SIGAP] PUT /journals/day error:', err);
        return res.status(500).json({ error: 'Gagal menyimpan jurnal harian.' });
      }
    }
  );

  router.delete(
    '/journals/:id',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(JOURNAL_ROLES),
    async function (req, res) {
      try {
        const ok = await db.deleteTeacherJournal({
          id: Number(req.params.id),
          userId: req.user.id,
        });
        if (!ok) {
          return res.status(404).json({ error: 'Catatan jurnal tidak ditemukan.' });
        }
        return res.json({ deleted: true });
      } catch (err) {
        return res.status(500).json({ error: 'Gagal menghapus catatan jurnal harian.' });
      }
    }
  );

  router.get(
    '/journals/export/:format',
    authMiddleware.requireAuth,
    authMiddleware.requireRoles(JOURNAL_READ_ROLES),
    async function (req, res) {
      try {
        const format = String(req.params.format || 'xlsx').toLowerCase();
        const month = String(req.query.month || getWibTodayDateString().slice(0, 7)).trim();
        if (!/^\d{4}-\d{2}$/.test(month)) {
          return res.status(400).json({ error: 'Format bulan tidak valid (YYYY-MM).' });
        }

        const resolved = await resolveJournalTargetUser(db, req);
        if (resolved.error) {
          return res.status(resolved.errorStatus || 400).json({ error: resolved.error });
        }

        const rawSem = String(req.query.semester || '').trim().toUpperCase();
        const semester = rawSem === 'GANJIL' || rawSem === 'GENAP' ? rawSem : undefined;

        const [journals, settings, categories] = await Promise.all([
          db.listTeacherJournals({ userId: resolved.targetUserId, month, semester }),
          db.getSettings(),
          db.listJournalCategories(),
        ]);
        const categoryMap = buildCategoryMap(categories);

        const rows = [];
        let rowNo = 0;
        journals.forEach(function (j) {
          const dayName = getDayNameFromDate(j.journal_date) || '-';
          const activeSlots = (j.slots || []).filter(
            (s) => String(s.activity_category || '').trim() || String(s.activity_detail || '').trim()
          );
          const isKepmad = Array.isArray(j.teacher_roles) && j.teacher_roles.includes('KEPALA_MADRASAH');
          activeSlots.forEach(function (s) {
            rowNo++;
            const rowObj = {
              no: rowNo,
              tanggal: j.journal_date,
              hari: dayName,
              slot: getSlotLabel(s.slot_number),
              kategori: getCategoryLabel(s.activity_category, categoryMap),
              uraian: s.activity_detail || '-',
              sasaran: s.target_info || '-',
            };
            if (resolved.isAll) {
              rowObj.gtk = (j.teacher_name || '-') + (isKepmad ? ' (Kepala Madrasah)' : '');
            }
            rows.push(rowObj);
          });
        });

        const stats = computeJournalStats(journals, categoryMap);
        const monthLabel = formatMonthLabel(month);
        const dualSignature = buildJournalDualSignature(
          resolved.targetUser,
          settings,
          getWibTodayDateString(),
          req.user
        );

        const semSuffix = semester ? ' | Semester ' + (semester === 'GENAP' ? 'Genap' : 'Ganjil') : '';
        let subtitle = '';
        if (resolved.targetUser) {
          const roleLabel = formatUserRoleLabel(resolved.targetUser.roles);
          subtitle =
            'Nama: ' +
            (resolved.targetUser.full_name || '-') +
            ' | NIP: ' +
            (resolved.targetUser.nip || '-') +
            ' | Jabatan/Peran: ' +
            roleLabel +
            ' | Periode: ' +
            monthLabel +
            semSuffix;
        } else {
          subtitle =
            'Seluruh Guru & Kepala Madrasah | ' +
            (settings.school_name || 'MAN 1 Gunungkidul') +
            ' | Periode: ' +
            monthLabel +
            semSuffix;
        }

        const columns = [{ key: 'no', label: 'No', width: 6, align: 'right' }];
        if (resolved.isAll) {
          columns.push({ key: 'gtk', label: 'Nama GTK / Jabatan', width: 24 });
        }
        columns.push(
          { key: 'tanggal', label: 'Tanggal', width: 13 },
          { key: 'hari', label: 'Hari', width: 10 },
          { key: 'slot', label: 'Jam Pelajaran / Slot', width: 22 },
          { key: 'kategori', label: 'Jenis Kegiatan', width: 26 },
          { key: 'uraian', label: 'Uraian Aktivitas / Materi', width: resolved.isAll ? 34 : 42 },
          { key: 'sasaran', label: 'Kelas / Sasaran', width: 18 }
        );

        const notesLines = [
          'Hari Kerja Terisi: ' + stats.daysFilled + ' hari (Senin - Jumat)',
          'Total Slot Jam Pelajaran (Jam 1-10): ' + stats.jpSlots + ' JP | Jam Tambahan: ' + stats.extraSlots + ' jam',
          'Aktivitas Mengajar: ' + stats.teachingSlots + ' slot | Aktivitas Non-Mengajar / Kedinasan: ' + stats.nonTeachingSlots + ' slot',
        ];
        journals.forEach(function (j) {
          if (j.summary_note) {
            const prefix = resolved.isAll ? (j.teacher_name || '-') + ' · ' : '';
            notesLines.push('Catatan ' + prefix + j.journal_date + ': ' + j.summary_note);
          }
        });

        const baseFilename =
          'jurnal-harian-' +
          month +
          '-' +
          (resolved.targetUser ? resolved.targetUser.username || resolved.targetUser.id : 'semua-gtk');

        const titleSuffix =
          resolved.targetUser &&
          Array.isArray(resolved.targetUser.roles) &&
          resolved.targetUser.roles.includes('KEPALA_MADRASAH')
            ? 'JURNAL HARIAN KEPALA MADRASAH'
            : 'JURNAL HARIAN KEGIATAN';

        if (format === 'docx') {
          return sendWordDocument({
            res,
            filename: baseFilename + '.docx',
            title: 'REKAPITULASI ' + titleSuffix + ' (' + monthLabel.toUpperCase() + ')',
            subtitle,
            columns,
            rows,
            settings,
            notesTitle: 'Ringkasan Bulanan & Catatan Harian',
            notesLines,
            dualSignature,
          });
        }
        if (format === 'pdf') {
          return sendPdfDocument({
            res,
            filename: baseFilename + '.pdf',
            title: 'REKAPITULASI ' + titleSuffix + ' (' + monthLabel.toUpperCase() + ')',
            subtitle,
            columns,
            rows,
            landscape: true,
            settings,
            notesTitle: 'Ringkasan Bulanan & Catatan Harian',
            notesLines,
            dualSignature,
            autoRowHeight: true,
          });
        }
        return sendExcelWorkbook({
          res,
          filename: baseFilename + '.xlsx',
          title: 'REKAPITULASI ' + titleSuffix + ' (' + monthLabel.toUpperCase() + ')',
          subtitle,
          columns,
          rows,
          notesTitle: 'Ringkasan Bulanan & Catatan Harian',
          notesLines,
          dualSignature,
        });
      } catch (err) {
        console.error('[SIGAP] GET /journals/export error:', err);
        return res.status(500).json({ error: 'Gagal mengekspor laporan jurnal harian.' });
      }
    }
  );

  return router;
}

module.exports = createJournalRouter;
