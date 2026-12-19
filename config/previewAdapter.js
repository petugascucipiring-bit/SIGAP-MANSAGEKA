'use strict';

const fs = require('fs');
const path = require('path');

const { getWibTodayDateString } = require('../utils/schedule');
const { resolveDirectWaliKelasSource } = require('../utils/accessScope');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_FILE = path.join(DATA_DIR, 'preview-store-v2.json');

function getTodayDateString() {
  return getWibTodayDateString();
}

function getDateOffsetString(daysOffset) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysOffset);
  return (
    dt.getFullYear() +
    '-' +
    String(dt.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(dt.getDate()).padStart(2, '0')
  );
}

function formatDateValue(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return (
      val.getFullYear() +
      '-' +
      String(val.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(val.getDate()).padStart(2, '0')
    );
  }
  return String(val).slice(0, 10);
}

function computeGradeMetrics(entry, settings) {
  const tugasVals = [];
  for (let i = 1; i <= 10; i++) {
    const v = entry['tugas_' + i];
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) {
      tugasVals.push(Number(v));
    }
  }
  const uhVals = [];
  for (let i = 1; i <= 4; i++) {
    const v = entry['uh_' + i];
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) {
      uhVals.push(Number(v));
    }
  }
  const uts =
    entry.uts !== null && entry.uts !== undefined && entry.uts !== '' && Number.isFinite(Number(entry.uts))
      ? Number(entry.uts)
      : null;
  const uas =
    entry.uas !== null && entry.uas !== undefined && entry.uas !== '' && Number.isFinite(Number(entry.uas))
      ? Number(entry.uas)
      : null;

  const avgTugas = tugasVals.length ? Number((tugasVals.reduce((a, b) => a + b, 0) / tugasVals.length).toFixed(2)) : null;
  const avgUh = uhVals.length ? Number((uhVals.reduce((a, b) => a + b, 0) / uhVals.length).toFixed(2)) : null;

  function resolveWeightValue(val, fallback) {
    const num = Number(val);
    return val !== null && val !== undefined && val !== '' && Number.isFinite(num) ? num : fallback;
  }

  const wTugas = resolveWeightValue(settings && settings.weight_tugas, 30);
  const wUh = resolveWeightValue(settings && settings.weight_uh, 30);
  const wUts = resolveWeightValue(settings && settings.weight_uts, 20);
  const wUas = resolveWeightValue(settings && settings.weight_uas, 20);

  let weightedSum = 0;
  let activeWeight = 0;
  if (avgTugas !== null) {
    weightedSum += avgTugas * wTugas;
    activeWeight += wTugas;
  }
  if (avgUh !== null) {
    weightedSum += avgUh * wUh;
    activeWeight += wUh;
  }
  if (uts !== null) {
    weightedSum += uts * wUts;
    activeWeight += wUts;
  }
  if (uas !== null) {
    weightedSum += uas * wUas;
    activeWeight += wUas;
  }
  const nilaiAkhir = activeWeight === 0 ? null : Number((weightedSum / activeWeight).toFixed(2));
  const predikat =
    nilaiAkhir === null
      ? '-'
      : nilaiAkhir >= 90
      ? 'A'
      : nilaiAkhir >= 80
      ? 'B'
      : nilaiAkhir >= 70
      ? 'C'
      : 'D';

  return {
    avg_tugas: avgTugas,
    avg_uh: avgUh,
    nilai_akhir: nilaiAkhir,
    predikat,
  };
}

function computeWeightedFinalGrade(entry, settings) {
  return computeGradeMetrics(entry, settings).nilai_akhir;
}

function createPreviewAdapter() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  function buildInitialStore() {
    const today = getTodayDateString();
    const yesterday = getDateOffsetString(-1);

    const classes = [
      { id: 1, name: 'X-A', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 2, name: 'X-B', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 3, name: 'X-C', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 4, name: 'X-D', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 5, name: 'X-E', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 6, name: 'X-F', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 7, name: 'XI-A', grade_level: 'XI', major_program: 'Fase F · Pilihan Saintek (MIPA)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 8, name: 'XI-B', grade_level: 'XI', major_program: 'Fase F · Pilihan Saintek (MIPA)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 9, name: 'XI-C', grade_level: 'XI', major_program: 'Fase F · Pilihan Soshum (IPS)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 10, name: 'XI-D', grade_level: 'XI', major_program: 'Fase F · Pilihan Soshum (IPS)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 11, name: 'XI-E', grade_level: 'XI', major_program: 'Fase F · Pilihan Bahasa & Humaniora', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 12, name: 'XI-F', grade_level: 'XI', major_program: 'Fase F · Pilihan Keagamaan', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 13, name: 'XII-A', grade_level: 'XII', major_program: 'Fase F · Pilihan Saintek (MIPA)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 14, name: 'XII-B', grade_level: 'XII', major_program: 'Fase F · Pilihan Saintek (MIPA)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 15, name: 'XII-C', grade_level: 'XII', major_program: 'Fase F · Pilihan Soshum (IPS)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 16, name: 'XII-D', grade_level: 'XII', major_program: 'Fase F · Pilihan Soshum (IPS)', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 17, name: 'XII-E', grade_level: 'XII', major_program: 'Fase F · Pilihan Bahasa & Humaniora', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
      { id: 18, name: 'XII-F', grade_level: 'XII', major_program: 'Fase F · Pilihan Keagamaan', academic_year: '2026/2027', homeroom_teacher_id: null, is_active: 1 },
    ];

    const students = [];

    const subjects = [];

    const bk_catalog = [
      { id: 1, code: 'BK-R01', category: 'PELANGGARAN', severity: 'RINGAN', aspect: 'Ketertiban', title: 'Terlambat masuk kelas atau apel pagi', default_points: 5, is_active: 1 },
      { id: 2, code: 'BK-R02', category: 'PELANGGARAN', severity: 'RINGAN', aspect: 'Ketertiban', title: 'Atribut seragam madrasah tidak lengkap', default_points: 5, is_active: 1 },
      { id: 3, code: 'BK-S01', category: 'PELANGGARAN', severity: 'SEDANG', aspect: 'Kerajinan', title: 'Meninggalkan kelas / jam pelajaran tanpa izin', default_points: 15, is_active: 1 },
      { id: 4, code: 'BK-B01', category: 'PELANGGARAN', severity: 'BERAT', aspect: 'Sosial', title: 'Perundungan, perkelahian, atau perusakan fasilitas madrasah', default_points: 40, is_active: 1 },
      { id: 5, code: 'BK-P01', category: 'POSITIF', severity: 'POSITIF', aspect: 'SOSIAL', title: 'Membantu sesama siswa / bakti sosial madrasah', default_points: 10, is_active: 1 },
      { id: 6, code: 'BK-P02', category: 'POSITIF', severity: 'POSITIF', aspect: 'ORGANISASI', title: 'Aktif kepengurusan OSIM / Pramuka / Rohis', default_points: 10, is_active: 1 },
      { id: 7, code: 'BK-P03', category: 'POSITIF', severity: 'POSITIF', aspect: 'KERAJINAN', title: 'Kehadiran penuh dan penyelesaian tugas tepat waktu', default_points: 10, is_active: 1 },
      { id: 8, code: 'BK-P04', category: 'POSITIF', severity: 'POSITIF', aspect: 'KETERTIBAN', title: 'Menjaga ketertiban shalat berjamaah dan lingkungan kelas', default_points: 10, is_active: 1 },
    ];

    const attendance_records = [];
    const violation_cases = [];
    const coaching_minutes = [];
    const positive_records = [];
    const student_achievements = [];
    const journal_activity_categories = [
      { id: 1, code: 'MENGAJAR', label: 'Mengajar di Kelas', is_teaching: 1, sort_order: 1, is_active: 1 },
      { id: 2, code: 'DINAS_LUAR', label: 'Dinas Luar', is_teaching: 0, sort_order: 2, is_active: 1 },
      { id: 3, code: 'ADMINISTRASI', label: 'Administrasi Persiapan Mengajar', is_teaching: 0, sort_order: 3, is_active: 1 },
      { id: 4, code: 'PENDAMPINGAN', label: 'Pendampingan & Pembinaan Siswa', is_teaching: 0, sort_order: 4, is_active: 1 },
      { id: 5, code: 'EKSTRAKURIKULER', label: 'Pembina Ekstrakurikuler', is_teaching: 0, sort_order: 5, is_active: 1 },
      { id: 6, code: 'RAPAT_KERJA', label: 'Rapat Kerja', is_teaching: 0, sort_order: 6, is_active: 1 },
      { id: 7, code: 'KEPANITIAAN', label: 'Kegiatan Kepanitiaan', is_teaching: 0, sort_order: 7, is_active: 1 },
      { id: 8, code: 'KOORDINASI', label: 'Koordinasi', is_teaching: 0, sort_order: 8, is_active: 1 },
      { id: 9, code: 'PENGEMBANGAN_DIRI', label: 'Pengembangan Diri', is_teaching: 0, sort_order: 9, is_active: 1 },
      { id: 10, code: 'LAINNYA', label: 'Aktivitas Kedinasan Lainnya', is_teaching: 0, sort_order: 10, is_active: 1 },
    ];

    return {
      app_settings: {
        id: 1,
        school_name: 'MAN 1 Gunungkidul',
        school_address: 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813',
        app_name: 'SIGAP MANSAGEKA',
        active_academic_year: '2026/2027',
        active_semester: 'GANJIL',
        headmaster_name: '',
        headmaster_nip: '',
        kakemenag_name: '',
        kakemenag_nip: '',
        weight_tugas: 30,
        weight_uh: 30,
        weight_uts: 20,
        weight_uas: 20,
        logo_kemenag: '',
        logo_madrasah: '',
        favicon_data: '',
        logos_updated_at: '',
      },
      counters: {
        users: 0,
        classes: classes.length,
        students: students.length,
        student_class_history: 0,
        subjects: subjects.length,
        teaching_assignments: 0,
        subject_sessions: 0,
        attendance_records: attendance_records.length,
        student_grades: 0,
        grade_weight_overrides: 0,
        bk_catalog: bk_catalog.length,
        violation_cases: violation_cases.length,
        coaching_minutes: coaching_minutes.length,
        positive_records: positive_records.length,
        student_achievements: student_achievements.length,
        teacher_journals: 0,
        journal_activity_categories: journal_activity_categories.length,
      },
      migrations: {
        kurikulum_merdeka_18_v1: true,
        delegation_trail_v1: true,
        journal_categories_v1: true,
      },
      users: [],
      classes,
      students,
      student_class_history: [],
      subjects,
      teaching_assignments: [],
      subject_sessions: [],
      attendance_records,
      student_grades: [],
      grade_weight_overrides: [],
      bk_catalog,
      violation_cases,
      coaching_minutes,
      positive_records,
      student_achievements,
      teacher_journals: [],
      journal_activity_categories,
    };
  }

  function migrateStoreIfNeeded(store) {
    if (!store.migrations) store.migrations = {};
    let dirty = false;

    if (!store.migrations.kurikulum_merdeka_18_v1) {
      const legacyRename = {
        'X-1': { name: 'X-A', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        'X-2': { name: 'X-B', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        'XI-1': { name: 'XI-A', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        'XI-2': { name: 'XI-B', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        'XII-1': { name: 'XII-A', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        'XII-2': { name: 'XII-B', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
      };
      const existingNames = new Set((store.classes || []).map((c) => String(c.name || '').trim().toUpperCase()));
      (store.classes || []).forEach((c) => {
        const key = String(c.name || '').trim().toUpperCase();
        const mapped = legacyRename[key];
        if (mapped && !existingNames.has(mapped.name.toUpperCase())) {
          c.name = mapped.name;
          if (['Reguler', 'MIPA', 'IPS', 'Keagamaan', ''].includes(String(c.major_program || '').trim())) {
            c.major_program = mapped.major_program;
          }
          existingNames.add(mapped.name.toUpperCase());
        }
      });

      const defaultYear = (store.app_settings && store.app_settings.active_academic_year) || '2026/2027';
      const targetClasses = [
        { name: 'X-A', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'X-B', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'X-C', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'X-D', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'X-E', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'X-F', grade_level: 'X', major_program: 'Fase E · Umum (Kurikulum Merdeka)' },
        { name: 'XI-A', grade_level: 'XI', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        { name: 'XI-B', grade_level: 'XI', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        { name: 'XI-C', grade_level: 'XI', major_program: 'Fase F · Pilihan Soshum (IPS)' },
        { name: 'XI-D', grade_level: 'XI', major_program: 'Fase F · Pilihan Soshum (IPS)' },
        { name: 'XI-E', grade_level: 'XI', major_program: 'Fase F · Pilihan Bahasa & Humaniora' },
        { name: 'XI-F', grade_level: 'XI', major_program: 'Fase F · Pilihan Keagamaan' },
        { name: 'XII-A', grade_level: 'XII', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        { name: 'XII-B', grade_level: 'XII', major_program: 'Fase F · Pilihan Saintek (MIPA)' },
        { name: 'XII-C', grade_level: 'XII', major_program: 'Fase F · Pilihan Soshum (IPS)' },
        { name: 'XII-D', grade_level: 'XII', major_program: 'Fase F · Pilihan Soshum (IPS)' },
        { name: 'XII-E', grade_level: 'XII', major_program: 'Fase F · Pilihan Bahasa & Humaniora' },
        { name: 'XII-F', grade_level: 'XII', major_program: 'Fase F · Pilihan Keagamaan' },
      ];
      targetClasses.forEach((tc) => {
        if (!existingNames.has(tc.name.toUpperCase())) {
          store.counters.classes = (store.counters.classes || 0) + 1;
          store.classes.push({
            id: store.counters.classes,
            name: tc.name,
            grade_level: tc.grade_level,
            major_program: tc.major_program,
            academic_year: defaultYear,
            homeroom_teacher_id: null,
            is_active: 1,
          });
          existingNames.add(tc.name.toUpperCase());
        }
      });
      store.migrations.kurikulum_merdeka_18_v1 = true;
      dirty = true;
    }

    if (!store.migrations.delegation_trail_v1) {
      const minutes = store.coaching_minutes || [];
      (store.violation_cases || []).forEach((vc) => {
        if (
          vc.current_stage === 'WALI_KELAS' &&
          Number(vc.mapel_count || 0) >= 3 &&
          !minutes.some((m) => m.case_id === vc.id && m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS')
        ) {
          store.counters.coaching_minutes = (store.counters.coaching_minutes || 0) + 1;
          const mid = store.counters.coaching_minutes;
          minutes.push({
            id: mid,
            case_id: vc.id,
            document_number: 'BA-' + String(mid).padStart(3, '0') + '/Ma.12.03/PP.00.6/12/2026',
            stage: 'GURU_MAPEL',
            handling_sequence: 3,
            action_date: vc.occurred_on || getTodayDateString(),
            handler_id: null,
            handler_name: 'Guru Mata Pelajaran',
            summary: 'Penanganan ke-3 (maksimal) oleh Guru Mapel. Kasus dilimpahkan kepada Wali Kelas.',
            follow_up_plan: 'Pelimpahan resmi ke Wali Kelas untuk pembinaan tahap 2.',
            student_commitment: 'Siap dibina lebih lanjut oleh Wali Kelas.',
            parent_present: 0,
            escalated_to: 'WALI_KELAS',
            created_at: new Date().toISOString(),
          });
        }
      });
      store.coaching_minutes = minutes;
      store.migrations.delegation_trail_v1 = true;
      dirty = true;
    }

    if (!Array.isArray(store.grade_weight_overrides)) {
      store.grade_weight_overrides = [];
      dirty = true;
    }

    if (!Array.isArray(store.teacher_journals)) {
      store.teacher_journals = [];
      dirty = true;
    }

    if (!store.migrations.journal_categories_v1) {
      if (!Array.isArray(store.journal_activity_categories) || store.journal_activity_categories.length === 0) {
        store.journal_activity_categories = [
          { id: 1, code: 'MENGAJAR', label: 'Mengajar di Kelas', is_teaching: 1, sort_order: 1, is_active: 1 },
          { id: 2, code: 'DINAS_LUAR', label: 'Dinas Luar', is_teaching: 0, sort_order: 2, is_active: 1 },
          { id: 3, code: 'ADMINISTRASI', label: 'Administrasi Persiapan Mengajar', is_teaching: 0, sort_order: 3, is_active: 1 },
          { id: 4, code: 'PENDAMPINGAN', label: 'Pendampingan & Pembinaan Siswa', is_teaching: 0, sort_order: 4, is_active: 1 },
          { id: 5, code: 'EKSTRAKURIKULER', label: 'Pembina Ekstrakurikuler', is_teaching: 0, sort_order: 5, is_active: 1 },
          { id: 6, code: 'RAPAT_KERJA', label: 'Rapat Kerja', is_teaching: 0, sort_order: 6, is_active: 1 },
          { id: 7, code: 'KEPANITIAAN', label: 'Kegiatan Kepanitiaan', is_teaching: 0, sort_order: 7, is_active: 1 },
          { id: 8, code: 'KOORDINASI', label: 'Koordinasi', is_teaching: 0, sort_order: 8, is_active: 1 },
          { id: 9, code: 'PENGEMBANGAN_DIRI', label: 'Pengembangan Diri', is_teaching: 0, sort_order: 9, is_active: 1 },
          { id: 10, code: 'LAINNYA', label: 'Aktivitas Kedinasan Lainnya', is_teaching: 0, sort_order: 10, is_active: 1 },
        ];
      }
      store.counters.journal_activity_categories = Math.max(
        Number(store.counters.journal_activity_categories || 0),
        store.journal_activity_categories.length
      );
      store.migrations.journal_categories_v1 = true;
      dirty = true;
    }

    if (store.app_settings) {
      if (store.app_settings.kakemenag_name === undefined) {
        store.app_settings.kakemenag_name = '';
        dirty = true;
      }
      if (store.app_settings.kakemenag_nip === undefined) {
        store.app_settings.kakemenag_nip = '';
        dirty = true;
      }
      if (store.app_settings.school_address === 'Jl. Baron KM 2, Siraman, Wonosari, Gunungkidul, DIY 55851') {
        store.app_settings.school_address = 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813';
        dirty = true;
      }
    }

    if (dirty) {
      saveStore(store);
    }
    return store;
  }

  function loadStore() {
    if (!fs.existsSync(STORE_FILE)) {
      const initial = buildInitialStore();
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      return migrateStoreIfNeeded(parsed);
    } catch (err) {
      const initial = buildInitialStore();
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
  }

  function saveStore(store) {
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
  }

  function nextId(store, table) {
    store.counters[table] = (store.counters[table] || 0) + 1;
    return store.counters[table];
  }

  function buildDefaultWeights(settings) {
    const rw = (v, fb) => {
      const n = Number(v);
      return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n : fb;
    };
    return {
      weight_tugas: rw(settings && settings.weight_tugas, 30),
      weight_uh: rw(settings && settings.weight_uh, 30),
      weight_uts: rw(settings && settings.weight_uts, 20),
      weight_uas: rw(settings && settings.weight_uas, 20),
    };
  }

  function resolveEffectiveWeights(store, { subjectId, classId, academicYear, semester }) {
    const settings = store.app_settings || {};
    const yr = String(academicYear || settings.active_academic_year).trim();
    const sem = String(semester || settings.active_semester).trim();
    const defaults = buildDefaultWeights(settings);
    const list = Array.isArray(store.grade_weight_overrides) ? store.grade_weight_overrides : [];
    const found = list.find(
      (o) =>
        Number(o.subject_id) === Number(subjectId) &&
        Number(o.class_id) === Number(classId) &&
        o.academic_year === yr &&
        o.semester === sem
    );
    if (!found) {
      return {
        ...defaults,
        is_custom: false,
        default_weights: defaults,
      };
    }
    return {
      weight_tugas: Number(found.weight_tugas),
      weight_uh: Number(found.weight_uh),
      weight_uts: Number(found.weight_uts),
      weight_uas: Number(found.weight_uas),
      is_custom: true,
      default_weights: defaults,
    };
  }

  function recalculateScopeGrades(store, { subjectId, classId, academicYear, semester, weights }) {
    const yr = String(academicYear || store.app_settings.active_academic_year).trim();
    const sem = String(semester || store.app_settings.active_semester).trim();
    (store.student_grades || []).forEach((g) => {
      if (
        Number(g.subject_id) === Number(subjectId) &&
        Number(g.class_id) === Number(classId) &&
        g.academic_year === yr &&
        g.semester === sem
      ) {
        g.nilai_akhir = computeWeightedFinalGrade(g, weights);
      }
    });
  }

  return {
    mode: 'preview',
    async init() {
      loadStore();
    },
    async getSettings() {
      const s = loadStore().app_settings;
      if (s.logo_kemenag === undefined) s.logo_kemenag = '';
      if (s.logo_madrasah === undefined) s.logo_madrasah = '';
      if (s.favicon_data === undefined) s.favicon_data = '';
      if (s.logos_updated_at === undefined) s.logos_updated_at = '';
      if (s.kakemenag_name === undefined) s.kakemenag_name = '';
      if (s.kakemenag_nip === undefined) s.kakemenag_nip = '';
      return s;
    },
    async updateSettings(payload) {
      const store = loadStore();
      const s = store.app_settings;
      if (payload.school_name !== undefined) s.school_name = String(payload.school_name).trim();
      if (payload.school_address !== undefined) s.school_address = String(payload.school_address).trim();
      if (payload.active_academic_year !== undefined) s.active_academic_year = String(payload.active_academic_year).trim();
      if (payload.active_semester === 'GANJIL' || payload.active_semester === 'GENAP') s.active_semester = payload.active_semester;
      if (payload.headmaster_name !== undefined) s.headmaster_name = String(payload.headmaster_name).trim();
      if (payload.headmaster_nip !== undefined) s.headmaster_nip = String(payload.headmaster_nip).trim();
      if (payload.kakemenag_name !== undefined) s.kakemenag_name = String(payload.kakemenag_name).trim();
      if (payload.kakemenag_nip !== undefined) s.kakemenag_nip = String(payload.kakemenag_nip).trim();
      if (payload.weight_tugas !== undefined) s.weight_tugas = Number(payload.weight_tugas);
      if (payload.weight_uh !== undefined) s.weight_uh = Number(payload.weight_uh);
      if (payload.weight_uts !== undefined) s.weight_uts = Number(payload.weight_uts);
      if (payload.weight_uas !== undefined) s.weight_uas = Number(payload.weight_uas);
      if (payload.logo_kemenag !== undefined) {
        s.logo_kemenag = String(payload.logo_kemenag || '');
        s.logos_updated_at = String(Date.now());
      }
      if (payload.logo_madrasah !== undefined) {
        s.logo_madrasah = String(payload.logo_madrasah || '');
        s.logos_updated_at = String(Date.now());
      }
      if (payload.favicon_data !== undefined) {
        s.favicon_data = String(payload.favicon_data || '');
        s.logos_updated_at = String(Date.now());
      }
      saveStore(store);
      return s;
    },
    async countAdmins() {
      const store = loadStore();
      return store.users.filter((u) => u.is_active && Array.isArray(u.roles) && u.roles.includes('ADMIN')).length;
    },
    async findUserById(id) {
      const store = loadStore();
      const found = store.users.find((u) => u.id === Number(id));
      if (!found) return null;
      const roles = (found.roles || []).filter((r) => r !== 'GURU_PIKET');
      const normalizedRoles = roles.includes('ADMIN') ? ['ADMIN'] : roles;
      return {
        ...found,
        roles: normalizedRoles,
        assigned_class_ids: Array.isArray(found.assigned_class_ids) ? found.assigned_class_ids.map(Number) : [],
        assigned_subject_ids: Array.isArray(found.assigned_subject_ids) ? found.assigned_subject_ids.map(Number) : [],
      };
    },
    async findUserByUsername(username) {
      const store = loadStore();
      const target = String(username || '').trim().toLowerCase();
      const found = store.users.find((u) => u.username.toLowerCase() === target);
      if (!found) return null;
      const roles = (found.roles || []).filter((r) => r !== 'GURU_PIKET');
      const normalizedRoles = roles.includes('ADMIN') ? ['ADMIN'] : roles;
      return {
        ...found,
        roles: normalizedRoles,
        assigned_class_ids: Array.isArray(found.assigned_class_ids) ? found.assigned_class_ids.map(Number) : [],
        assigned_subject_ids: Array.isArray(found.assigned_subject_ids) ? found.assigned_subject_ids.map(Number) : [],
      };
    },
    async listUsers() {
      const store = loadStore();
      return store.users.map((u) => {
        const roles = (u.roles || []).filter((r) => r !== 'GURU_PIKET');
        const normalizedRoles = roles.includes('ADMIN') ? ['ADMIN'] : roles;
        return {
          id: u.id,
          username: u.username,
          nip: u.nip || '',
          full_name: u.full_name,
          email: u.email || '',
          phone: u.phone || '',
          roles: normalizedRoles,
          assigned_class_ids: Array.isArray(u.assigned_class_ids) ? u.assigned_class_ids.map(Number) : [],
          assigned_subject_ids: Array.isArray(u.assigned_subject_ids) ? u.assigned_subject_ids.map(Number) : [],
          is_active: u.is_active,
          created_at: u.created_at,
        };
      });
    },
    async createUser({ username, nip, full_name, email, phone, roles, assigned_class_ids, assigned_subject_ids, password_hash }) {
      const store = loadStore();
      const target = String(username).trim().toLowerCase();
      if (store.users.some((u) => u.username.toLowerCase() === target)) {
        const err = new Error('Username sudah terdaftar.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const cleanRoles = Array.isArray(roles) && roles.length ? roles.filter((r) => r !== 'GURU_PIKET') : ['GURU_MAPEL'];
      const user = {
        id: nextId(store, 'users'),
        username: String(username).trim(),
        nip: String(nip || '').trim(),
        full_name: String(full_name).trim(),
        email: String(email || '').trim(),
        phone: String(phone || '').trim(),
        roles: cleanRoles.includes('ADMIN') ? ['ADMIN'] : cleanRoles,
        assigned_class_ids: Array.isArray(assigned_class_ids) ? assigned_class_ids.map(Number) : [],
        assigned_subject_ids: Array.isArray(assigned_subject_ids) ? assigned_subject_ids.map(Number) : [],
        password_hash,
        is_active: 1,
        created_at: new Date().toISOString(),
      };
      store.users.push(user);
      saveStore(store);
      return this.findUserById(user.id);
    },
    async updateUser(id, updates) {
      const store = loadStore();
      const user = store.users.find((u) => u.id === Number(id));
      if (!user) return null;
      if (updates.full_name !== undefined) user.full_name = String(updates.full_name).trim();
      if (updates.nip !== undefined) user.nip = String(updates.nip).trim();
      if (updates.email !== undefined) user.email = String(updates.email).trim();
      if (updates.phone !== undefined) user.phone = String(updates.phone).trim();
      if (Array.isArray(updates.roles) && updates.roles.length > 0) {
        const cleanRoles = updates.roles.filter((r) => r !== 'GURU_PIKET');
        user.roles = cleanRoles.includes('ADMIN') ? ['ADMIN'] : cleanRoles;
      }
      if (Array.isArray(updates.assigned_class_ids)) {
        user.assigned_class_ids = updates.assigned_class_ids.map(Number);
      }
      if (Array.isArray(updates.assigned_subject_ids)) {
        user.assigned_subject_ids = updates.assigned_subject_ids.map(Number);
      }
      if (updates.is_active !== undefined) user.is_active = updates.is_active ? 1 : 0;
      if (updates.password_hash) user.password_hash = updates.password_hash;
      saveStore(store);
      return this.findUserById(user.id);
    },
    async deleteUser(id) {
      const store = loadStore();
      const uid = Number(id);
      const idx = store.users.findIndex((u) => u.id === uid);
      if (idx === -1) return false;
      store.users.splice(idx, 1);
      store.classes.forEach((c) => {
        if (Number(c.homeroom_teacher_id) === uid) c.homeroom_teacher_id = null;
      });
      store.teaching_assignments = store.teaching_assignments.filter((ta) => Number(ta.teacher_id) !== uid);
      saveStore(store);
      return true;
    },
    async listClasses() {
      const store = loadStore();
      const userMap = new Map(store.users.map((u) => [u.id, u]));
      const gradeOrder = { X: 1, XI: 2, XII: 3 };
      return store.classes
        .map((c) => {
          const teacher = c.homeroom_teacher_id ? userMap.get(c.homeroom_teacher_id) : null;
          return {
            ...c,
            curriculum_phase: c.grade_level === 'X' ? 'Fase E' : 'Fase F',
            homeroom_teacher_name: teacher ? teacher.full_name : null,
            student_count: store.students.filter((s) => s.class_id === c.id && s.status === 'AKTIF').length,
          };
        })
        .sort(
          (a, b) =>
            (gradeOrder[a.grade_level] || 9) - (gradeOrder[b.grade_level] || 9) ||
            String(a.name).localeCompare(String(b.name), 'id', { numeric: true })
        );
    },
    async createClass({ name, grade_level, major_program, academic_year, homeroom_teacher_id }) {
      const store = loadStore();
      const cleanName = String(name).trim();
      if (store.classes.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) {
        const err = new Error('Nama kelas sudah ada.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const cls = {
        id: nextId(store, 'classes'),
        name: cleanName,
        grade_level,
        major_program: major_program || (grade_level === 'X' ? 'Fase E · Umum (Kurikulum Merdeka)' : 'Fase F · Mapel Pilihan'),
        academic_year: academic_year || store.app_settings.active_academic_year,
        homeroom_teacher_id: homeroom_teacher_id ? Number(homeroom_teacher_id) : null,
        is_active: 1,
      };
      store.classes.push(cls);
      saveStore(store);
      return {
        ...cls,
        curriculum_phase: cls.grade_level === 'X' ? 'Fase E' : 'Fase F',
      };
    },
    async updateClass(id, data) {
      const store = loadStore();
      const cid = Number(id);
      const cls = store.classes.find((c) => c.id === cid);
      if (!cls) return null;
      if (data.name !== undefined) {
        const cleanName = String(data.name).trim();
        if (store.classes.some((c) => c.id !== cid && c.name.toLowerCase() === cleanName.toLowerCase())) {
          const err = new Error('Nama kelas sudah digunakan oleh kelas lain.');
          err.code = 'ER_DUP_ENTRY';
          throw err;
        }
        cls.name = cleanName;
      }
      if (data.grade_level) cls.grade_level = data.grade_level;
      if (data.major_program !== undefined) cls.major_program = String(data.major_program).trim();
      if (data.academic_year) cls.academic_year = String(data.academic_year).trim();
      if (data.homeroom_teacher_id !== undefined) {
        cls.homeroom_teacher_id = data.homeroom_teacher_id ? Number(data.homeroom_teacher_id) : null;
      }
      saveStore(store);
      return {
        ...cls,
        curriculum_phase: cls.grade_level === 'X' ? 'Fase E' : 'Fase F',
      };
    },
    async deleteClass(id) {
      const store = loadStore();
      const cid = Number(id);
      const idx = store.classes.findIndex((c) => c.id === cid);
      if (idx === -1) return false;
      store.classes.splice(idx, 1);
      store.users.forEach((u) => {
        if (Array.isArray(u.assigned_class_ids)) {
          u.assigned_class_ids = u.assigned_class_ids.filter((x) => Number(x) !== cid);
        }
      });
      saveStore(store);
      return true;
    },
    async listStudents({ classId, status, search } = {}) {
      const store = loadStore();
      const classMap = new Map(store.classes.map((c) => [c.id, c]));
      let list = store.students.map((st) => {
        const cls = classMap.get(st.class_id);
        return {
          ...st,
          class_name: cls ? cls.name : '-',
          grade_level: cls ? cls.grade_level : '-',
          violation_count: store.violation_cases.filter((v) => v.student_id === st.id).length,
          positive_count: store.positive_records.filter((p) => p.student_id === st.id).length,
          achievement_count: store.student_achievements.filter((a) => a.student_id === st.id).length,
        };
      });
      if (status && status !== 'ALL') {
        list = list.filter((s) => s.status === status);
      } else if (!status) {
        list = list.filter((s) => s.status === 'AKTIF');
      }
      if (classId) list = list.filter((s) => s.class_id === Number(classId));
      if (search) {
        const q = String(search).trim().toLowerCase();
        list = list.filter(
          (s) =>
            s.full_name.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            (s.nisn && s.nisn.toLowerCase().includes(q)) ||
            s.class_name.toLowerCase().includes(q)
        );
      }
      return list.sort((a, b) => a.class_name.localeCompare(b.class_name) || a.full_name.localeCompare(b.full_name));
    },
    async findStudentById(id) {
      const list = await this.listStudents({ status: 'ALL' });
      return list.find((s) => s.id === Number(id)) || null;
    },
    async createStudent(data) {
      const store = loadStore();
      if (store.students.some((s) => s.nis === String(data.nis).trim())) {
        const err = new Error('NIS siswa sudah terdaftar.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const st = {
        id: nextId(store, 'students'),
        nis: String(data.nis).trim(),
        nisn: String(data.nisn || '').trim(),
        full_name: String(data.full_name).trim(),
        gender: data.gender === 'P' ? 'P' : 'L',
        class_id: Number(data.class_id),
        entry_year: data.entry_year ? Number(data.entry_year) : new Date().getFullYear(),
        graduation_year: null,
        parent_name: String(data.parent_name || '').trim(),
        parent_phone: String(data.parent_phone || '').trim(),
        address: String(data.address || '').trim(),
        status: 'AKTIF',
      };
      store.students.push(st);
      saveStore(store);
      return this.findStudentById(st.id);
    },
    async updateStudent(id, data) {
      const store = loadStore();
      const st = store.students.find((s) => s.id === Number(id));
      if (!st) return null;
      if (data.nis) st.nis = String(data.nis).trim();
      if (data.nisn !== undefined) st.nisn = String(data.nisn || '').trim();
      if (data.full_name) st.full_name = String(data.full_name).trim();
      if (data.gender) st.gender = data.gender === 'P' ? 'P' : 'L';
      if (data.class_id) st.class_id = Number(data.class_id);
      if (data.parent_name !== undefined) st.parent_name = String(data.parent_name || '').trim();
      if (data.parent_phone !== undefined) st.parent_phone = String(data.parent_phone || '').trim();
      if (data.address !== undefined) st.address = String(data.address || '').trim();
      if (data.status) st.status = data.status;
      saveStore(store);
      return this.findStudentById(st.id);
    },
    async deleteStudent(id) {
      const store = loadStore();
      const idx = store.students.findIndex((s) => s.id === Number(id));
      if (idx === -1) return false;
      store.students.splice(idx, 1);
      saveStore(store);
      return true;
    },
    async promoteOrGraduateStudents({ student_ids, movement_type, to_class_id, academic_year, graduation_year, notes, user_id }) {
      const store = loadStore();
      let processed = 0;
      student_ids.forEach((sid) => {
        const st = store.students.find((x) => x.id === Number(sid));
        if (!st) return;
        const fromClassId = st.class_id;
        const effectiveToClassId =
          movement_type === 'NAIK_KELAS' || movement_type === 'PINDAH_KELAS'
            ? to_class_id
              ? Number(to_class_id)
              : null
            : null;
        if (movement_type === 'NAIK_KELAS' || movement_type === 'PINDAH_KELAS') {
          if (effectiveToClassId) st.class_id = effectiveToClassId;
          st.status = 'AKTIF';
        } else if (movement_type === 'LULUS_ALUMNI') {
          st.status = 'ALUMNI';
          st.graduation_year = graduation_year ? Number(graduation_year) : new Date().getFullYear();
        } else if (movement_type === 'PINDAH_KELUAR') {
          st.status = 'PINDAH';
        }
        store.student_class_history.push({
          id: nextId(store, 'student_class_history'),
          student_id: st.id,
          from_class_id: fromClassId,
          to_class_id: effectiveToClassId,
          academic_year: academic_year || store.app_settings.active_academic_year,
          movement_type,
          notes: String(notes || '').trim(),
          processed_by: user_id || null,
          processed_at: new Date().toISOString(),
        });
        processed++;
      });
      saveStore(store);
      return { processed };
    },
    async listClassHistory() {
      const store = loadStore();
      const stuMap = new Map(store.students.map((s) => [s.id, s]));
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      return store.student_class_history
        .map((h) => ({
          ...h,
          student_name: stuMap.get(h.student_id) ? stuMap.get(h.student_id).full_name : '-',
          nis: stuMap.get(h.student_id) ? stuMap.get(h.student_id).nis : '-',
          from_class_name: h.from_class_id && clsMap.get(h.from_class_id) ? clsMap.get(h.from_class_id).name : '-',
          to_class_name: h.to_class_id && clsMap.get(h.to_class_id) ? clsMap.get(h.to_class_id).name : '-',
        }))
        .sort((a, b) => b.id - a.id);
    },
    async listSubjects() {
      return loadStore().subjects.filter((s) => s.is_active);
    },
    async createSubject({ code, name, subject_group }) {
      const store = loadStore();
      const cleanCode = String(code).trim().toUpperCase();
      if (store.subjects.some((s) => s.code === cleanCode)) {
        const err = new Error('Kode mata pelajaran sudah terdaftar.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const subj = {
        id: nextId(store, 'subjects'),
        code: cleanCode,
        name: String(name).trim(),
        subject_group: String(subject_group || 'Umum').trim(),
        is_active: 1,
      };
      store.subjects.push(subj);
      saveStore(store);
      return subj;
    },
    async deleteSubject(subjectId) {
      const store = loadStore();
      const sid = Number(subjectId);
      const idx = store.subjects.findIndex((s) => Number(s.id) === sid);
      if (idx === -1) return { status: 404, error: 'Mata pelajaran tidak ditemukan.' };
      if (store.teaching_assignments.some((ta) => Number(ta.subject_id) === sid)) {
        return {
          status: 400,
          error: 'Mata pelajaran tidak dapat dihapus karena masih digunakan pada jadwal mengajar.',
        };
      }
      if (store.student_grades.some((g) => Number(g.subject_id) === sid)) {
        return {
          status: 400,
          error: 'Mata pelajaran tidak dapat dihapus karena sudah memiliki data nilai siswa.',
        };
      }
      store.subjects.splice(idx, 1);
      store.users.forEach((u) => {
        if (Array.isArray(u.assigned_subject_ids)) {
          u.assigned_subject_ids = u.assigned_subject_ids.filter((x) => Number(x) !== sid);
        }
      });
      saveStore(store);
      return { deleted: true };
    },
    async listTeachingAssignments({ teacherId, classId } = {}) {
      const store = loadStore();
      const userMap = new Map(store.users.map((u) => [u.id, u]));
      const subjMap = new Map(store.subjects.map((s) => [s.id, s]));
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      let list = store.teaching_assignments.map((ta) => {
        const teacher = userMap.get(ta.teacher_id);
        const subj = subjMap.get(ta.subject_id);
        const cls = clsMap.get(ta.class_id);
        const sessCount = store.subject_sessions.filter((ss) => ss.assignment_id === ta.id).length;
        return {
          ...ta,
          teacher_name: teacher ? teacher.full_name : '-',
          subject_code: subj ? subj.code : '-',
          subject_name: subj ? subj.name : '-',
          class_name: cls ? cls.name : '-',
          session_count: sessCount,
        };
      });
      if (teacherId) list = list.filter((x) => x.teacher_id === Number(teacherId));
      if (classId) list = list.filter((x) => x.class_id === Number(classId));
      return list;
    },
    async findTeachingAssignmentById(id) {
      const list = await this.listTeachingAssignments({});
      return list.find((x) => x.id === Number(id)) || null;
    },
    async createTeachingAssignment(data) {
      const store = loadStore();
      const dup = store.teaching_assignments.some(
        (ta) =>
          ta.teacher_id === Number(data.teacher_id) &&
          ta.subject_id === Number(data.subject_id) &&
          ta.class_id === Number(data.class_id) &&
          ta.academic_year === (data.academic_year || store.app_settings.active_academic_year) &&
          ta.semester === (data.semester || store.app_settings.active_semester)
      );
      if (dup) {
        const err = new Error('Penugasan guru mapel pada kelas dan semester ini sudah ada.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const item = {
        id: nextId(store, 'teaching_assignments'),
        teacher_id: Number(data.teacher_id),
        subject_id: Number(data.subject_id),
        class_id: Number(data.class_id),
        academic_year: data.academic_year || store.app_settings.active_academic_year,
        semester: data.semester || store.app_settings.active_semester,
        day_of_week: data.day_of_week || 'FLEKSIBEL',
        start_time: data.start_time || null,
        end_time: data.end_time || null,
        is_flexible: data.is_flexible !== undefined ? (data.is_flexible ? 1 : 0) : 1,
      };
      store.teaching_assignments.push(item);
      saveStore(store);
      return item;
    },
    async deleteTeachingAssignment(id) {
      const store = loadStore();
      const idx = store.teaching_assignments.findIndex((ta) => ta.id === Number(id));
      if (idx === -1) return false;
      store.teaching_assignments.splice(idx, 1);
      saveStore(store);
      return true;
    },
    async listSubjectSessions(assignmentId, { academicYear, semester } = {}) {
      const store = loadStore();
      const yr = String(academicYear || store.app_settings.active_academic_year || '2026/2027').trim();
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      return store.subject_sessions
        .filter((s) => {
          if (s.assignment_id !== Number(assignmentId)) return false;
          const sYr = String(s.academic_year || store.app_settings.active_academic_year || '2026/2027').trim();
          const sSem =
            s.semester ||
            (Number(String(s.session_date || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
          return sYr === yr && sSem === sem;
        })
        .sort((a, b) => b.meeting_number - a.meeting_number);
    },
    async findSubjectSessionById(sessionId) {
      const store = loadStore();
      return store.subject_sessions.find((s) => s.id === Number(sessionId)) || null;
    },
    async createNextSubjectSession({ assignmentId, sessionDate, topic, academicYear, semester, userId }) {
      const store = loadStore();
      const assign = store.teaching_assignments.find((ta) => ta.id === Number(assignmentId));
      if (!assign) return null;
      const yr = String(academicYear || store.app_settings.active_academic_year || '2026/2027').trim();
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const existing = store.subject_sessions.filter((s) => {
        if (s.assignment_id !== Number(assignmentId)) return false;
        const sYr = String(s.academic_year || store.app_settings.active_academic_year || '2026/2027').trim();
        const sSem =
          s.semester ||
          (Number(String(s.session_date || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
        return sYr === yr && sSem === sem;
      });
      const maxMeeting = existing.reduce((m, s) => Math.max(m, s.meeting_number), 0);
      const sess = {
        id: nextId(store, 'subject_sessions'),
        assignment_id: Number(assignmentId),
        academic_year: yr,
        semester: sem,
        meeting_number: maxMeeting + 1,
        session_date: formatDateValue(sessionDate) || getTodayDateString(),
        topic: String(topic || '').trim(),
        created_by: userId || null,
        created_at: new Date().toISOString(),
      };
      store.subject_sessions.push(sess);
      saveStore(store);
      return sess;
    },
    async getAttendanceSheet({ scope, classId, sessionId, date }) {
      const store = loadStore();
      const targetDate = formatDateValue(date) || getTodayDateString();
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      const students = store.students.filter(
        (s) => s.status === 'AKTIF' && (!classId || s.class_id === Number(classId))
      );
      const matched = store.attendance_records.filter((a) => {
        if (a.attendance_scope !== scope) return false;
        if (scope === 'GURU_MAPEL') {
          return Number(a.session_id) === Number(sessionId);
        }
        return a.attendance_date === targetDate;
      });
      const recMap = new Map(matched.map((r) => [r.student_id, r]));
      return students
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((st) => {
          const r = recMap.get(st.id);
          const cls = clsMap.get(st.class_id);
          return {
            student_id: st.id,
            nis: st.nis,
            full_name: st.full_name,
            gender: st.gender,
            class_id: st.class_id,
            class_name: cls ? cls.name : '-',
            status: r ? r.status : 'HADIR',
            keterangan: r ? r.keterangan : '',
            recorded: Boolean(r),
          };
        });
    },
    async saveAttendanceBatch({ scope, classId, sessionId, date, academicYear, semester, records, userId }) {
      const store = loadStore();
      const targetDate = formatDateValue(date) || getTodayDateString();
      const yr = academicYear || store.app_settings.active_academic_year;
      const sem = semester || store.app_settings.active_semester;

      records.forEach((item) => {
        const sid = Number(item.student_id);
        const existing = store.attendance_records.find((a) => {
          if (a.student_id !== sid || a.attendance_scope !== scope) return false;
          if (scope === 'GURU_MAPEL') return Number(a.session_id) === Number(sessionId);
          return a.attendance_date === targetDate;
        });
        if (existing) {
          existing.academic_year = yr;
          existing.semester = sem;
          existing.status = item.status;
          existing.keterangan = String(item.keterangan || '').trim();
          existing.recorded_by = userId || null;
        } else {
          store.attendance_records.push({
            id: nextId(store, 'attendance_records'),
            student_id: sid,
            class_id: Number(classId),
            attendance_scope: scope,
            session_id: scope === 'GURU_MAPEL' ? Number(sessionId) : null,
            attendance_date: targetDate,
            academic_year: yr,
            semester: sem,
            status: item.status,
            keterangan: String(item.keterangan || '').trim(),
            recorded_by: userId || null,
            created_at: new Date().toISOString(),
          });
        }
      });

      saveStore(store);
      return { savedCount: records.length, date: targetDate };
    },
    async getAttendanceRecap({
      scope,
      classId,
      allowedClassIds,
      allowedWaliClassIds,
      restrictMapelToAssignmentIds,
      assignmentId,
      periodType,
      date,
      month,
      semester,
      academicYear,
    }) {
      const store = loadStore();
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      let allowedSet = null;
      if (Array.isArray(allowedClassIds)) {
        const cleanIds = allowedClassIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
        if (cleanIds.length === 0) return [];
        allowedSet = new Set(cleanIds);
      }
      const allowedWaliSet = Array.isArray(allowedWaliClassIds)
        ? new Set(allowedWaliClassIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))
        : null;
      let mapelExemptSet = null;
      let mapelAllowedSessionSet = null;
      if (restrictMapelToAssignmentIds && typeof restrictMapelToAssignmentIds === 'object') {
        mapelExemptSet = new Set(
          (Array.isArray(restrictMapelToAssignmentIds.exemptClassIds)
            ? restrictMapelToAssignmentIds.exemptClassIds
            : []
          )
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0)
        );
        const cleanAssignSet = new Set(
          (Array.isArray(restrictMapelToAssignmentIds.assignmentIds)
            ? restrictMapelToAssignmentIds.assignmentIds
            : []
          )
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0)
        );
        mapelAllowedSessionSet = new Set(
          store.subject_sessions
            .filter((ss) => cleanAssignSet.has(Number(ss.assignment_id)))
            .map((ss) => Number(ss.id))
        );
      }
      const students = store.students.filter(
        (s) =>
          s.status === 'AKTIF' &&
          (!classId || s.class_id === Number(classId)) &&
          (!allowedSet || allowedSet.has(Number(s.class_id)))
      );
      const yr = academicYear || store.app_settings.active_academic_year;
      const sem = semester || store.app_settings.active_semester;
      const targetDate = formatDateValue(date) || getTodayDateString();
      const monthPrefix = month ? String(month).slice(0, 7) : getTodayDateString().slice(0, 7);
      const allowedSessionIds =
        assignmentId && (!scope || scope === 'GURU_MAPEL')
          ? new Set(
              store.subject_sessions
                .filter((ss) => ss.assignment_id === Number(assignmentId))
                .map((ss) => ss.id)
            )
          : null;

      return students
        .map((st) => {
          const recs = store.attendance_records.filter((a) => {
            if (a.student_id !== st.id) return false;
            if (scope && scope !== 'ALL' && a.attendance_scope !== scope) return false;
            if (
              allowedWaliSet &&
              a.attendance_scope === 'WALI_KELAS' &&
              !allowedWaliSet.has(Number(st.class_id))
            ) {
              return false;
            }
            if (
              mapelAllowedSessionSet &&
              a.attendance_scope === 'GURU_MAPEL' &&
              !mapelExemptSet.has(Number(st.class_id)) &&
              !mapelAllowedSessionSet.has(Number(a.session_id))
            ) {
              return false;
            }
            if (allowedSessionIds && !allowedSessionIds.has(Number(a.session_id))) return false;
            if (periodType === 'HARIAN') return a.attendance_date === targetDate;
            if (periodType === 'BULANAN') return a.attendance_date.startsWith(monthPrefix);
            if (periodType === 'SEMESTER') return a.academic_year === yr && a.semester === sem;
            if (periodType === 'TAHUNAN') return a.academic_year === yr;
            return true;
          });
          const c = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
          recs.forEach((r) => {
            if (c[r.status] !== undefined) c[r.status]++;
          });
          const total = recs.length;
          const pct = total > 0 ? Math.round((c.HADIR / total) * 100) : 100;
          const cls = clsMap.get(st.class_id);
          return {
            student_id: st.id,
            class_id: st.class_id,
            nis: st.nis,
            full_name: st.full_name,
            class_name: cls ? cls.name : '-',
            ...c,
            total,
            persentase: pct,
          };
        })
        .sort((a, b) => a.class_name.localeCompare(b.class_name) || a.full_name.localeCompare(b.full_name));
    },
    async getGradeWeights({ subjectId, classId, academicYear, semester }) {
      const store = loadStore();
      return resolveEffectiveWeights(store, { subjectId, classId, academicYear, semester });
    },
    async saveGradeWeights({ subjectId, classId, academicYear, semester, weight_tugas, weight_uh, weight_uts, weight_uas, updatedBy }) {
      const store = loadStore();
      const settings = store.app_settings;
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      if (!Array.isArray(store.grade_weight_overrides)) store.grade_weight_overrides = [];
      let item = store.grade_weight_overrides.find(
        (o) =>
          Number(o.subject_id) === Number(subjectId) &&
          Number(o.class_id) === Number(classId) &&
          o.academic_year === yr &&
          o.semester === sem
      );
      if (!item) {
        item = {
          id: nextId(store, 'grade_weight_overrides'),
          subject_id: Number(subjectId),
          class_id: Number(classId),
          academic_year: yr,
          semester: sem,
        };
        store.grade_weight_overrides.push(item);
      }
      item.weight_tugas = Number(weight_tugas);
      item.weight_uh = Number(weight_uh);
      item.weight_uts = Number(weight_uts);
      item.weight_uas = Number(weight_uas);
      item.updated_by = updatedBy || null;
      item.updated_at = new Date().toISOString();

      const effective = resolveEffectiveWeights(store, { subjectId, classId, academicYear: yr, semester: sem });
      recalculateScopeGrades(store, { subjectId, classId, academicYear: yr, semester: sem, weights: effective });
      saveStore(store);
      return effective;
    },
    async resetGradeWeights({ subjectId, classId, academicYear, semester }) {
      const store = loadStore();
      const settings = store.app_settings;
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      store.grade_weight_overrides = (store.grade_weight_overrides || []).filter(
        (o) =>
          !(
            Number(o.subject_id) === Number(subjectId) &&
            Number(o.class_id) === Number(classId) &&
            o.academic_year === yr &&
            o.semester === sem
          )
      );
      const effective = resolveEffectiveWeights(store, { subjectId, classId, academicYear: yr, semester: sem });
      recalculateScopeGrades(store, { subjectId, classId, academicYear: yr, semester: sem, weights: effective });
      saveStore(store);
      return effective;
    },
    async getGradeSheet({ subjectId, classId, academicYear, semester }) {
      const store = loadStore();
      const settings = store.app_settings;
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const effectiveWeights = resolveEffectiveWeights(store, {
        subjectId,
        classId,
        academicYear: yr,
        semester: sem,
      });
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      const students = store.students
        .filter((s) => s.status === 'AKTIF' && s.class_id === Number(classId))
        .sort((a, b) => a.full_name.localeCompare(b.full_name));

      return students.map((st) => {
        const g = store.student_grades.find(
          (x) =>
            x.student_id === st.id &&
            x.subject_id === Number(subjectId) &&
            x.academic_year === yr &&
            x.semester === sem
        );
        const cls = clsMap.get(st.class_id);
        const row = {
          student_id: st.id,
          nis: st.nis,
          full_name: st.full_name,
          class_name: cls ? cls.name : '-',
          uts: g ? g.uts : null,
          uas: g ? g.uas : null,
          nilai_akhir: g ? g.nilai_akhir : null,
        };
        for (let i = 1; i <= 10; i++) {
          row['tugas_' + i] = g ? g['tugas_' + i] : null;
          row['ket_tugas_' + i] = g ? g['ket_tugas_' + i] || '' : '';
        }
        for (let i = 1; i <= 4; i++) {
          row['uh_' + i] = g ? g['uh_' + i] : null;
        }
        const metrics = computeGradeMetrics(row, effectiveWeights);
        row.avg_tugas = metrics.avg_tugas;
        row.avg_uh = metrics.avg_uh;
        row.nilai_akhir = metrics.nilai_akhir !== null ? metrics.nilai_akhir : row.nilai_akhir;
        row.predikat = metrics.predikat;
        return row;
      });
    },
    async getGradeClassRecap({ classId, academicYear, semester }) {
      const store = loadStore();
      const settings = store.app_settings;
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const cls = store.classes.find((c) => c.id === Number(classId));
      const subjects = [...store.subjects].sort((a, b) => a.name.localeCompare(b.name));
      const students = store.students
        .filter((s) => s.status === 'AKTIF' && s.class_id === Number(classId))
        .sort((a, b) => a.full_name.localeCompare(b.full_name));

      const rows = students.map((st) => {
        const scores = {};
        const validScores = [];
        subjects.forEach((subj) => {
          const g = store.student_grades.find(
            (x) =>
              x.student_id === st.id &&
              x.subject_id === subj.id &&
              x.academic_year === yr &&
              x.semester === sem
          );
          const effectiveWeights = resolveEffectiveWeights(store, {
            subjectId: subj.id,
            classId,
            academicYear: yr,
            semester: sem,
          });
          const val = g ? computeGradeMetrics(g, effectiveWeights).nilai_akhir : null;
          scores[subj.id] = val;
          if (val !== null) validScores.push(val);
        });
        const avgOverall = validScores.length
          ? Number((validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(2))
          : null;
        const predikat =
          avgOverall === null
            ? '-'
            : avgOverall >= 90
            ? 'A'
            : avgOverall >= 80
            ? 'B'
            : avgOverall >= 70
            ? 'C'
            : 'D';
        return {
          student_id: st.id,
          nis: st.nis,
          full_name: st.full_name,
          class_name: cls ? cls.name : '-',
          scores,
          graded_subjects: validScores.length,
          avg_overall: avgOverall,
          predikat,
        };
      });

      return { subjects, rows };
    },
    async saveGradeBatch({ subjectId, classId, teacherId, academicYear, semester, entries }) {
      const store = loadStore();
      const settings = store.app_settings;
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const effectiveWeights = resolveEffectiveWeights(store, {
        subjectId,
        classId,
        academicYear: yr,
        semester: sem,
      });

      entries.forEach((item) => {
        const sid = Number(item.student_id);
        let existing = store.student_grades.find(
          (x) =>
            x.student_id === sid &&
            x.subject_id === Number(subjectId) &&
            x.academic_year === yr &&
            x.semester === sem
        );
        if (!existing) {
          existing = {
            id: nextId(store, 'student_grades'),
            student_id: sid,
            subject_id: Number(subjectId),
            class_id: Number(classId),
            teacher_id: teacherId || null,
            academic_year: yr,
            semester: sem,
          };
          store.student_grades.push(existing);
        }
        existing.class_id = Number(classId);
        existing.teacher_id = teacherId || existing.teacher_id;
        for (let i = 1; i <= 10; i++) {
          const val = item['tugas_' + i];
          existing['tugas_' + i] = val === '' || val === null || val === undefined ? null : Number(val);
          existing['ket_tugas_' + i] = String(item['ket_tugas_' + i] || '').trim().slice(0, 160);
        }
        for (let i = 1; i <= 4; i++) {
          const val = item['uh_' + i];
          existing['uh_' + i] = val === '' || val === null || val === undefined ? null : Number(val);
        }
        existing.uts = item.uts === '' || item.uts === null || item.uts === undefined ? null : Number(item.uts);
        existing.uas = item.uas === '' || item.uas === null || item.uas === undefined ? null : Number(item.uas);
        existing.nilai_akhir = computeWeightedFinalGrade(existing, effectiveWeights);
      });

      saveStore(store);
      return { savedCount: entries.length, weights: effectiveWeights };
    },
    async listBkCatalog() {
      return loadStore().bk_catalog.filter((b) => b.is_active);
    },
    async createBkCatalog({ code, category, severity, aspect, title, default_points }) {
      const store = loadStore();
      const cleanCode = String(code).trim().toUpperCase();
      if (store.bk_catalog.some((b) => b.code === cleanCode)) {
        const err = new Error('Kode katalog BK sudah digunakan.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const item = {
        id: nextId(store, 'bk_catalog'),
        code: cleanCode,
        category,
        severity,
        aspect: String(aspect || '').trim(),
        title: String(title).trim(),
        default_points: Number(default_points || 0),
        is_active: 1,
      };
      store.bk_catalog.push(item);
      saveStore(store);
      return item;
    },
    async deleteBkCatalog(id) {
      const store = loadStore();
      const targetId = Number(id);
      const idx = store.bk_catalog.findIndex((b) => b.id === targetId);
      if (idx === -1) return false;
      store.bk_catalog.splice(idx, 1);
      store.violation_cases.forEach((vc) => {
        if (Number(vc.catalog_id) === targetId) vc.catalog_id = null;
      });
      saveStore(store);
      return true;
    },
    async listViolationCases({ stage, severity, studentId, semester } = {}) {
      const store = loadStore();
      const stuMap = new Map(store.students.map((s) => [s.id, s]));
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      const userMap = new Map(store.users.map((u) => [u.id, u]));

      function resolveStage1OwnerId(vc, minutesAsc) {
        const stage1WithHandler = minutesAsc.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
        if (stage1WithHandler && stage1WithHandler.handler_id) {
          return Number(stage1WithHandler.handler_id);
        }
        if (vc.reported_by) {
          const repUser = userMap.get(Number(vc.reported_by));
          if (repUser && Array.isArray(repUser.roles) && repUser.roles.includes('GURU_MAPEL')) {
            return Number(vc.reported_by);
          }
        }
        return null;
      }

      const minutesByCaseAsc = new Map();
      store.coaching_minutes.forEach((m) => {
        if (!minutesByCaseAsc.has(m.case_id)) minutesByCaseAsc.set(m.case_id, []);
        minutesByCaseAsc.get(m.case_id).push(m);
      });
      minutesByCaseAsc.forEach((arr) => arr.sort((a, b) => a.id - b.id));

      const activeMapelByStudentOwner = new Map();
      store.violation_cases.forEach((vc) => {
        if (vc.current_stage === 'GURU_MAPEL') {
          const minsAsc = minutesByCaseAsc.get(vc.id) || [];
          const ownerId = resolveStage1OwnerId(vc, minsAsc);
          const ownerKey = vc.student_id + ':' + (ownerId !== null ? ownerId : 'unassigned');
          activeMapelByStudentOwner.set(
            ownerKey,
            (activeMapelByStudentOwner.get(ownerKey) || 0) + Number(vc.mapel_count || 0)
          );
        }
      });

      let list = store.violation_cases.map((vc) => {
        const st = stuMap.get(vc.student_id);
        const cls = clsMap.get(vc.class_id);
        const rep = vc.reported_by ? userMap.get(vc.reported_by) : null;
        const dec = vc.decided_by ? userMap.get(vc.decided_by) : null;
        const homeroomId = cls && cls.homeroom_teacher_id ? Number(cls.homeroom_teacher_id) : null;
        const homeroomUser = homeroomId ? userMap.get(homeroomId) : null;
        const minutesAsc = minutesByCaseAsc.get(vc.id) || [];
        const minutes = [...minutesAsc].reverse();
        const hasAnyMapelMinute = minutesAsc.some((m) => m.stage === 'GURU_MAPEL');
        const reporterRoles = rep && Array.isArray(rep.roles) ? rep.roles : [];
        const directWaliSource =
          vc.current_stage !== 'GURU_MAPEL' &&
          Number(vc.mapel_count || 0) === 0 &&
          !hasAnyMapelMinute &&
          vc.reported_by
            ? resolveDirectWaliKelasSource(reporterRoles, vc.reported_by, homeroomId)
            : null;
        const directToWaliKelas = Boolean(directWaliSource);
        const stage1WithHandler = minutesAsc.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
        const stage1OwnerId = directToWaliKelas ? null : resolveStage1OwnerId(vc, minutesAsc);
        const stage1OwnerUser = stage1OwnerId ? userMap.get(stage1OwnerId) : null;
        const stage1OwnerName = stage1OwnerUser
          ? stage1OwnerUser.full_name
          : stage1WithHandler && stage1WithHandler.handler_name
          ? stage1WithHandler.handler_name
          : null;
        const mapelDelMin = minutes.find((m) => m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS') || null;
        const waliDelMin = minutes.find((m) => m.stage === 'WALI_KELAS' && m.escalated_to === 'GURU_BK') || null;
        const bkDelMin = minutes.find((m) => m.stage === 'GURU_BK' && m.escalated_to === 'KEPALA_MADRASAH') || null;
        const ownerKey = vc.student_id + ':' + (stage1OwnerId !== null ? stage1OwnerId : 'unassigned');
        return {
          ...vc,
          student_name: st ? st.full_name : '-',
          nis: st ? st.nis : '-',
          parent_name: st ? st.parent_name : '-',
          parent_phone: st ? st.parent_phone : '-',
          class_name: cls ? cls.name : '-',
          homeroom_teacher_id: homeroomId,
          homeroom_teacher_name: homeroomUser ? homeroomUser.full_name : null,
          reporter_name: rep ? rep.full_name : 'Guru / Sistem',
          stage1_owner_id: stage1OwnerId,
          stage1_owner_name: stage1OwnerName,
          decider_name: dec ? dec.full_name : null,
          student_mapel_active_count: activeMapelByStudentOwner.get(ownerKey) || Number(vc.mapel_count || 0),
          delegated_from_mapel: Boolean(mapelDelMin),
          direct_to_walikelas: directToWaliKelas,
          direct_walikelas_source: directWaliSource,
          delegated_from_walikelas: Boolean(waliDelMin),
          delegated_from_bk: Boolean(bkDelMin),
          mapel_delegation_minute: mapelDelMin
            ? {
                id: mapelDelMin.id,
                document_number: mapelDelMin.document_number,
                action_date: mapelDelMin.action_date,
                handler_name: mapelDelMin.handler_name,
              }
            : null,
          walikelas_delegation_minute: waliDelMin
            ? {
                id: waliDelMin.id,
                document_number: waliDelMin.document_number,
                action_date: waliDelMin.action_date,
                handler_name: waliDelMin.handler_name,
              }
            : null,
          bk_delegation_minute: bkDelMin
            ? {
                id: bkDelMin.id,
                document_number: bkDelMin.document_number,
                action_date: bkDelMin.action_date,
                handler_name: bkDelMin.handler_name,
              }
            : null,
          minutes,
        };
      });

      if (stage) list = list.filter((x) => x.current_stage === stage);
      if (severity) list = list.filter((x) => x.severity === severity);
      if (studentId) list = list.filter((x) => x.student_id === Number(studentId));
      if (semester === 'GANJIL' || semester === 'GENAP') {
        list = list.filter((x) => {
          const itemSem =
            x.semester ||
            (Number(String(x.occurred_on || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
          return itemSem === semester;
        });
      }
      return list.sort((a, b) => b.id - a.id);
    },
    async createViolationCase({ student_id, severity, manual_criteria, catalog_id, description, occurred_on, semester, initial_stage, reported_by }) {
      const store = loadStore();
      const st = store.students.find((s) => s.id === Number(student_id));
      if (!st) return null;
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const item = {
        id: nextId(store, 'violation_cases'),
        student_id: st.id,
        class_id: st.class_id,
        severity,
        manual_criteria: String(manual_criteria).trim(),
        catalog_id: catalog_id ? Number(catalog_id) : null,
        description: String(description || '').trim(),
        occurred_on: formatDateValue(occurred_on) || getTodayDateString(),
        semester: sem,
        reported_by: reported_by || null,
        current_stage: initial_stage || 'GURU_MAPEL',
        mapel_count: 0,
        walikelas_count: 0,
        bk_count: 0,
        final_decision: 'BELUM_ADA',
        final_decision_note: '',
        decided_by: null,
        decided_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.violation_cases.push(item);
      saveStore(store);
      return item;
    },
    async handleViolationCase(caseId, { action, summary, follow_up_plan, student_commitment, parent_present, final_decision, final_decision_note, user }) {
      const store = loadStore();
      const vc = store.violation_cases.find((x) => x.id === Number(caseId));
      if (!vc || vc.current_stage === 'SELESAI') return null;

      const caseMinutes = store.coaching_minutes.filter((m) => m.case_id === vc.id);
      const stage = vc.current_stage;
      let seq = 1;
      let escalatedTo = 'TIDAK';

      const userRoles = user && Array.isArray(user.roles) ? user.roles : [];
      const cls = store.classes.find((c) => c.id === vc.class_id);

      if (stage === 'GURU_MAPEL') {
        const userMap = new Map(store.users.map((u) => [u.id, u]));
        function getCaseStage1OwnerId(cItem) {
          const cMins = store.coaching_minutes
            .filter((m) => m.case_id === cItem.id)
            .sort((a, b) => a.id - b.id);
          const m1 = cMins.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
          if (m1 && m1.handler_id) return Number(m1.handler_id);
          if (cItem.reported_by) {
            const ru = userMap.get(Number(cItem.reported_by));
            if (ru && Array.isArray(ru.roles) && ru.roles.includes('GURU_MAPEL')) {
              return Number(cItem.reported_by);
            }
          }
          return null;
        }
        const stage1OwnerId = getCaseStage1OwnerId(vc);
        if (user && stage1OwnerId !== null && Number(user.id) !== stage1OwnerId) {
          const err = new Error(
            userRoles.includes('WALI_KELAS') && !userRoles.includes('GURU_MAPEL')
              ? 'Siswa ini sedang dalam proses pembinaan oleh Guru Mapel. Wali Kelas baru dapat menangani setelah Guru Mapel melimpahkan kasus secara resmi.'
              : 'Kasus ini sedang ditangani oleh Guru Mapel lain. Guru Mapel lain tidak dapat ikut campur menangani kasus ini kecuali mencatat & menangani pembinaan miliknya sendiri.'
          );
          err.statusCode = 403;
          throw err;
        }
        if (user && stage1OwnerId === null && userRoles.includes('WALI_KELAS') && !userRoles.includes('GURU_MAPEL')) {
          const err = new Error('Wali Kelas belum dapat menangani karena Guru Mapel belum melimpahkan kasus ini secara resmi.');
          err.statusCode = 403;
          throw err;
        }
        const effectiveOwnerId = stage1OwnerId !== null ? stage1OwnerId : user ? Number(user.id) : null;
        const activeStudentMapelBefore = store.violation_cases
          .filter((x) => {
            if (x.student_id !== vc.student_id || x.current_stage !== 'GURU_MAPEL') return false;
            const xOwner = getCaseStage1OwnerId(x);
            return effectiveOwnerId !== null ? xOwner === effectiveOwnerId : x.id === vc.id;
          })
          .reduce((sum, x) => sum + Number(x.mapel_count || 0), 0);
        vc.mapel_count += 1;
        seq = vc.mapel_count;
        const reachedLimit = vc.mapel_count >= 3 || activeStudentMapelBefore + 1 >= 3;
        if (action === 'SELESAI' && !reachedLimit) {
          vc.current_stage = 'SELESAI';
          vc.final_decision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || reachedLimit) {
          vc.current_stage = 'WALI_KELAS';
          escalatedTo = 'WALI_KELAS';
        }
      } else if (stage === 'WALI_KELAS') {
        const hasMapelDelegation = caseMinutes.some(
          (m) => m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS'
        );
        const hasAnyMapelMinute = caseMinutes.some((m) => m.stage === 'GURU_MAPEL');
        const repUser = vc.reported_by ? store.users.find((u) => Number(u.id) === Number(vc.reported_by)) : null;
        const repRoles = repUser && Array.isArray(repUser.roles) ? repUser.roles : [];
        const homeroomId = cls && cls.homeroom_teacher_id ? Number(cls.homeroom_teacher_id) : null;
        const isDirectToWaliKelas =
          !hasAnyMapelMinute &&
          Number(vc.mapel_count || 0) === 0 &&
          Boolean(vc.reported_by) &&
          Boolean(resolveDirectWaliKelasSource(repRoles, vc.reported_by, homeroomId));
        if (!hasMapelDelegation && !isDirectToWaliKelas) {
          const err = new Error('Wali Kelas belum dapat menangani karena belum ada pelimpahan dari Guru Mapel.');
          err.statusCode = 403;
          throw err;
        }
        if (user && cls && cls.homeroom_teacher_id && Number(cls.homeroom_teacher_id) !== Number(user.id)) {
          const err = new Error('Penanganan Tahap 2 hanya dapat dilakukan oleh Wali Kelas yang bertugas di kelas tersebut.');
          err.statusCode = 403;
          throw err;
        }
        vc.walikelas_count += 1;
        seq = vc.walikelas_count;
        if (action === 'SELESAI' && vc.walikelas_count < 3) {
          vc.current_stage = 'SELESAI';
          vc.final_decision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || vc.walikelas_count >= 3) {
          vc.current_stage = 'GURU_BK';
          escalatedTo = 'GURU_BK';
        }
      } else if (stage === 'GURU_BK') {
        if (!caseMinutes.some((m) => m.stage === 'WALI_KELAS' && m.escalated_to === 'GURU_BK')) {
          const err = new Error('Guru BK baru dapat menangani setelah ada pelimpahan dari Wali Kelas.');
          err.statusCode = 403;
          throw err;
        }
        vc.bk_count += 1;
        seq = vc.bk_count;
        if (action === 'SELESAI' && vc.bk_count < 3) {
          vc.current_stage = 'SELESAI';
          vc.final_decision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || vc.bk_count >= 3) {
          vc.current_stage = 'KEPALA_MADRASAH';
          escalatedTo = 'KEPALA_MADRASAH';
        }
      } else if (stage === 'KEPALA_MADRASAH') {
        if (!caseMinutes.some((m) => m.stage === 'GURU_BK' && m.escalated_to === 'KEPALA_MADRASAH')) {
          const err = new Error('Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.');
          err.statusCode = 403;
          throw err;
        }
        seq = 1;
        vc.final_decision = final_decision || 'PEMBINAAN_LANJUT';
        vc.final_decision_note = String(final_decision_note || summary || '').trim();
        vc.decided_by = user ? user.id : null;
        vc.decided_at = new Date().toISOString();
        vc.current_stage = 'SELESAI';
        escalatedTo = 'SELESAI';
      }

      vc.updated_at = new Date().toISOString();

      const now = new Date();
      const minuteId = nextId(store, 'coaching_minutes');
      const docNum =
        'BA-' +
        String(minuteId).padStart(3, '0') +
        '/Ma.12.03/PP.00.6/' +
        String(now.getMonth() + 1).padStart(2, '0') +
        '/' +
        now.getFullYear();

      const minute = {
        id: minuteId,
        case_id: vc.id,
        document_number: docNum,
        stage: stage === 'SELESAI' ? 'KEPALA_MADRASAH' : stage,
        handling_sequence: seq,
        action_date: getTodayDateString(),
        handler_id: user ? user.id : null,
        handler_name: user ? user.full_name : 'Petugas Pembinaan',
        summary: String(summary).trim(),
        follow_up_plan: String(follow_up_plan || '').trim(),
        student_commitment: String(student_commitment || '').trim(),
        parent_present: parent_present ? 1 : 0,
        escalated_to: escalatedTo,
        created_at: now.toISOString(),
      };
      store.coaching_minutes.push(minute);
      saveStore(store);

      const cases = await this.listViolationCases({});
      return {
        caseData: cases.find((c) => c.id === vc.id),
        minute,
      };
    },
    async deleteViolationCase(caseId) {
      const store = loadStore();
      const targetId = Number(caseId);
      const idx = store.violation_cases.findIndex((c) => c.id === targetId);
      if (idx === -1) return false;
      store.violation_cases.splice(idx, 1);
      store.coaching_minutes = (store.coaching_minutes || []).filter((m) => Number(m.case_id) !== targetId);
      saveStore(store);
      return true;
    },
    async getMinuteById(minuteId) {
      const store = loadStore();
      const minute = store.coaching_minutes.find((m) => m.id === Number(minuteId));
      if (!minute) return null;
      const cases = await this.listViolationCases({});
      const caseData = cases.find((c) => c.id === minute.case_id);
      return { minute, caseData };
    },
    async listPositiveRecords({ studentId, aspect, semester } = {}) {
      const store = loadStore();
      const stuMap = new Map(store.students.map((s) => [s.id, s]));
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      const userMap = new Map(store.users.map((u) => [u.id, u]));
      let list = store.positive_records.map((p) => {
        const st = stuMap.get(p.student_id);
        const cls = st ? clsMap.get(st.class_id) : null;
        const u = p.recorded_by ? userMap.get(p.recorded_by) : null;
        return {
          ...p,
          student_name: st ? st.full_name : '-',
          nis: st ? st.nis : '-',
          class_id: st ? st.class_id : null,
          class_name: cls ? cls.name : '-',
          grade_level: cls ? cls.grade_level : '',
          recorder_name: u ? u.full_name : 'Guru Madrasah',
        };
      });
      if (studentId) list = list.filter((x) => x.student_id === Number(studentId));
      if (aspect) list = list.filter((x) => x.aspect === aspect);
      if (semester === 'GANJIL' || semester === 'GENAP') {
        list = list.filter((x) => {
          const itemSem =
            x.semester ||
            (Number(String(x.recorded_on || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
          return itemSem === semester;
        });
      }
      return list.sort((a, b) => b.id - a.id);
    },
    async createPositiveRecord({ student_id, aspect, manual_criteria, description, recorded_on, semester, recorded_by }) {
      const store = loadStore();
      const st = store.students.find((s) => s.id === Number(student_id));
      if (!st) return null;
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const item = {
        id: nextId(store, 'positive_records'),
        student_id: st.id,
        aspect,
        manual_criteria: String(manual_criteria).trim(),
        description: String(description || '').trim(),
        recorded_on: formatDateValue(recorded_on) || getTodayDateString(),
        semester: sem,
        recorded_by: recorded_by || null,
        created_at: new Date().toISOString(),
      };
      store.positive_records.push(item);
      saveStore(store);
      return item;
    },
    async listAchievements({ studentId, level, semester } = {}) {
      const store = loadStore();
      const stuMap = new Map(store.students.map((s) => [s.id, s]));
      const clsMap = new Map(store.classes.map((c) => [c.id, c]));
      const userMap = new Map(store.users.map((u) => [u.id, u]));
      let list = store.student_achievements.map((a) => {
        const st = stuMap.get(a.student_id);
        const cls = st ? clsMap.get(st.class_id) : null;
        const u = a.recorded_by ? userMap.get(a.recorded_by) : null;
        return {
          ...a,
          student_name: st ? st.full_name : '-',
          nis: st ? st.nis : '-',
          class_id: st ? st.class_id : null,
          class_name: cls ? cls.name : '-',
          grade_level: cls ? cls.grade_level : '',
          recorder_name: u ? u.full_name : 'Wali Kelas',
        };
      });
      if (studentId) list = list.filter((x) => x.student_id === Number(studentId));
      if (level) list = list.filter((x) => x.level === level);
      if (semester === 'GANJIL' || semester === 'GENAP') {
        list = list.filter((x) => {
          const itemSem =
            x.semester ||
            (Number(String(x.achieved_on || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
          return itemSem === semester;
        });
      }
      return list.sort((a, b) => b.id - a.id);
    },
    async createAchievement({ student_id, title, level, rank_result, organizer, achieved_on, semester, certificate_note, recorded_by }) {
      const store = loadStore();
      const st = store.students.find((s) => s.id === Number(student_id));
      if (!st) return null;
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const item = {
        id: nextId(store, 'student_achievements'),
        student_id: st.id,
        title: String(title).trim(),
        level,
        rank_result: String(rank_result).trim(),
        organizer: String(organizer || '').trim(),
        achieved_on: formatDateValue(achieved_on) || getTodayDateString(),
        semester: sem,
        certificate_note: String(certificate_note || '').trim(),
        recorded_by: recorded_by || null,
        created_at: new Date().toISOString(),
      };
      store.student_achievements.push(item);
      saveStore(store);
      return item;
    },
    async getDashboardSummary() {
      const store = loadStore();
      const activeStudents = store.students.filter((s) => s.status === 'AKTIF');
      const today = getTodayDateString();
      const todayAtt = store.attendance_records.filter((a) => a.attendance_date === today);
      const presentCount = todayAtt.filter((a) => a.status === 'HADIR').length;
      const rateToday = todayAtt.length > 0 ? Math.round((presentCount / todayAtt.length) * 100) : 100;

      const stageCounts = {
        GURU_MAPEL: 0,
        WALI_KELAS: 0,
        GURU_BK: 0,
        KEPALA_MADRASAH: 0,
        SELESAI: 0,
      };
      store.violation_cases.forEach((v) => {
        if (stageCounts[v.current_stage] !== undefined) stageCounts[v.current_stage]++;
      });

      const trend = [];
      for (let i = 6; i >= 0; i--) {
        const d = getDateOffsetString(-i);
        const recs = store.attendance_records.filter((a) => a.attendance_date === d);
        trend.push({
          date: d,
          hadir: recs.filter((r) => r.status === 'HADIR').length,
          izin_sakit: recs.filter((r) => r.status === 'IZIN' || r.status === 'SAKIT').length,
          alpa: recs.filter((r) => r.status === 'ALPA').length,
        });
      }

      const activeCases = (await this.listViolationCases({})).filter((c) => c.current_stage !== 'SELESAI');

      return {
        dbMode: 'preview',
        today,
        settings: store.app_settings,
        kpis: {
          totalStudents: activeStudents.length,
          totalClasses: store.classes.length,
          attendanceRateToday: rateToday,
          activeCasesCount: activeCases.length,
          achievementsCount: store.student_achievements.length,
          positiveCount: store.positive_records.length,
        },
        stageCounts,
        attendanceTrend: trend,
        priorityQueue: activeCases.slice(0, 8),
      };
    },
    async listTeacherJournals({ userId, month, semester } = {}) {
      const store = loadStore();
      const userMap = new Map(store.users.map((u) => [Number(u.id), u]));
      let list = store.teacher_journals || [];
      if (userId !== undefined && userId !== null && userId !== '' && userId !== 'ALL') {
        list = list.filter((j) => Number(j.user_id) === Number(userId));
      }
      if (month && /^\d{4}-\d{2}$/.test(String(month))) {
        list = list.filter((j) => String(j.journal_date || '').startsWith(String(month)));
      }
      if (semester === 'GANJIL' || semester === 'GENAP') {
        list = list.filter((j) => {
          const itemSem =
            j.semester ||
            (Number(String(j.journal_date || '').slice(5, 7)) >= 7 ? 'GANJIL' : 'GENAP');
          return itemSem === semester;
        });
      }
      return list
        .map((j) => {
          const u = userMap.get(Number(j.user_id));
          const slotMap = new Map((j.slots || []).map((s) => [Number(s.slot_number), s]));
          const normalizedSlots = [];
          for (let i = 1; i <= 12; i++) {
            const found = slotMap.get(i);
            normalizedSlots.push({
              slot_number: i,
              activity_category: found ? found.activity_category || '' : '',
              activity_detail: found ? found.activity_detail || '' : '',
              target_info: found ? found.target_info || '' : '',
            });
          }
          return {
            ...j,
            teacher_name: u ? u.full_name : '-',
            teacher_nip: u ? u.nip || '' : '',
            teacher_roles: u && Array.isArray(u.roles) ? u.roles : [],
            slots: normalizedSlots,
          };
        })
        .sort((a, b) => {
          const dCmp = String(a.journal_date).localeCompare(String(b.journal_date));
          if (dCmp !== 0) return dCmp;
          return String(a.teacher_name || '').localeCompare(String(b.teacher_name || ''));
        });
    },
    async getTeacherJournalByDate({ userId, date }) {
      const store = loadStore();
      const targetDate = formatDateValue(date);
      if (!targetDate) return null;
      const found = (store.teacher_journals || []).find(
        (j) => Number(j.user_id) === Number(userId) && j.journal_date === targetDate
      );
      if (!found) return null;
      const u = store.users.find((usr) => Number(usr.id) === Number(userId));
      const slotMap = new Map((found.slots || []).map((s) => [Number(s.slot_number), s]));
      const normalizedSlots = [];
      for (let i = 1; i <= 12; i++) {
        const s = slotMap.get(i);
        normalizedSlots.push({
          slot_number: i,
          activity_category: s ? s.activity_category || '' : '',
          activity_detail: s ? s.activity_detail || '' : '',
          target_info: s ? s.target_info || '' : '',
        });
      }
      return {
        ...found,
        teacher_name: u ? u.full_name : '-',
        teacher_nip: u ? u.nip || '' : '',
        slots: normalizedSlots,
      };
    },
    async saveTeacherJournal({ userId, date, semester, summaryNote, slots }) {
      const store = loadStore();
      const targetDate = formatDateValue(date);
      const rawSem = String(semester || store.app_settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      if (!Array.isArray(store.teacher_journals)) store.teacher_journals = [];
      const slotList = Array.isArray(slots) ? slots : [];
      const normalizedSlots = [];
      for (let i = 1; i <= 12; i++) {
        const item = slotList.find((x) => Number(x.slot_number) === i) || {};
        normalizedSlots.push({
          slot_number: i,
          activity_category: String(item.activity_category || '').trim().slice(0, 60),
          activity_detail: String(item.activity_detail || '').trim().slice(0, 500),
          target_info: String(item.target_info || '').trim().slice(0, 160),
        });
      }
      const nowIso = new Date().toISOString();
      const idx = store.teacher_journals.findIndex(
        (j) => Number(j.user_id) === Number(userId) && j.journal_date === targetDate
      );
      if (idx >= 0) {
        store.teacher_journals[idx].semester = sem;
        store.teacher_journals[idx].summary_note = String(summaryNote || '').trim();
        store.teacher_journals[idx].slots = normalizedSlots;
        store.teacher_journals[idx].updated_at = nowIso;
      } else {
        store.teacher_journals.push({
          id: nextId(store, 'teacher_journals'),
          user_id: Number(userId),
          journal_date: targetDate,
          semester: sem,
          summary_note: String(summaryNote || '').trim(),
          slots: normalizedSlots,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
      saveStore(store);
      return this.getTeacherJournalByDate({ userId, date: targetDate });
    },
    async deleteTeacherJournal({ id, userId }) {
      const store = loadStore();
      if (!Array.isArray(store.teacher_journals)) return false;
      const before = store.teacher_journals.length;
      store.teacher_journals = store.teacher_journals.filter(
        (j) => !(Number(j.id) === Number(id) && Number(j.user_id) === Number(userId))
      );
      if (store.teacher_journals.length === before) return false;
      saveStore(store);
      return true;
    },
    async listJournalCategories() {
      const store = loadStore();
      return (store.journal_activity_categories || [])
        .filter((c) => c.is_active !== 0)
        .slice()
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || Number(a.id) - Number(b.id));
    },
    async createJournalCategory({ code, label, is_teaching }) {
      const store = loadStore();
      if (!Array.isArray(store.journal_activity_categories)) store.journal_activity_categories = [];
      const cleanLabel = String(label || '').trim().slice(0, 120);
      let cleanCode = String(code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 56);
      if (!cleanCode) {
        cleanCode = cleanLabel
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 52);
      }
      if (!cleanCode) {
        cleanCode = 'KEGIATAN_' + Date.now();
      }
      if (code && store.journal_activity_categories.some((c) => String(c.code).toUpperCase() === cleanCode)) {
        const err = new Error('Kode jenis kegiatan sudah ada.');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      if (!code && store.journal_activity_categories.some((c) => String(c.code).toUpperCase() === cleanCode)) {
        let suffix = 2;
        while (store.journal_activity_categories.some((c) => String(c.code).toUpperCase() === cleanCode + '_' + suffix)) {
          suffix++;
        }
        cleanCode = (cleanCode + '_' + suffix).slice(0, 60);
      }
      const maxOrder = store.journal_activity_categories.reduce(
        (m, c) => Math.max(m, Number(c.sort_order || 0)),
        0
      );
      const item = {
        id: nextId(store, 'journal_activity_categories'),
        code: cleanCode,
        label: cleanLabel,
        is_teaching: is_teaching ? 1 : 0,
        sort_order: maxOrder + 1,
        is_active: 1,
      };
      store.journal_activity_categories.push(item);
      saveStore(store);
      return item;
    },
    async updateJournalCategory(id, { label, is_teaching }) {
      const store = loadStore();
      const targetId = Number(id);
      const found = (store.journal_activity_categories || []).find((c) => Number(c.id) === targetId);
      if (!found) return null;
      if (label !== undefined) {
        found.label = String(label).trim().slice(0, 120);
      }
      if (is_teaching !== undefined) {
        found.is_teaching = is_teaching ? 1 : 0;
      }
      saveStore(store);
      return found;
    },
    async deleteJournalCategory(id) {
      const store = loadStore();
      if (!Array.isArray(store.journal_activity_categories)) return false;
      const before = store.journal_activity_categories.length;
      store.journal_activity_categories = store.journal_activity_categories.filter((c) => Number(c.id) !== Number(id));
      if (store.journal_activity_categories.length === before) return false;
      saveStore(store);
      return true;
    },
  };
}

module.exports = {
  createPreviewAdapter,
  computeWeightedFinalGrade,
  computeGradeMetrics,
  getTodayDateString,
  formatDateValue,
};
