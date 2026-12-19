'use strict';

(function () {
  const api = window.SigapApi;

  const ROLE_LABELS = {
    ADMIN: 'Administrator',
    GURU_MAPEL: 'Guru Mata Pelajaran',
    WALI_KELAS: 'Wali Kelas',
    GURU_BK: 'Guru BK',
    KEPALA_MADRASAH: 'Kepala Madrasah',
  };

  const GTK_ROLE_LABELS = {
    GURU_MAPEL: 'Guru Mata Pelajaran',
    WALI_KELAS: 'Wali Kelas',
    GURU_BK: 'Guru BK',
    KEPALA_MADRASAH: 'Kepala Madrasah',
  };

  const KURIKULUM_MERDEKA_PRESETS = [
    'Fase E · Umum (Kurikulum Merdeka)',
    'Fase F · Pilihan Saintek (MIPA)',
    'Fase F · Pilihan Soshum (IPS)',
    'Fase F · Pilihan Bahasa & Humaniora',
    'Fase F · Pilihan Keagamaan',
    'Fase F · Mapel Pilihan Umum',
  ];

  function getKurikulumPhaseLabel(gradeLevel) {
    return gradeLevel === 'X' ? 'Fase E' : 'Fase F';
  }

  function getDefaultProgramForGrade(gradeLevel) {
    return gradeLevel === 'X'
      ? 'Fase E · Umum (Kurikulum Merdeka)'
      : 'Fase F · Mapel Pilihan Umum';
  }

  const STAGE_LABELS = {
    GURU_MAPEL: 'Tahap 1 · Guru Mapel',
    WALI_KELAS: 'Tahap 2 · Wali Kelas',
    GURU_BK: 'Tahap 3 · Guru BK',
    KEPALA_MADRASAH: 'Tahap 4 · Kepala Madrasah',
    SELESAI: 'Selesai',
  };

  const DECISION_LABELS = {
    BELUM_ADA: 'Belum Diputuskan',
    PEMBINAAN_LANJUT: 'Pembinaan Lanjut',
    SKORSING: 'Skorsing',
    PENGEMBALIAN_SEMENTARA: 'Pengembalian Sementara ke Orang Tua',
    MUTASI: 'Mutasi / Pindah',
    DIKELUARKAN: 'Dikeluarkan',
  };

  const state = {
    user: null,
    settings: {},
    settingsTab: 'all',
    dbMode: 'preview',
    currentView: 'dashboard',
    classes: [],
    students: [],
    subjects: [],
    assignments: [],
    bkCatalog: [],
    journalCategories: [],
    users: [],
    att: {
      tab: 'daily',
      scope: 'WALI_KELAS',
      semester: 'GANJIL',
      classId: '',
      assignmentId: '',
      sessionId: '',
      sessions: [],
      nextMeetingNumber: 1,
      date: getTodayDate(),
      rows: [],
      recapPeriod: 'BULANAN',
      recapDate: getTodayDate(),
      recapScope: 'ALL',
      recapClassId: '',
      recapAssignmentId: '',
      recapMonth: getTodayDate().slice(0, 7),
      recapSemester: 'GANJIL',
      recapYear: '2026/2027',
      recapRows: [],
    },
    grades: {
      tab: 'input',
      inputSubTab: 'TUGAS',
      subjectId: '',
      classId: '',
      semester: 'GANJIL',
      academicYear: '2026/2027',
      entries: [],
      summary: null,
      taskDescriptions: [],
      scheduleAccess: null,
      weights: null,
      classRecap: { subjects: [], rows: [] },
      showTaskNotes: false,
      bulkNoteIdx: '1',
      bulkNoteText: '',
    },
    coaching: {
      tab: 'cases',
      semester: 'GANJIL',
      stageFilter: '',
      severityFilter: '',
      aspectFilter: '',
      levelFilter: '',
      searchText: '',
      cases: [],
      positives: [],
      achievements: [],
      recapClassId: '',
      recapStudentId: '',
      recapSemester: '',
      recapSearch: '',
      recapData: null,
    },
    master: {
      tab: 'students',
      studentStatus: 'AKTIF',
      studentClassId: 'ALL',
      studentSearch: '',
      classGradeFilter: 'ALL',
      promClassFilter: 'ALL',
      promSearch: '',
      userSearch: '',
      subjectSearch: '',
      assignSearch: '',
      selectedPromotions: new Set(),
      editingJournalCatId: null,
    },
    journal: {
      tab: 'daily',
      semester: 'GANJIL',
      adminUserId: 'ALL',
      date: '',
      month: '',
      isWorkday: true,
      dayName: '',
      reason: '',
      slots: [],
      summaryNote: '',
      currentJournalId: null,
      monthJournals: [],
      recapData: null,
      bulkStart: '1',
      bulkEnd: '2',
      bulkCategory: 'MENGAJAR',
      bulkDetail: '',
      bulkTarget: '',
    },
    adminMenuExpanded: true,
    recapMenuExpanded: true,
    userMenuExpanded: {
      attendance: false,
      grades: false,
      coaching: false,
      journal: false,
    },
    layoutMode: 'classic',
    brightnessMode: 'auto',
    dynamicColor: 'auto',
  };

  const LAYOUT_STORAGE_KEY = 'sigap_layout_mode';
  const LAYOUT_MODES = {
    classic: { label: 'Layout Klasik', icon: 'bi-layout-sidebar' },
    topnav: { label: 'Navigasi Atas', icon: 'bi-window-dock' },
    rail: { label: 'Rail Fokus', icon: 'bi-layout-sidebar-inset' },
    portal: { label: 'Portal Eksklusif', icon: 'bi-columns-gap' },
  };

  const THEME_BRIGHTNESS_KEY = 'sigap_theme_brightness';
  const THEME_COLOR_KEY = 'sigap_theme_color';
  const BRIGHTNESS_MODES = {
    auto: { label: 'Auto / System Default', icon: 'bi-circle-half' },
    light: { label: 'Light Mode', icon: 'bi-sun' },
    dark: { label: 'Dark Mode', icon: 'bi-moon-stars' },
  };
  const DYNAMIC_COLORS = {
    auto: 'Otomatis',
    zamrud: 'Zamrud Madrasah',
    teal: 'Teal Samudra',
    safir: 'Safir Cerah',
    indigo: 'Indigo Senja',
    'malam-safir': 'Malam Safir',
  };

  function getSavedLayoutMode() {
    try {
      const raw = window.localStorage ? window.localStorage.getItem(LAYOUT_STORAGE_KEY) : null;
      return raw && LAYOUT_MODES[raw] ? raw : 'classic';
    } catch (e) {
      return 'classic';
    }
  }

  function applyLayoutMode(mode) {
    const validMode = LAYOUT_MODES[mode] ? mode : 'classic';
    state.layoutMode = validMode;
    try {
      if (window.localStorage) window.localStorage.setItem(LAYOUT_STORAGE_KEY, validMode);
    } catch (e) {
      // Abaikan jika penyimpanan lokal dibatasi
    }
    const shell = document.getElementById('app-shell');
    if (shell) {
      shell.setAttribute('data-layout', validMode);
    }
    const meta = LAYOUT_MODES[validMode];
    const labelEl = document.getElementById('current-layout-label');
    if (labelEl) labelEl.textContent = meta.label;
    const iconEl = document.getElementById('layout-menu-icon');
    if (iconEl) iconEl.className = 'bi ' + meta.icon;
    document.querySelectorAll('.layout-option-btn').forEach(function (btn) {
      btn.classList.toggle('is-selected', btn.getAttribute('data-layout-option') === validMode);
    });
    const desktopAdminGroup = document.getElementById('desktop-admin-group');
    if (desktopAdminGroup) desktopAdminGroup.classList.remove('rail-open');
    const desktopRecapGroup = document.getElementById('desktop-recap-group');
    if (desktopRecapGroup) desktopRecapGroup.classList.remove('rail-open');
  }

  function getSavedBrightnessMode() {
    try {
      const raw = window.localStorage ? window.localStorage.getItem(THEME_BRIGHTNESS_KEY) : null;
      return raw && BRIGHTNESS_MODES[raw] ? raw : 'auto';
    } catch (e) {
      return 'auto';
    }
  }

  function getSavedDynamicColor() {
    try {
      const raw = window.localStorage ? window.localStorage.getItem(THEME_COLOR_KEY) : null;
      return raw && DYNAMIC_COLORS[raw] ? raw : 'auto';
    } catch (e) {
      return 'auto';
    }
  }

  function resolveEffectiveBrightness(pref) {
    if (pref === 'light' || pref === 'dark') return pref;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (e) {
      // Abaikan jika matchMedia tidak tersedia
    }
    return 'light';
  }

  function resolveEffectiveAccent(colorPref, effectiveBrightness) {
    if (colorPref && colorPref !== 'auto' && DYNAMIC_COLORS[colorPref]) {
      return colorPref;
    }
    return effectiveBrightness === 'dark' ? 'malam-safir' : 'zamrud';
  }

  function applyAppearanceTheme(brightnessPref, colorPref, persist) {
    const validBrightness = BRIGHTNESS_MODES[brightnessPref] ? brightnessPref : 'auto';
    const validColor = DYNAMIC_COLORS[colorPref] ? colorPref : 'auto';
    state.brightnessMode = validBrightness;
    state.dynamicColor = validColor;

    if (persist !== false) {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(THEME_BRIGHTNESS_KEY, validBrightness);
          window.localStorage.setItem(THEME_COLOR_KEY, validColor);
        }
      } catch (e) {
        // Abaikan jika penyimpanan lokal dibatasi
      }
    }

    const effectiveBrightness = resolveEffectiveBrightness(validBrightness);
    const effectiveAccent = resolveEffectiveAccent(validColor, effectiveBrightness);

    const rootEl = document.documentElement;
    if (rootEl) {
      rootEl.setAttribute('data-bs-theme', effectiveBrightness);
      rootEl.setAttribute('data-brightness-pref', validBrightness);
      rootEl.setAttribute('data-accent', effectiveAccent);
    }

    const iconEl = document.getElementById('theme-menu-icon');
    if (iconEl) iconEl.className = 'bi ' + BRIGHTNESS_MODES[validBrightness].icon;

    const btnEl = document.getElementById('btn-theme-menu');
    if (btnEl) {
      btnEl.setAttribute(
        'title',
        'Mode: ' + BRIGHTNESS_MODES[validBrightness].label + ' · ' + DYNAMIC_COLORS[validColor]
      );
    }

    document.querySelectorAll('.mode-option-btn').forEach(function (btn) {
      btn.classList.toggle('is-selected', btn.getAttribute('data-brightness-option') === validBrightness);
    });
    document.querySelectorAll('.color-option-btn').forEach(function (btn) {
      btn.classList.toggle('is-selected', btn.getAttribute('data-color-option') === validColor);
    });
  }

  applyAppearanceTheme(getSavedBrightnessMode(), getSavedDynamicColor(), false);

  const GRADE_RANK = { X: 1, XI: 2, XII: 3 };

  const MASTER_TAB_LABELS = {
    students: 'Siswa',
    promotions: 'Kenaikan & Alumni',
    users: 'User & Multi-Role',
    classes: 'Kelas',
    schedules: 'Mapel & Jadwal',
    bk: 'Katalog BK',
    'journal-categories': 'Jenis Kegiatan Jurnal',
  };

  const DAY_NAMES_ID = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];

  function getTodayDate() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
    } catch (e) {
      const d = new Date();
      return (
        d.getFullYear() +
        '-' +
        String(d.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(d.getDate()).padStart(2, '0')
      );
    }
  }

  function getClientDayIndex(dateStr) {
    const s = String(dateStr || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const p = s.split('-').map(Number);
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return dt.getUTCDay();
  }

  function getClientDayName(dateStr) {
    const idx = getClientDayIndex(dateStr);
    return idx === null ? '' : DAY_NAMES_ID[idx] || '';
  }

  function offsetDateString(dateStr, days) {
    const p = String(dateStr || '').trim().slice(0, 10).split('-').map(Number);
    if (p.length !== 3 || p.some(Number.isNaN)) return getTodayDate();
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + Number(days || 0)));
    return dt.toISOString().slice(0, 10);
  }

  function getDefaultWorkdayDate() {
    const today = getTodayDate();
    const idx = getClientDayIndex(today);
    if (idx === 6) return offsetDateString(today, -1);
    if (idx === 0) return offsetDateString(today, -2);
    return today;
  }

  const DEFAULT_JOURNAL_CATEGORIES = [
    { code: 'MENGAJAR', label: 'Mengajar di Kelas', is_teaching: 1 },
    { code: 'DINAS_LUAR', label: 'Dinas Luar', is_teaching: 0 },
    { code: 'ADMINISTRASI', label: 'Administrasi Persiapan Mengajar', is_teaching: 0 },
    { code: 'PENDAMPINGAN', label: 'Pendampingan & Pembinaan Siswa', is_teaching: 0 },
    { code: 'EKSTRAKURIKULER', label: 'Pembina Ekstrakurikuler', is_teaching: 0 },
    { code: 'RAPAT_KERJA', label: 'Rapat Kerja', is_teaching: 0 },
    { code: 'KEPANITIAAN', label: 'Kegiatan Kepanitiaan', is_teaching: 0 },
    { code: 'KOORDINASI', label: 'Koordinasi', is_teaching: 0 },
    { code: 'PENGEMBANGAN_DIRI', label: 'Pengembangan Diri', is_teaching: 0 },
    { code: 'LAINNYA', label: 'Aktivitas Kedinasan Lainnya', is_teaching: 0 },
  ];

  function getActiveJournalCategories() {
    return Array.isArray(state.journalCategories) && state.journalCategories.length
      ? state.journalCategories
      : DEFAULT_JOURNAL_CATEGORIES;
  }

  function getJournalCategoryOptions() {
    return [{ value: '', label: '-- Kosong / Tidak Ada --', is_teaching: false }].concat(
      getActiveJournalCategories().map(function (c) {
        return {
          value: c.code,
          label: c.label,
          is_teaching: Boolean(c.is_teaching) || c.code === 'MENGAJAR',
        };
      })
    );
  }

  function getJournalCategoryMap() {
    return getActiveJournalCategories().reduce(function (acc, item) {
      if (item && item.code) acc[item.code] = item.label;
      return acc;
    }, {});
  }

  function getJournalCategoryTeachingMap() {
    return getActiveJournalCategories().reduce(function (acc, item) {
      if (item && item.code) {
        acc[item.code] = Boolean(item.is_teaching) || item.code === 'MENGAJAR';
      }
      return acc;
    }, {});
  }

  function getJournalSlotMeta(slotNum) {
    const n = Number(slotNum);
    if (n >= 1 && n <= 10) {
      return {
        slot_number: n,
        shortLabel: 'Jam ke-' + n,
        fullLabel: 'Jam ke-' + n + ' (1 JP)',
        group: 'JP',
        groupBadge: '1 JP',
      };
    }
    const extraNo = n - 10;
    return {
      slot_number: n,
      shortLabel: 'Tambahan ' + extraNo,
      fullLabel: 'Jam Tambahan ' + extraNo + ' (Di Luar Jam Pelajaran)',
      group: 'TAMBAHAN',
      groupBadge: 'Luar JP',
    };
  }

  function doesClientDateMatchSchedule(dateStr, scheduleDay) {
    const idx = getClientDayIndex(dateStr);
    if (idx === null) return { valid: false, dayName: '', reason: 'Format tanggal tidak valid.' };
    const dayName = DAY_NAMES_ID[idx];
    const target = String(scheduleDay || 'FLEKSIBEL').trim().toUpperCase();
    if (idx === 0) {
      return { valid: false, dayName, reason: 'Hari Minggu bukan hari belajar efektif madrasah.' };
    }
    if (target === 'FLEKSIBEL') {
      return { valid: true, dayName, reason: '' };
    }
    if (dayName !== target) {
      return {
        valid: false,
        dayName,
        reason:
          'Jadwal mengajar terdaftar hari ' +
          target +
          ', sedangkan tanggal ' +
          String(dateStr).slice(0, 10) +
          ' adalah hari ' +
          dayName +
          '.',
      };
    }
    return { valid: true, dayName, reason: '' };
  }

  function esc(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasRole(roleCode) {
    return state.user && Array.isArray(state.user.roles) && state.user.roles.includes(roleCode);
  }

  function hasAnyRole(roleList) {
    return roleList.some(hasRole);
  }

  function filterEligibleWaliKelasUsers(list) {
    return (Array.isArray(list) ? list : []).filter(function (u) {
      const roles = Array.isArray(u.roles) ? u.roles : [];
      return Boolean(u.is_active) && roles.includes('WALI_KELAS') && !roles.includes('ADMIN');
    });
  }

  function canHandleCoachingCase(c) {
    if (!c || c.current_stage === 'SELESAI' || !state.user) return false;
    const uid = Number(state.user.id);
    if (c.current_stage === 'GURU_MAPEL') {
      if (!hasRole('GURU_MAPEL') || Number(c.mapel_count || 0) >= 3) return false;
      const ownerId = c.stage1_owner_id ? Number(c.stage1_owner_id) : null;
      if (ownerId !== null && ownerId !== uid) return false;
      if (ownerId === null && hasRole('WALI_KELAS') && !hasRole('GURU_MAPEL')) return false;
      return true;
    }
    if (c.current_stage === 'WALI_KELAS') {
      const stage2Unlocked = Boolean(c.delegated_from_mapel || c.direct_to_walikelas);
      if (!hasRole('WALI_KELAS') || !stage2Unlocked || Number(c.walikelas_count || 0) >= 3) {
        return false;
      }
      if (c.homeroom_teacher_id && Number(c.homeroom_teacher_id) !== uid) return false;
      return true;
    }
    if (c.current_stage === 'GURU_BK') {
      if (!hasRole('GURU_BK') || !Boolean(c.delegated_from_walikelas) || Number(c.bk_count || 0) >= 3) {
        return false;
      }
      const bkIds = Array.isArray(state.user.assigned_class_ids)
        ? state.user.assigned_class_ids.map((id) => Number(id))
        : [];
      return bkIds.includes(Number(c.class_id));
    }
    if (c.current_stage === 'KEPALA_MADRASAH') {
      return hasRole('KEPALA_MADRASAH') && Boolean(c.delegated_from_bk);
    }
    return false;
  }

  function canDeleteCoachingCase(c) {
    if (!c || !state.user) return false;
    if (hasRole('ADMIN')) return true;
    const uid = Number(state.user.id);
    const stage = c.current_stage;
    const ownerId = c.stage1_owner_id ? Number(c.stage1_owner_id) : null;
    const reporterId = c.reported_by ? Number(c.reported_by) : null;
    const homeroomId = c.homeroom_teacher_id ? Number(c.homeroom_teacher_id) : null;

    if (stage === 'GURU_MAPEL') {
      if (ownerId !== null) return ownerId === uid;
      return (reporterId !== null && reporterId === uid) || hasRole('GURU_BK') || hasRole('KEPALA_MADRASAH');
    }
    if (stage === 'WALI_KELAS') {
      return (hasRole('WALI_KELAS') && (!homeroomId || homeroomId === uid)) || hasRole('GURU_BK') || hasRole('KEPALA_MADRASAH');
    }
    if (stage === 'GURU_BK') {
      return hasRole('GURU_BK') || hasRole('KEPALA_MADRASAH');
    }
    if (stage === 'KEPALA_MADRASAH') {
      return hasRole('KEPALA_MADRASAH');
    }
    if (stage === 'SELESAI') {
      return (
        hasRole('KEPALA_MADRASAH') ||
        hasRole('GURU_BK') ||
        (hasRole('WALI_KELAS') && (!homeroomId || homeroomId === uid)) ||
        (ownerId !== null && ownerId === uid) ||
        (reporterId !== null && reporterId === uid)
      );
    }
    return false;
  }

  function getCoachingLockMessage(c) {
    if (!c) return '';
    if (c.current_stage === 'SELESAI') return 'Pembinaan Tuntas';
    const uid = state.user ? Number(state.user.id) : null;
    if (c.current_stage === 'GURU_MAPEL') {
      const ownerId = c.stage1_owner_id ? Number(c.stage1_owner_id) : null;
      const ownerLabel = c.stage1_owner_name || 'Guru Mapel';
      if (Number(c.mapel_count || 0) >= 3 && hasRole('GURU_MAPEL') && (ownerId === null || ownerId === uid)) {
        return 'Batas penanganan Guru Mapel (3/3) tercapai';
      }
      if (ownerId !== null && uid !== null && ownerId !== uid) {
        if (hasRole('GURU_MAPEL')) {
          return 'Sedang ditangani Guru Mapel (' + ownerLabel + ') — hanya pembinaan Anda sendiri yang dapat ditangani';
        }
        return hasRole('WALI_KELAS')
          ? 'Sedang dibina oleh Guru Mapel (' + ownerLabel + ') · Wali Kelas menunggu pelimpahan resmi'
          : 'Sedang ditangani oleh Guru Mapel (' + ownerLabel + ')';
      }
      if (ownerId === null && hasRole('WALI_KELAS') && !hasRole('GURU_MAPEL')) {
        return 'Belum dilimpahkan Guru Mapel — Wali Kelas belum dapat menangani';
      }
      return hasRole('GURU_MAPEL')
        ? 'Batas penanganan Guru Mapel (3/3) tercapai'
        : 'Belum dilimpahkan Guru Mapel — Wali Kelas/BK/Kepmad belum dapat menangani';
    }
    if (c.current_stage === 'WALI_KELAS') {
      if (!c.delegated_from_mapel && !c.direct_to_walikelas) {
        return 'Wali Kelas belum dapat menangani sebelum pelimpahan dari Guru Mapel';
      }
      if (c.homeroom_teacher_id && uid !== null && Number(c.homeroom_teacher_id) !== uid) {
        return (
          'Ditangani Wali Kelas ' +
          (c.class_name || '') +
          (c.homeroom_teacher_name ? ' (' + c.homeroom_teacher_name + ')' : '')
        );
      }
      return 'Menunggu Tahap 2 · Wali Kelas';
    }
    if (c.current_stage === 'GURU_BK') {
      return c.delegated_from_walikelas
        ? 'Menunggu Tahap 3 · Guru BK'
        : 'Guru BK baru dapat menangani setelah pelimpahan dari Wali Kelas';
    }
    if (c.current_stage === 'KEPALA_MADRASAH') {
      return c.delegated_from_bk
        ? 'Menunggu Tahap 4 · Kepala Madrasah'
        : 'Kepala Madrasah baru dapat menangani setelah pelimpahan dari Guru BK';
    }
    return 'Menunggu ' + (STAGE_LABELS[c.current_stage] || c.current_stage);
  }

  const ACADEMIC_YEAR_OPTIONS = ['2026/2027', '2027/2028', '2028/2029', '2029/2030'];

  function buildAcademicYearOptionsHtml(selectedYear) {
    const activeYr = (state.settings && state.settings.active_academic_year) || '2026/2027';
    const chosen = String(selectedYear || activeYr).trim() || activeYr;
    const list = ACADEMIC_YEAR_OPTIONS.slice();
    if (activeYr && !list.includes(activeYr)) list.unshift(activeYr);
    if (chosen && !list.includes(chosen)) list.unshift(chosen);
    return list
      .map(function (yr) {
        return '<option value="' + esc(yr) + '"' + (yr === chosen ? ' selected' : '') + '>' + esc(yr) + '</option>';
      })
      .join('');
  }

  function getCoachingScopeInfo() {
    if (!state.user) return { all: false, classIds: new Set(), classNames: [], label: '' };
    const roles = Array.isArray(state.user.roles) ? state.user.roles : [];
    if (roles.includes('ADMIN') || roles.includes('KEPALA_MADRASAH')) {
      return {
        all: true,
        classIds: null,
        classNames: state.classes.map((c) => c.name),
        label: 'Seluruh kelas & jenjang madrasah',
      };
    }
    const uid = Number(state.user.id);
    const allowed = new Set();
    const assignedIds = Array.isArray(state.user.assigned_class_ids)
      ? state.user.assigned_class_ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    const myTeach = state.assignments.filter((a) => Number(a.teacher_id) === uid);
    const myHomeroom = state.classes.filter((c) => Number(c.homeroom_teacher_id) === uid);

    if (roles.includes('GURU_MAPEL')) {
      if (myTeach.length > 0) {
        myTeach.forEach((a) => allowed.add(Number(a.class_id)));
      } else if (!roles.includes('GURU_BK')) {
        assignedIds.forEach((cid) => allowed.add(cid));
      }
    }
    if (roles.includes('WALI_KELAS')) {
      myHomeroom.forEach((c) => allowed.add(Number(c.id)));
      myTeach.forEach((a) => allowed.add(Number(a.class_id)));
    }
    if (roles.includes('GURU_BK')) {
      assignedIds.forEach((cid) => allowed.add(cid));
    }

    const classNames = state.classes
      .filter((c) => allowed.has(Number(c.id)))
      .map((c) => c.name);
    return {
      all: false,
      classIds: allowed,
      classNames,
      label: classNames.length
        ? classNames.length + ' kelas (' + classNames.join(', ') + ')'
        : 'Belum ada kelas/jenjang yang ditugaskan kepada Anda',
    };
  }

  function isCaseHandledByCurrentUser(c) {
    if (!state.user || !c) return false;
    const uid = Number(state.user.id);
    if (!Number.isInteger(uid) || uid <= 0) return false;
    const inMinutes =
      Array.isArray(c.minutes) &&
      c.minutes.some(function (m) {
        return Number(m.handler_id) === uid;
      });
    return (
      Number(c.stage1_owner_id) === uid ||
      Number(c.reported_by) === uid ||
      inMinutes
    );
  }

  function isPureGuruMapelClient() {
    return (
      hasRole('GURU_MAPEL') &&
      !hasRole('ADMIN') &&
      !hasRole('KEPALA_MADRASAH') &&
      !hasRole('WALI_KELAS') &&
      !hasRole('GURU_BK')
    );
  }

  /**
   * Cakupan cetak Rekapitulasi Riwayat Pembinaan Berjenjang Per Siswa:
   * - ADMIN & KEPALA_MADRASAH: semua kelas.
   * - WALI_KELAS: khusus kelas perwaliannya (homeroom_teacher_id === user.id).
   * - GURU_BK: khusus kelas/jenjang tempat ia bertugas BK (assigned_class_ids).
   * - GURU_MAPEL: khusus siswa yang pernah ia tangani (baik penanganan selesai maupun dilimpahkan ke atas).
   */
  function getStudentCoachingRecapScope() {
    if (!state.user) {
      return {
        allowed: false,
        all: false,
        isMapel: false,
        isMapelOnly: false,
        classIds: new Set(),
        homeroomClassIds: new Set(),
        bkClassIds: new Set(),
        classes: [],
        label: '',
        roleNote: '',
      };
    }
    const roles = Array.isArray(state.user.roles) ? state.user.roles : [];
    if (roles.includes('ADMIN') || roles.includes('KEPALA_MADRASAH')) {
      return {
        allowed: true,
        all: true,
        isMapel: false,
        isMapelOnly: false,
        classIds: null,
        homeroomClassIds: new Set(),
        bkClassIds: new Set(),
        classes: state.classes.slice(),
        label: 'Seluruh kelas & jenjang madrasah',
        roleNote: roles.includes('ADMIN') ? 'Administrator' : 'Kepala Madrasah',
      };
    }

    const isWali = roles.includes('WALI_KELAS');
    const isBk = roles.includes('GURU_BK');
    const isMapel = roles.includes('GURU_MAPEL');
    if (!isWali && !isBk && !isMapel) {
      return {
        allowed: false,
        all: false,
        isMapel: false,
        isMapelOnly: false,
        classIds: new Set(),
        homeroomClassIds: new Set(),
        bkClassIds: new Set(),
        classes: [],
        label: '',
        roleNote: '',
      };
    }

    const uid = Number(state.user.id);
    const allowedIds = new Set();
    const homeroomClassIds = new Set();
    const bkClassIds = new Set();

    if (isWali) {
      state.classes.forEach(function (c) {
        if (Number(c.homeroom_teacher_id) === uid) {
          const cid = Number(c.id);
          homeroomClassIds.add(cid);
          allowedIds.add(cid);
        }
      });
    }

    if (isBk) {
      const assignedIds = Array.isArray(state.user.assigned_class_ids)
        ? state.user.assigned_class_ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0)
        : [];
      assignedIds.forEach(function (cid) {
        bkClassIds.add(cid);
        allowedIds.add(cid);
      });
    }

    const isMapelOnly = isMapel && !isWali && !isBk;
    const allowedClasses = state.classes.filter((c) => allowedIds.has(Number(c.id)));
    const classNames = allowedClasses.map((c) => c.name);
    const gradeLevels = Array.from(
      new Set(allowedClasses.map((c) => c.grade_level).filter(Boolean))
    );
    const roleNote = isMapelOnly
      ? 'Khusus Siswa yang Anda Tangani'
      : isWali && isBk
      ? 'Kelas Perwalian, Tugas BK' + (isMapel ? ' & Siswa Ditangani' : '')
      : isWali
      ? isMapel
        ? 'Kelas Perwalian & Siswa yang Anda Tangani'
        : 'Khusus Kelas Perwalian Anda'
      : isMapel
      ? 'Kelas Tugas BK & Siswa yang Anda Tangani'
      : 'Khusus Kelas / Jenjang Tugas BK Anda';

    const label = isMapelOnly
      ? 'Hanya siswa yang Anda tangani (penanganan selesai maupun dilimpahkan ke atas)'
      : classNames.length
      ? classNames.length +
        ' kelas (' +
        classNames.join(', ') +
        ')' +
        (isBk && gradeLevels.length ? ' · Jenjang ' + gradeLevels.join(', ') : '') +
        (isMapel ? ' + siswa yang Anda tangani sebagai Guru Mapel' : '')
      : isMapel
      ? 'Siswa yang Anda tangani sebagai Guru Mapel'
      : isWali && !isBk
      ? 'Belum ada kelas perwalian yang ditetapkan pada akun Anda'
      : 'Belum ada kelas/jenjang tugas BK yang ditetapkan pada akun Anda';

    return {
      allowed: true,
      all: false,
      isMapel,
      isMapelOnly,
      classIds: allowedIds,
      homeroomClassIds,
      bkClassIds,
      classes: allowedClasses,
      label,
      roleNote,
    };
  }

  function canPrintStudentCoachingHistoryForClass(classId) {
    const scope = getStudentCoachingRecapScope();
    if (!scope.allowed) return false;
    if (scope.all) return true;
    return scope.classIds && scope.classIds.has(Number(classId));
  }

  function canPrintStudentCoachingHistoryForCase(c) {
    if (!c) return false;
    if (canPrintStudentCoachingHistoryForClass(c.class_id)) return true;
    return hasRole('GURU_MAPEL') && isCaseHandledByCurrentUser(c);
  }

  function getUserClassScopeInfo() {
    if (!state.user) {
      return {
        all: false,
        classIds: new Set(),
        homeroomClassIds: new Set(),
        taughtClassIds: new Set(),
        bkClassIds: new Set(),
        gradeRecapClassIds: new Set(),
        assignedSubjectIds: new Set(),
        myAssignments: [],
        classNames: [],
        label: '',
      };
    }
    const roles = Array.isArray(state.user.roles) ? state.user.roles : [];
    const uid = Number(state.user.id);
    const myAssignments = state.assignments.filter((a) => Number(a.teacher_id) === uid);
    const assignedSubjectIds = new Set(
      Array.isArray(state.user.assigned_subject_ids)
        ? state.user.assigned_subject_ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0)
        : []
    );

    if (roles.includes('ADMIN') || roles.includes('KEPALA_MADRASAH')) {
      return {
        all: true,
        classIds: null,
        homeroomClassIds: new Set(),
        taughtClassIds: new Set(),
        bkClassIds: new Set(),
        gradeRecapClassIds: null,
        assignedSubjectIds,
        myAssignments,
        classNames: state.classes.map((c) => c.name),
        label: 'Seluruh kelas & jenjang madrasah',
      };
    }

    const assignedIds = Array.isArray(state.user.assigned_class_ids)
      ? state.user.assigned_class_ids.map((id) => Number(id)).filter((n) => Number.isInteger(n) && n > 0)
      : [];
    const myHomeroom = state.classes.filter((c) => Number(c.homeroom_teacher_id) === uid);

    const classIds = new Set();
    const homeroomClassIds = new Set();
    const taughtClassIds = new Set();
    const bkClassIds = new Set();
    const gradeRecapClassIds = new Set();

    if (roles.includes('GURU_MAPEL')) {
      if (myAssignments.length > 0) {
        myAssignments.forEach((a) => {
          const cid = Number(a.class_id);
          if (Number.isInteger(cid) && cid > 0) {
            taughtClassIds.add(cid);
            gradeRecapClassIds.add(cid);
            classIds.add(cid);
          }
        });
      } else if (!roles.includes('GURU_BK')) {
        assignedIds.forEach((cid) => {
          taughtClassIds.add(cid);
          gradeRecapClassIds.add(cid);
          classIds.add(cid);
        });
      }
    }

    if (roles.includes('WALI_KELAS')) {
      myHomeroom.forEach((c) => {
        const cid = Number(c.id);
        if (Number.isInteger(cid) && cid > 0) {
          homeroomClassIds.add(cid);
          gradeRecapClassIds.add(cid);
          classIds.add(cid);
        }
      });
      myAssignments.forEach((a) => {
        const cid = Number(a.class_id);
        if (Number.isInteger(cid) && cid > 0) {
          taughtClassIds.add(cid);
          gradeRecapClassIds.add(cid);
          classIds.add(cid);
        }
      });
    }

    if (roles.includes('GURU_BK')) {
      assignedIds.forEach((cid) => {
        bkClassIds.add(cid);
        classIds.add(cid);
      });
      myAssignments.forEach((a) => {
        const cid = Number(a.class_id);
        if (Number.isInteger(cid) && cid > 0) {
          taughtClassIds.add(cid);
          classIds.add(cid);
        }
      });
    }

    const classNames = state.classes
      .filter((c) => classIds.has(Number(c.id)))
      .map((c) => c.name);

    return {
      all: false,
      classIds,
      homeroomClassIds,
      taughtClassIds,
      bkClassIds,
      gradeRecapClassIds,
      assignedSubjectIds,
      myAssignments,
      classNames,
      label: classNames.length
        ? classNames.length + ' kelas (' + classNames.join(', ') + ')'
        : 'Belum ada kelas yang ditugaskan kepada Anda',
    };
  }

  function formatRoles(roles) {
    if (!Array.isArray(roles) || roles.length === 0) return '-';
    return roles
      .map(function (r) {
        return ROLE_LABELS[r] || r;
      })
      .join(' · ');
  }

  function showToast(message, variant) {
    const container = document.getElementById('toast-container');
    const bgClass =
      variant === 'danger' ? 'text-bg-danger' : variant === 'warning' ? 'text-bg-warning' : 'text-bg-success';
    const wrapper = document.createElement('div');
    wrapper.className = 'toast align-items-center border-0 ' + bgClass;
    wrapper.setAttribute('role', 'alert');
    wrapper.innerHTML =
      '<div class="d-flex"><div class="toast-body small fw-medium">' +
      esc(message) +
      '</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>';
    container.appendChild(wrapper);
    const toast = new bootstrap.Toast(wrapper, { delay: 3600 });
    wrapper.addEventListener('hidden.bs.toast', function () {
      wrapper.remove();
    });
    toast.show();
  }

  function showConfirm(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const okBtn = document.getElementById('confirm-ok');
    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modalConfirm'));
    const cloned = okBtn.cloneNode(true);
    okBtn.parentNode.replaceChild(cloned, okBtn);
    cloned.addEventListener('click', async function () {
      modal.hide();
      await onConfirm();
    });
    modal.show();
  }

  async function downloadWithAuth(path, filename) {
    try {
      const resp = await api.request(path, { rawResponse: true });
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  function setAuthAlert(message, type) {
    const box = document.getElementById('auth-alert');
    if (!message) {
      box.className = 'alert d-none py-2 px-3 small';
      box.textContent = '';
      return;
    }
    box.className = 'alert py-2 px-3 small alert-' + (type || 'danger');
    box.textContent = message;
  }

  function getMadrasahLogoSrc() {
    const s = state.settings || {};
    return s.has_logo_madrasah && s.logo_madrasah_url
      ? s.logo_madrasah_url
      : '/assets/images/mansageka_emblem_1796887533532.jpg';
  }

  function getFaviconSrc() {
    const s = state.settings || {};
    return s.has_favicon && s.favicon_url ? s.favicon_url : getMadrasahLogoSrc();
  }

  function applyBrandLogos() {
    const s = state.settings || {};
    const madrasahSrc = getMadrasahLogoSrc();
    const authMadrasah = document.getElementById('auth-logo-madrasah');
    if (authMadrasah) authMadrasah.src = madrasahSrc;
    const sidebarMadrasah = document.getElementById('sidebar-logo-madrasah');
    if (sidebarMadrasah) sidebarMadrasah.src = madrasahSrc;
    const topbarMadrasah = document.getElementById('topbar-logo-madrasah');
    if (topbarMadrasah) topbarMadrasah.src = madrasahSrc;

    const faviconSrc = getFaviconSrc();
    const favLink = document.getElementById('app-favicon');
    if (favLink) favLink.setAttribute('href', faviconSrc);
    const shortLink = document.getElementById('app-shortcut-icon');
    if (shortLink) shortLink.setAttribute('href', faviconSrc);

    const authKemenagWrap = document.getElementById('auth-kemenag-wrap');
    const authKemenag = document.getElementById('auth-logo-kemenag');
    if (authKemenagWrap && authKemenag) {
      if (s.has_logo_kemenag && s.logo_kemenag_url) {
        authKemenag.src = s.logo_kemenag_url;
        authKemenagWrap.classList.remove('d-none');
      } else {
        authKemenagWrap.classList.add('d-none');
      }
    }

    const schoolLabel = document.getElementById('sidebar-school-name');
    if (schoolLabel && s.school_name) {
      schoolLabel.textContent = s.school_name;
    }
    const topbarSchoolLabel = document.getElementById('topbar-school-name');
    if (topbarSchoolLabel && s.school_name) {
      topbarSchoolLabel.textContent = s.school_name;
    }
  }

  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ''));
      };
      reader.onerror = function () {
        reject(new Error('Gagal membaca file yang dipilih.'));
      };
      reader.readAsDataURL(file);
    });
  }

  // ===========================================================================
  // INIT & AUTH
  // ===========================================================================
  async function initApp() {
    bindGlobalHandlers();
    try {
      const status = await api.request('/auth/status');
      state.dbMode = status.dbMode || 'preview';
      state.settings = status.settings || {};
      applyBrandLogos();
      const dbModeEl = document.getElementById('auth-db-mode');
      if (dbModeEl) {
        dbModeEl.textContent =
          state.dbMode === 'mysql' ? 'MySQL Terhubung' : 'Mode Preview Lokal';
      }
      showAuthScreen(status.needsSetup);
    } catch (err) {
      showAuthScreen(false);
      setAuthAlert('Gagal menghubungi server: ' + err.message, 'danger');
    }
  }

  function showAuthScreen(needsSetup) {
    document.getElementById('app-shell').classList.add('d-none');
    document.getElementById('auth-screen').classList.remove('d-none');
    const guideBtn = document.getElementById('btn-admin-guide');
    if (guideBtn) {
      guideBtn.classList.add('d-none');
      guideBtn.classList.remove('d-inline-flex');
    }
    const userGuideBtn = document.getElementById('btn-user-guide');
    if (userGuideBtn) {
      userGuideBtn.classList.add('d-none');
      userGuideBtn.classList.remove('d-inline-flex');
    }
    setAuthAlert('');
    applyBrandLogos();
    document.getElementById('form-bootstrap-admin').classList.toggle('d-none', !needsSetup);
    document.getElementById('form-login').classList.toggle('d-none', needsSetup);
  }

  async function enterWorkspace(user, settings) {
    state.user = user;
    if (settings) state.settings = settings;
    const activeSem = state.settings.active_semester || 'GANJIL';
    const activeYr = state.settings.active_academic_year || '2026/2027';
    state.att.semester = activeSem;
    state.att.recapSemester = activeSem;
    state.att.recapYear = activeYr;
    state.grades.semester = activeSem;
    state.grades.academicYear = activeYr;
    state.coaching.semester = hasRole('ADMIN') ? '' : activeSem;
    state.journal.semester = hasRole('ADMIN') ? '' : activeSem;

    applyLayoutMode(getSavedLayoutMode());

    document.getElementById('auth-screen').classList.add('d-none');
    document.getElementById('app-shell').classList.remove('d-none');

    // Panel Administrasi & Profil Administrator hanya boleh dilihat oleh Administrator
    // Administrator juga dapat mengakses pusat rekapitulasi, pratinjau cetak, dan ekspor untuk Absensi, Nilai, Pembinaan, dan Jurnal Harian
    // Guru BK dapat melihat Rekap Nilai Lintas Mapel Kelas (tanpa Input Nilai & Rekap Nilai Mapel), sedangkan Kepala Madrasah tidak mengakses menu Nilai
    const isAdmin = hasRole('ADMIN');
    const isKepmad = !isAdmin && hasRole('KEPALA_MADRASAH');
    const canAccessGrades = isAdmin || hasAnyRole(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK']);
    const canInputDailyAtt = !isAdmin && hasAnyRole(['GURU_MAPEL', 'WALI_KELAS']);
    const canAccessJournal = isAdmin || hasAnyRole(['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH']);
    const canInputGrades = !isAdmin && hasRole('GURU_MAPEL');
    const canViewSubjectGradeRecap = isAdmin || hasAnyRole(['GURU_MAPEL', 'WALI_KELAS']);
    const isPureBkGrades = !isAdmin && hasRole('GURU_BK') && !hasAnyRole(['GURU_MAPEL', 'WALI_KELAS']);
    const canPrintStudentCoachingRecap = isAdmin || hasAnyRole(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH']);

    const guideBtn = document.getElementById('btn-admin-guide');
    if (guideBtn) {
      guideBtn.classList.toggle('d-none', !isAdmin);
      guideBtn.classList.toggle('d-inline-flex', isAdmin);
    }

    const userGuideBtn = document.getElementById('btn-user-guide');
    if (userGuideBtn) {
      userGuideBtn.classList.toggle('d-none', isAdmin);
      userGuideBtn.classList.toggle('d-inline-flex', !isAdmin);
    }

    document.querySelectorAll('#desktop-admin-group, #mobile-admin-group, #top-admin-group, #desktop-recap-group, #mobile-recap-group, #top-recap-group, .nav-item-btn[data-view="settings"], .nav-item-btn[data-view="admin-profile"]').forEach(function (el) {
      el.classList.toggle('d-none', !isAdmin);
    });
    setAdminMenuExpanded(true);
    setRecapMenuExpanded(true);

    document.querySelectorAll('[data-user-group="attendance"], [data-user-group="coaching"]').forEach(function (el) {
      el.classList.toggle('d-none', isAdmin);
    });
    document.querySelectorAll('[data-user-group="grades"]').forEach(function (el) {
      el.classList.toggle('d-none', isAdmin || !canAccessGrades);
    });
    document.querySelectorAll('[data-user-group="journal"]').forEach(function (el) {
      el.classList.toggle('d-none', isAdmin || !canAccessJournal);
    });

    // Sembunyikan submenu sesuai kewenangan peran
    document.querySelectorAll('[data-user-view="attendance"][data-user-tab="daily"]').forEach(function (btn) {
      const li = btn.closest('li');
      if (li) li.classList.toggle('d-none', !canInputDailyAtt);
      btn.classList.toggle('d-none', !canInputDailyAtt);
    });
    document.querySelectorAll('[data-user-view="grades"][data-user-tab="input"]').forEach(function (btn) {
      const li = btn.closest('li');
      if (li) li.classList.toggle('d-none', !canInputGrades);
      btn.classList.toggle('d-none', !canInputGrades);
    });
    document.querySelectorAll('[data-user-view="grades"][data-user-tab="recap"]').forEach(function (btn) {
      const li = btn.closest('li');
      if (li) li.classList.toggle('d-none', !canViewSubjectGradeRecap);
      btn.classList.toggle('d-none', !canViewSubjectGradeRecap);
    });
    document.querySelectorAll('[data-user-view="coaching"][data-user-tab="student_recap"]').forEach(function (btn) {
      const li = btn.closest('li');
      if (li) li.classList.toggle('d-none', !canPrintStudentCoachingRecap);
      btn.classList.toggle('d-none', !canPrintStudentCoachingRecap);
    });

    const gradesNavLabel = isPureBkGrades ? 'Rekap Nilai' : 'Entry Nilai Mapel';
    document.querySelectorAll('[data-group-toggle="grades"]').forEach(function (btn) {
      btn.setAttribute('title', gradesNavLabel);
      const sp = btn.querySelector('.nav-label');
      if (sp) sp.textContent = gradesNavLabel;
    });
    document.querySelectorAll('#desktop-grades-subnav .nav-submenu-heading').forEach(function (hd) {
      hd.textContent = gradesNavLabel;
    });

    const journalNavLabel = isKepmad ? 'Jurnal Harian Kepala Madrasah' : 'Jurnal Harian Guru';
    document.querySelectorAll('[data-group-toggle="journal"]').forEach(function (btn) {
      btn.setAttribute('title', journalNavLabel);
      const sp = btn.querySelector('.nav-label');
      if (sp) sp.textContent = journalNavLabel;
    });
    document.querySelectorAll('#desktop-journal-subnav .nav-submenu-heading').forEach(function (hd) {
      hd.textContent = journalNavLabel;
    });

    ['attendance', 'grades', 'coaching', 'journal'].forEach(function (key) {
      setUserMenuExpanded(key, false);
    });

    syncHeaderUserMeta();

    // Reset state module per akun login
    state.att.classId = '';
    state.att.assignmentId = '';
    state.att.sessionId = '';
    state.att.recapClassId = '';
    state.att.recapAssignmentId = '';
    state.att.recapDate = getTodayDate();
    state.grades.classId = '';
    state.grades.subjectId = '';
    state.grades.scheduleAccess = null;
    state.coaching.tab = 'cases';
    state.coaching.recapClassId = '';
    state.coaching.recapStudentId = '';
    state.coaching.recapSemester = '';
    state.coaching.recapSearch = '';
    state.coaching.recapData = null;
    const defaultWorkday = getDefaultWorkdayDate();
    state.journal.tab = isAdmin ? 'recap' : 'daily';
    state.journal.adminUserId = 'ALL';
    state.journal.date = defaultWorkday;
    state.journal.month = defaultWorkday.slice(0, 7);
    state.journal.recapData = null;
    state.journal.monthJournals = [];

    if (canInputDailyAtt) {
      state.att.tab = 'daily';
      state.att.scope = hasRole('WALI_KELAS') ? 'WALI_KELAS' : 'GURU_MAPEL';
      state.att.recapPeriod = 'BULANAN';
      state.att.recapScope = hasAnyRole(['WALI_KELAS', 'GURU_BK']) ? 'ALL' : 'GURU_MAPEL';
    } else {
      state.att.tab = 'recap';
      state.att.recapPeriod = isAdmin ? 'BULANAN' : 'HARIAN';
      state.att.recapScope = 'ALL';
    }
    state.grades.tab = !isAdmin && hasRole('GURU_MAPEL') ? 'input' : 'class_recap';

    await loadReferenceData();
    applyBrandLogos();
    switchView('dashboard');
  }

  function getUserInitials(name) {
    const cleaned = String(name || '')
      .replace(/[^A-Za-z\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!cleaned.length) return 'SM';
    if (cleaned.length === 1) return cleaned[0].slice(0, 2).toUpperCase();
    return (cleaned[0][0] + cleaned[1][0]).toUpperCase();
  }

  function syncHeaderUserMeta() {
    if (!state.user) return;
    const rolesText = formatRoles(state.user.roles);
    const fullName = state.user.full_name || '-';
    document.getElementById('sidebar-user-name').textContent = fullName;
    document.getElementById('sidebar-user-role').textContent = rolesText;
    const avatarEl = document.getElementById('sidebar-user-avatar');
    if (avatarEl) avatarEl.textContent = getUserInitials(fullName);
    document.getElementById('topbar-user-name').textContent = fullName;
    document.getElementById('topbar-meta').textContent =
      rolesText + ' · TA ' + (state.settings.active_academic_year || '2026/2027');
  }

  async function loadReferenceData() {
    const reqs = [
      api.request('/classes'),
      api.request('/students?status=ALL'),
      api.request('/subjects'),
      api.request('/teaching-assignments'),
      api.request('/bk-catalog'),
      api.request('/settings'),
      api.request('/journal-categories'),
    ];
    if (hasRole('ADMIN')) {
      reqs.push(api.request('/users'));
    }
    const results = await Promise.all(reqs);
    const clsRes = results[0];
    const stuRes = results[1];
    const subjRes = results[2];
    const assignRes = results[3];
    const bkRes = results[4];
    const setRes = results[5];
    const jcatRes = results[6];
    const usersRes = results[7];

    state.classes = clsRes.classes || [];
    state.students = stuRes.students || [];
    state.subjects = subjRes.subjects || [];
    state.assignments = assignRes.assignments || [];
    state.bkCatalog = bkRes.catalog || [];
    if (setRes.settings) state.settings = setRes.settings;
    state.journalCategories = jcatRes.categories || [];
    if (usersRes && Array.isArray(usersRes.users)) {
      state.users = usersRes.users;
    }

    if (
      state.journalCategories.length &&
      !state.journalCategories.some((c) => c.code === state.journal.bulkCategory)
    ) {
      state.journal.bulkCategory = state.journalCategories[0].code;
    }

    const myHomeroomClasses = state.user
      ? state.classes.filter((c) => Number(c.homeroom_teacher_id) === Number(state.user.id))
      : [];
    const myAssignments = state.user
      ? state.assignments.filter((a) => Number(a.teacher_id) === Number(state.user.id))
      : [];

    if (!state.att.classId) {
      if (myHomeroomClasses.length > 0) state.att.classId = String(myHomeroomClasses[0].id);
      else if (state.classes.length > 0 && !hasRole('WALI_KELAS')) state.att.classId = String(state.classes[0].id);
    }
    if (!state.att.assignmentId && myAssignments.length > 0) {
      const todayWib = getTodayDate();
      const todayMatch = myAssignments.find((a) => doesClientDateMatchSchedule(todayWib, a.day_of_week).valid);
      state.att.assignmentId = String((todayMatch || myAssignments[0]).id);
    }

    const scopeInfo = getUserClassScopeInfo();
    const scopedClasses = scopeInfo.all
      ? state.classes
      : state.classes.filter((c) => scopeInfo.classIds.has(Number(c.id)));

    if (!hasRole('ADMIN') && hasRole('GURU_MAPEL') && myAssignments.length > 0) {
      const todayWib = getTodayDate();
      const preferred = myAssignments.find((a) => doesClientDateMatchSchedule(todayWib, a.day_of_week).valid) || myAssignments[0];
      if (!state.grades.subjectId) state.grades.subjectId = String(preferred.subject_id);
      if (!state.grades.classId) state.grades.classId = String(preferred.class_id);
    } else {
      if (!state.grades.classId && myHomeroomClasses.length > 0) {
        state.grades.classId = String(myHomeroomClasses[0].id);
      } else if (!state.grades.classId && scopedClasses.length > 0) {
        state.grades.classId = String(scopedClasses[0].id);
      }
      if (!state.grades.subjectId && state.subjects.length > 0) {
        state.grades.subjectId = String(state.subjects[0].id);
      }
    }
  }

  function bindGlobalHandlers() {
    document.getElementById('form-bootstrap-admin').addEventListener('submit', async function (e) {
      e.preventDefault();
      setAuthAlert('');
      try {
        const res = await api.request('/auth/bootstrap-admin', {
          method: 'POST',
          body: {
            username: document.getElementById('boot-username').value.trim(),
            full_name: document.getElementById('boot-fullname').value.trim(),
            password: document.getElementById('boot-password').value,
          },
        });
        api.setToken(res.token);
        showToast('Akun Administrator berhasil diaktifkan.', 'success');
        await enterWorkspace(res.user, res.settings);
      } catch (err) {
        setAuthAlert(err.message, 'danger');
      }
    });

    document.getElementById('form-login').addEventListener('submit', async function (e) {
      e.preventDefault();
      setAuthAlert('');
      try {
        const res = await api.request('/auth/login', {
          method: 'POST',
          body: {
            username: document.getElementById('login-username').value.trim(),
            password: document.getElementById('login-password').value,
          },
        });
        api.setToken(res.token);
        document.getElementById('login-password').value = '';
        await enterWorkspace(res.user, res.settings);
      } catch (err) {
        setAuthAlert(err.message, 'danger');
      }
    });

    function logout() {
      api.setToken(null);
      state.user = null;
      showAuthScreen(false);
    }
    document.getElementById('btn-logout-desktop').addEventListener('click', logout);
    document.getElementById('btn-logout-mobile').addEventListener('click', logout);
    const logoutTopbarBtn = document.getElementById('btn-logout-topbar');
    if (logoutTopbarBtn) logoutTopbarBtn.addEventListener('click', logout);

    const adminGuideBtn = document.getElementById('btn-admin-guide');
    if (adminGuideBtn) {
      adminGuideBtn.addEventListener('click', function () {
        if (!hasRole('ADMIN')) {
          showToast('Panduan Administrator Sistem hanya tersedia untuk akun Administrator.', 'warning');
          return;
        }
        openAdminGuideModal('users');
      });
    }

    const userGuideBtn = document.getElementById('btn-user-guide');
    if (userGuideBtn) {
      userGuideBtn.addEventListener('click', function () {
        if (hasRole('ADMIN')) {
          openAdminGuideModal('users');
          return;
        }
        let defaultTab = 'guru_mapel';
        if (hasRole('GURU_MAPEL')) defaultTab = 'guru_mapel';
        else if (hasRole('WALI_KELAS')) defaultTab = 'wali_kelas';
        else if (hasRole('GURU_BK')) defaultTab = 'guru_bk';
        else if (hasRole('KEPALA_MADRASAH')) defaultTab = 'kepala_madrasah';
        openUserGuideModal(defaultTab);
      });
    }

    applyLayoutMode(getSavedLayoutMode());
    applyAppearanceTheme(getSavedBrightnessMode(), getSavedDynamicColor(), false);
    document.querySelectorAll('.layout-option-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const chosen = btn.getAttribute('data-layout-option');
        applyLayoutMode(chosen);
      });
    });

    document.querySelectorAll('.mode-option-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const chosenBrightness = btn.getAttribute('data-brightness-option');
        applyAppearanceTheme(chosenBrightness, state.dynamicColor, true);
      });
    });

    document.querySelectorAll('.color-option-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const chosenColor = btn.getAttribute('data-color-option');
        applyAppearanceTheme(state.brightnessMode, chosenColor, true);
      });
    });

    try {
      if (window.matchMedia) {
        const colorSchemeMq = window.matchMedia('(prefers-color-scheme: dark)');
        const onSystemSchemeChange = function () {
          if (state.brightnessMode === 'auto') {
            applyAppearanceTheme('auto', state.dynamicColor, false);
          }
        };
        if (typeof colorSchemeMq.addEventListener === 'function') {
          colorSchemeMq.addEventListener('change', onSystemSchemeChange);
        } else if (typeof colorSchemeMq.addListener === 'function') {
          colorSchemeMq.addListener(onSystemSchemeChange);
        }
      }
    } catch (e) {
      // Abaikan jika browser tidak mendukung event listener prefers-color-scheme
    }

    function closeAllRailPopovers(exceptEl) {
      document.querySelectorAll('#desktop-nav .nav-admin-group.rail-open').forEach(function (el) {
        if (el !== exceptEl) el.classList.remove('rail-open');
      });
    }

    document.querySelectorAll('#desktop-nav .nav-item-btn, #mobile-nav .nav-item-btn, #top-layout-nav .nav-item-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (
          btn.id === 'top-admin-toggle' ||
          btn.id === 'top-recap-toggle' ||
          (btn.hasAttribute('data-group-toggle') && btn.closest('#top-layout-nav'))
        ) {
          return;
        }
        const userGroupKey = btn.getAttribute('data-group-toggle');
        if (userGroupKey) {
          if (btn.closest('#desktop-nav') && state.layoutMode === 'rail') {
            const grpEl = btn.closest('.nav-admin-group');
            closeAllRailPopovers(grpEl);
            if (grpEl) grpEl.classList.toggle('rail-open');
            return;
          }
          setUserMenuExpanded(userGroupKey, !state.userMenuExpanded[userGroupKey]);
          return;
        }
        if (btn.id === 'desktop-admin-toggle') {
          if (state.layoutMode === 'rail') {
            const grp = document.getElementById('desktop-admin-group');
            closeAllRailPopovers(grp);
            if (grp) grp.classList.toggle('rail-open');
            return;
          }
          if (state.currentView === 'master') {
            setAdminMenuExpanded(!state.adminMenuExpanded);
          } else {
            setAdminMenuExpanded(true);
            switchView('master');
          }
          return;
        }
        if (btn.id === 'mobile-admin-toggle') {
          if (state.currentView === 'master') {
            setAdminMenuExpanded(!state.adminMenuExpanded);
          } else {
            setAdminMenuExpanded(true);
            switchView('master');
          }
          return;
        }
        if (btn.id === 'desktop-recap-toggle') {
          if (state.layoutMode === 'rail') {
            const rgrp = document.getElementById('desktop-recap-group');
            closeAllRailPopovers(rgrp);
            if (rgrp) rgrp.classList.toggle('rail-open');
            return;
          }
          setRecapMenuExpanded(!state.recapMenuExpanded);
          return;
        }
        if (btn.id === 'mobile-recap-toggle') {
          setRecapMenuExpanded(!state.recapMenuExpanded);
          return;
        }
        closeAllRailPopovers(null);
        switchView(btn.getAttribute('data-view'));
      });
    });

    document.querySelectorAll('#desktop-nav .nav-subitem-btn, #mobile-nav .nav-subitem-btn, #top-layout-nav .nav-subitem-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeAllRailPopovers(null);

        const userView = btn.getAttribute('data-user-view');
        const userTab = btn.getAttribute('data-user-tab');
        if (userView && userTab) {
          const topToggle = document.getElementById('top-' + userView + '-toggle');
          if (topToggle && window.bootstrap && window.bootstrap.Dropdown) {
            const dd = window.bootstrap.Dropdown.getInstance(topToggle);
            if (dd) dd.hide();
          }
          if (userView === 'attendance') {
            state.att.tab = userTab;
          } else if (userView === 'grades') {
            if (userTab === 'input' && !hasRole('GURU_MAPEL')) {
              state.grades.tab = 'class_recap';
            } else if (userTab === 'recap' && !hasAnyRole(['ADMIN', 'GURU_MAPEL', 'WALI_KELAS'])) {
              state.grades.tab = 'class_recap';
            } else {
              state.grades.tab = userTab;
            }
          } else if (userView === 'coaching') {
            state.coaching.tab = userTab;
            state.coaching.searchText = '';
          } else if (userView === 'journal') {
            state.journal.tab = userTab;
          }
          setUserMenuExpanded(userView, true);
          switchView(userView);
          return;
        }

        const recapView = btn.getAttribute('data-recap-view');
        if (recapView) {
          const topRecapToggle = document.getElementById('top-recap-toggle');
          if (topRecapToggle && window.bootstrap && window.bootstrap.Dropdown) {
            const dd = window.bootstrap.Dropdown.getInstance(topRecapToggle);
            if (dd) dd.hide();
          }
          setRecapMenuExpanded(true);
          switchView(recapView);
          return;
        }

        const mtab = btn.getAttribute('data-mtab') || 'students';
        state.master.tab = mtab;
        const topToggle = document.getElementById('top-admin-toggle');
        if (topToggle && window.bootstrap && window.bootstrap.Dropdown) {
          const dd = window.bootstrap.Dropdown.getInstance(topToggle);
          if (dd) dd.hide();
        }
        setAdminMenuExpanded(true);
        switchView('master');
      });
    });

    document.addEventListener('click', function (ev) {
      document.querySelectorAll('#desktop-nav .nav-admin-group.rail-open').forEach(function (grp) {
        if (!grp.contains(ev.target)) {
          grp.classList.remove('rail-open');
        }
      });
    });

    const nvClassEl = document.getElementById('nv-class');
    if (nvClassEl) {
      nvClassEl.addEventListener('change', function (e) {
        const stuEl = document.getElementById('nv-student');
        if (stuEl) stuEl.innerHTML = activeStudentOptions(e.target.value, null);
        syncNewViolationStageHint();
      });
    }

    const nvStudentEl = document.getElementById('nv-student');
    if (nvStudentEl) {
      nvStudentEl.addEventListener('change', function () {
        syncNewViolationStageHint();
      });
    }

    const nvSevEl = document.getElementById('nv-severity');
    if (nvSevEl) {
      nvSevEl.addEventListener('change', function () {
        syncViolationCatalogOptions();
      });
    }

    document.getElementById('nv-catalog').addEventListener('change', function (e) {
      const id = Number(e.target.value);
      const found = state.bkCatalog.find(function (b) {
        return b.id === id;
      });
      if (found) {
        document.getElementById('nv-severity').value = found.severity === 'POSITIF' ? 'RINGAN' : found.severity;
        document.getElementById('nv-criteria').value = found.title;
      }
    });

    const posClassEl = document.getElementById('pos-class');
    if (posClassEl) {
      posClassEl.addEventListener('change', function (e) {
        const stuEl = document.getElementById('pos-student');
        if (stuEl) stuEl.innerHTML = activeStudentOptions(e.target.value, null);
      });
    }

    const posAspEl = document.getElementById('pos-aspect');
    if (posAspEl) {
      posAspEl.addEventListener('change', function () {
        syncPositiveCatalogOptions();
      });
    }

    const posCatEl = document.getElementById('pos-catalog');
    if (posCatEl) {
      posCatEl.addEventListener('change', function (e) {
        const id = Number(e.target.value);
        const found = state.bkCatalog.find(function (b) {
          return b.id === id;
        });
        if (found) {
          if (found.aspect) {
            const aspUpper = String(found.aspect).toUpperCase();
            const sel = document.getElementById('pos-aspect');
            if ([...sel.options].some((o) => o.value === aspUpper)) sel.value = aspUpper;
          }
          document.getElementById('pos-criteria').value = found.title;
        }
      });
    }

    document.getElementById('form-new-violation').addEventListener('submit', async function (e) {
      e.preventDefault();
      const studentId = Number(document.getElementById('nv-student').value);
      if (!Number.isInteger(studentId) || studentId <= 0) {
        showToast('Pilih siswa yang valid terlebih dahulu.', 'warning');
        return;
      }
      try {
        const res = await api.request('/coaching/cases', {
          method: 'POST',
          body: {
            student_id: studentId,
            severity: document.getElementById('nv-severity').value,
            occurred_on: document.getElementById('nv-date').value,
            semester: state.coaching.semester || state.settings.active_semester || 'GANJIL',
            catalog_id: document.getElementById('nv-catalog').value || null,
            manual_criteria: document.getElementById('nv-criteria').value.trim(),
            description: document.getElementById('nv-desc').value.trim(),
          },
        });
        bootstrap.Modal.getInstance(document.getElementById('modalNewViolation')).hide();
        const createdStage = res && res.caseData ? res.caseData.current_stage : 'GURU_MAPEL';
        const directSource = res && res.direct_walikelas_source ? res.direct_walikelas_source : null;
        if (createdStage === 'WALI_KELAS') {
          if (directSource === 'KEPALA_MADRASAH') {
            showToast(
              'Kasus pelanggaran dicatat oleh Kepala Madrasah dan otomatis dilimpahkan ke Tahap 2 (Wali Kelas).',
              'success'
            );
          } else if (directSource === 'GURU_BK') {
            showToast(
              'Kasus pelanggaran dicatat oleh Guru BK dan otomatis dilimpahkan ke Tahap 2 (Wali Kelas).',
              'success'
            );
          } else {
            showToast(
              'Kasus pelanggaran siswa kelas perwalian dicatat langsung pada Tahap 2 (Wali Kelas).',
              'success'
            );
          }
        } else {
          showToast('Kasus pelanggaran dicatat di Tahap 1 (Guru Mapel).', 'success');
        }
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('form-handle-case').addEventListener('submit', async function (e) {
      e.preventDefault();
      const id = document.getElementById('hc-id').value;
      const stage = document.getElementById('hc-stage').value;
      try {
        const res = await api.request('/coaching/cases/' + id + '/handle', {
          method: 'POST',
          body: {
            action: stage === 'KEPALA_MADRASAH' ? 'PUTUSKAN' : document.getElementById('hc-action').value,
            final_decision: stage === 'KEPALA_MADRASAH' ? document.getElementById('hc-decision').value : undefined,
            parent_present: document.getElementById('hc-parent-present').checked,
            summary: document.getElementById('hc-summary').value.trim(),
            follow_up_plan: document.getElementById('hc-plan').value.trim(),
            student_commitment: document.getElementById('hc-commitment').value.trim(),
          },
        });
        bootstrap.Modal.getInstance(document.getElementById('modalHandleCase')).hide();
        showToast('Penanganan tersimpan & Berita Acara ' + res.minute.document_number + ' diterbitkan.', 'success');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('form-positive').addEventListener('submit', async function (e) {
      e.preventDefault();
      const studentId = Number(document.getElementById('pos-student').value);
      if (!Number.isInteger(studentId) || studentId <= 0) {
        showToast('Pilih siswa yang valid terlebih dahulu.', 'warning');
        return;
      }
      try {
        await api.request('/coaching/positives', {
          method: 'POST',
          body: {
            student_id: studentId,
            aspect: document.getElementById('pos-aspect').value,
            recorded_on: document.getElementById('pos-date').value,
            semester: state.coaching.semester || state.settings.active_semester || 'GANJIL',
            manual_criteria: document.getElementById('pos-criteria').value.trim(),
            description: document.getElementById('pos-desc').value.trim(),
          },
        });
        bootstrap.Modal.getInstance(document.getElementById('modalPositive')).hide();
        showToast('Catatan positif siswa berhasil disimpan.', 'success');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('form-achievement').addEventListener('submit', async function (e) {
      e.preventDefault();
      const studentId = Number(document.getElementById('ach-student').value);
      if (!Number.isInteger(studentId) || studentId <= 0) {
        showToast('Tidak ada siswa aktif di kelas perwalian Anda untuk dipilih.', 'warning');
        return;
      }
      try {
        await api.request('/coaching/achievements', {
          method: 'POST',
          body: {
            student_id: studentId,
            title: document.getElementById('ach-title').value.trim(),
            level: document.getElementById('ach-level').value,
            rank_result: document.getElementById('ach-rank').value.trim(),
            organizer: document.getElementById('ach-organizer').value.trim(),
            achieved_on: document.getElementById('ach-date').value,
            semester: state.coaching.semester || state.settings.active_semester || 'GANJIL',
            certificate_note: document.getElementById('ach-note').value.trim(),
          },
        });
        bootstrap.Modal.getInstance(document.getElementById('modalAchievement')).hide();
        showToast('Prestasi siswa berhasil dicatat.', 'success');
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('form-student').addEventListener('submit', async function (e) {
      e.preventDefault();
      const id = document.getElementById('st-id').value;
      const body = {
        nis: document.getElementById('st-nis').value.trim(),
        nisn: document.getElementById('st-nisn').value.trim(),
        full_name: document.getElementById('st-fullname').value.trim(),
        gender: document.getElementById('st-gender').value,
        class_id: Number(document.getElementById('st-class').value),
        parent_name: document.getElementById('st-parent-name').value.trim(),
        parent_phone: document.getElementById('st-parent-phone').value.trim(),
        address: document.getElementById('st-address').value.trim(),
      };
      try {
        if (id) {
          await api.request('/students/' + id, { method: 'PATCH', body });
          showToast('Data siswa diperbarui.', 'success');
        } else {
          await api.request('/students', { method: 'POST', body });
          showToast('Siswa baru ditambahkan.', 'success');
        }
        bootstrap.Modal.getInstance(document.getElementById('modalStudentForm')).hide();
        await loadReferenceData();
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    document.getElementById('form-user-edit').addEventListener('submit', async function (e) {
      e.preventDefault();
      const uid = document.getElementById('eu-id').value;
      const checkedRoles = [];
      document.querySelectorAll('#eu-roles-box input[type="checkbox"]:checked').forEach(function (cb) {
        checkedRoles.push(cb.value);
      });
      const classesWrap = document.getElementById('eu-classes-wrap');
      const assignedClassIds = [];
      if (classesWrap && !classesWrap.classList.contains('d-none')) {
        document.querySelectorAll('#eu-classes-box .eu-class-cb:checked').forEach(function (cb) {
          assignedClassIds.push(Number(cb.value));
        });
      }
      const subjectsWrap = document.getElementById('eu-subjects-wrap');
      const assignedSubjectIds = [];
      if (subjectsWrap && !subjectsWrap.classList.contains('d-none')) {
        document.querySelectorAll('#eu-subjects-box .eu-subject-cb:checked').forEach(function (cb) {
          assignedSubjectIds.push(Number(cb.value));
        });
      }
      try {
        const res = await api.request('/users/' + uid, {
          method: 'PATCH',
          body: {
            full_name: document.getElementById('eu-fullname').value.trim(),
            nip: document.getElementById('eu-nip').value.trim(),
            phone: document.getElementById('eu-phone').value.trim(),
            roles: checkedRoles,
            assigned_class_ids: assignedClassIds,
            assigned_subject_ids: assignedSubjectIds,
            password: document.getElementById('eu-password').value || undefined,
          },
        });
        if (res && res.user && state.user && Number(res.user.id) === Number(state.user.id)) {
          state.user = res.user;
          syncHeaderUserMeta();
        }
        bootstrap.Modal.getInstance(document.getElementById('modalUserEdit')).hide();
        showToast('Data dan peran akun berhasil diperbarui.', 'success');
        await loadReferenceData();
        renderCurrentView();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    });

    const btnRpToggle = document.getElementById('btn-rp-toggle');
    if (btnRpToggle) {
      btnRpToggle.addEventListener('click', function () {
        const pwInput = document.getElementById('rp-new-pass');
        const cfInput = document.getElementById('rp-confirm-pass');
        const showPlain = pwInput.type === 'password';
        pwInput.type = showPlain ? 'text' : 'password';
        cfInput.type = showPlain ? 'text' : 'password';
        btnRpToggle.innerHTML = showPlain ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
      });
    }

    const formResetPw = document.getElementById('form-reset-password');
    if (formResetPw) {
      formResetPw.addEventListener('submit', async function (e) {
        e.preventDefault();
        const uid = document.getElementById('rp-id').value;
        const newPassword = document.getElementById('rp-new-pass').value;
        const confirmPassword = document.getElementById('rp-confirm-pass').value;
        if (newPassword.length < 8) {
          showToast('Kata sandi baru minimal 8 karakter.', 'warning');
          return;
        }
        if (newPassword !== confirmPassword) {
          showToast('Konfirmasi kata sandi baru tidak cocok.', 'warning');
          return;
        }
        try {
          const res = await api.request('/users/' + uid + '/reset-password', {
            method: 'POST',
            body: {
              new_password: newPassword,
              confirm_password: confirmPassword,
            },
          });
          bootstrap.Modal.getInstance(document.getElementById('modalResetPassword')).hide();
          showToast(
            'Kata sandi untuk ' + ((res && res.user && res.user.full_name) || 'pengguna') + ' berhasil direset.',
            'success'
          );
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    const ecLvl = document.getElementById('ec-lvl');
    const ecPreset = document.getElementById('ec-prog-preset');
    const ecProg = document.getElementById('ec-prog');
    const ecFaseLabel = document.getElementById('ec-fase-label');
    if (ecLvl && ecPreset && ecProg && ecFaseLabel) {
      ecLvl.addEventListener('change', function () {
        ecFaseLabel.textContent = getKurikulumPhaseLabel(ecLvl.value);
        if (ecLvl.value === 'X' && ecProg.value.startsWith('Fase F')) {
          ecProg.value = getDefaultProgramForGrade('X');
          ecPreset.value = ecProg.value;
        } else if ((ecLvl.value === 'XI' || ecLvl.value === 'XII') && ecProg.value.startsWith('Fase E')) {
          ecProg.value = getDefaultProgramForGrade(ecLvl.value);
          ecPreset.value = ecProg.value;
        }
      });
      ecPreset.addEventListener('change', function () {
        if (ecPreset.value !== '__CUSTOM__') {
          ecProg.value = ecPreset.value;
        } else {
          ecProg.focus();
        }
      });
      ecProg.addEventListener('input', function () {
        const val = ecProg.value.trim();
        ecPreset.value = KURIKULUM_MERDEKA_PRESETS.includes(val) ? val : '__CUSTOM__';
      });
    }

    const formClassEdit = document.getElementById('form-class-edit');
    if (formClassEdit) {
      formClassEdit.addEventListener('submit', async function (e) {
        e.preventDefault();
        const cid = document.getElementById('ec-id').value;
        const waliVal = document.getElementById('ec-wali').value;
        try {
          await api.request('/classes/' + cid, {
            method: 'PATCH',
            body: {
              name: document.getElementById('ec-name').value.trim(),
              grade_level: document.getElementById('ec-lvl').value,
              major_program: document.getElementById('ec-prog').value.trim(),
              academic_year: document.getElementById('ec-year').value.trim(),
              homeroom_teacher_id: waliVal ? Number(waliVal) : null,
            },
          });
          bootstrap.Modal.getInstance(document.getElementById('modalClassEdit')).hide();
          showToast('Data rombongan kelas berhasil diperbarui.', 'success');
          await loadReferenceData();
          renderCurrentView();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    document.getElementById('btn-execute-print').addEventListener('click', function () {
      window.print();
    });
  }

  const ADMIN_GUIDE_TOPICS = [
    {
      id: 'users',
      num: '01',
      icon: 'bi-people',
      title: 'Pengelolaan Akun Pengguna',
      summary:
        'Mengelola akun pendidik & tenaga kependidikan (GTK) dengan penetapan multi-peran, penugasan mata pelajaran, perwalian kelas, serta pemisahan akun Administrator independen.',
      steps: [
        'Buka Panel Administrasi → User & Multi-Role untuk menambah akun GTK baru (Guru Mapel, Wali Kelas, Guru BK, atau Kepala Madrasah).',
        'Centang peran yang diemban pengguna. Jika peran Guru Mapel dicentang, pilih daftar mata pelajaran yang diampu sesuai data di Mapel & Jadwal.',
        'Jika peran Wali Kelas dicentang, pilih satu atau lebih kelas perwalian pada daftar kelas yang tersedia.',
        'Gunakan tombol Edit Peran untuk memperbarui penugasan sewaktu-waktu, tombol Reset Sandi untuk mengganti kata sandi akun, atau tombol Nonaktifkan/Aktifkan untuk mengontrol akses masuk.',
        'Untuk menambah, mengubah sandi, atau menghapus akun Administrator lainnya, gunakan menu Profil Administrator agar kewenangan tata kelola tetap terpisah dari peran pengajar.',
      ],
      rules:
        'Akun Administrator tidak dapat merangkap peran Guru Mapel, Wali Kelas, Guru BK, maupun Kepala Madrasah agar pemisahan tugas dan integritas audit sistem tetap terjaga.',
      actionLabel: 'Buka User & Multi-Role',
      targetView: 'master',
      targetMtab: 'users',
    },
    {
      id: 'classes',
      num: '02',
      icon: 'bi-building',
      title: 'Rombongan Belajar & Jadwal',
      summary:
        'Menata rombongan belajar Kurikulum Merdeka (Fase E dan Fase F), menunjuk Wali Kelas, mengelola data siswa per kelas, serta menyusun jadwal mengajar guru.',
      steps: [
        'Masuk ke Panel Administrasi → Kelas untuk membuat rombongan belajar baru atau menyunting tingkat (X, XI, XII), program Kurikulum Merdeka, tahun ajaran, dan Wali Kelas.',
        'Masuk ke Panel Administrasi → Siswa untuk menambah siswa baru secara satuan maupun impor massal, serta menyaring daftar siswa berdasarkan kelas atau status.',
        'Masuk ke Panel Administrasi → Mapel & Jadwal untuk mendaftarkan mata pelajaran madrasah terlebih dahulu.',
        'Pada formulir Tambah Jadwal Mengajar, pilih guru mapel, mata pelajaran, hari, dan jam pelajaran, lalu centang satu atau beberapa kelas sekaligus menggunakan checklist kelas.',
      ],
      rules:
        'Guru Mapel hanya dapat mengisi absensi pertemuan dan nilai di kelas yang sesuai jadwal mengajarnya, sedangkan Wali Kelas melakukan absensi harian di kelas perwaliannya.',
      actionLabel: 'Buka Rombel & Kelas',
      targetView: 'master',
      targetMtab: 'classes',
    },
    {
      id: 'promotions-up',
      num: '03',
      icon: 'bi-arrow-up-right-circle',
      title: 'Tata Cara Kenaikan Kelas',
      summary:
        'Memproses perpindahan kelas reguler dan kenaikan tingkat secara tertib setiap pergantian tahun ajaran melalui modul Kenaikan & Alumni.',
      steps: [
        'Buka Panel Administrasi → Kenaikan & Alumni, lalu saring daftar siswa aktif berdasarkan kelas asal pada dropdown filter.',
        'Centang siswa yang akan diproses (atau gunakan Pilih Semua pada daftar kelas yang tampil).',
        'Pada jenis proses, pilih Naik Kelas untuk memindahkan siswa ke tingkat berikutnya (X → XI atau XI → XII), lalu pilih kelas tujuan dan simpan.',
        'Jika siswa hanya berpindah rombel dalam jenjang yang sama (misalnya XI-A ke XI-B), pilih jenis proses Pindah Kelas lalu tentukan kelas tujuan yang setara tingkatnya.',
      ],
      rules:
        'Sistem memblokir penurunan tingkat pada proses Naik Kelas dan mewajibkan jenjang kelas tujuan sama pada proses Pindah Kelas untuk mencegah kesalahan administrasi rombel.',
      actionLabel: 'Buka Kenaikan & Alumni',
      targetView: 'master',
      targetMtab: 'promotions',
    },
    {
      id: 'promotions-alumni',
      num: '04',
      icon: 'bi-mortarboard',
      title: 'Kelulusan Alumni & Mutasi',
      summary:
        'Menetapkan kelulusan peserta didik kelas akhir menjadi Alumni serta mencatat mutasi keluar madrasah dengan alasan resmi.',
      steps: [
        'Pada Panel Administrasi → Kenaikan & Alumni, saring kelas XII untuk memproses kelulusan peserta didik tingkat akhir.',
        'Centang siswa kelas XII yang dinyatakan lulus, pilih jenis proses Lulus / Alumni, lalu konfirmasi penyimpanan (dropdown kelas tujuan otomatis disembunyikan).',
        'Untuk siswa yang pindah sekolah/keluar dari madrasah pada tingkat mana pun, pilih jenis proses Mutasi Keluar dan isi kolom Alasan Mutasi Keluar secara spesifik.',
        'Riwayat status siswa Alumni maupun Keluar tetap tersimpan dan dapat dipantau kembali melalui filter status di menu Siswa.',
      ],
      rules:
        'Proses Lulus / Alumni hanya dapat dijalankan bagi siswa pada jenjang kelas XII, sedangkan siswa tingkat X dan XI hanya dapat naik kelas, pindah kelas setingkat, atau mutasi keluar.',
      actionLabel: 'Buka Modul Alumni',
      targetView: 'master',
      targetMtab: 'promotions',
    },
    {
      id: 'settings',
      num: '05',
      icon: 'bi-gear',
      title: 'Pengaturan Identitas Madrasah',
      summary:
        'Mengonfigurasi nama madrasah, tahun ajaran aktif, semester aktif, kop surat resmi, logo madrasah, logo Kementerian Agama, serta Favicon tab browser.',
      steps: [
        'Pilih menu Pengaturan pada navigasi utama Administrator.',
        'Perbarui nama madrasah, kota/alamat madrasah, nama Kepala Madrasah, serta tetapkan Tahun Ajaran dan Semester aktif (Ganjil / Genap).',
        'Sesuaikan baris teks Kop Surat resmi yang akan otomatis disematkan pada setiap dokumen pratinjau cetak dan ekspor.',
        'Unggah Favicon (ikon tab browser) serta Logo Madrasah dan Logo Kementerian Agama agar tampil konsisten di tab browser, layar masuk, header aplikasi, dan kop surat resmi.',
      ],
      rules:
        'Perubahan Tahun Ajaran dan Semester aktif langsung menjadi acuan bawaan pada modul Absensi, Entry Nilai Mapel, dan Rombongan Belajar.',
      actionLabel: 'Buka Pengaturan Madrasah',
      targetView: 'settings',
    },
    {
      id: 'reporting',
      num: '06',
      icon: 'bi-file-earmark-bar-graph',
      title: 'Pelaporan Terpusat',
      summary:
        'Memantau ringkasan operasional madrasah secara terpusat sekaligus menyiapkan laporan resmi dan berita acara yang siap cetak atau diekspor.',
      steps: [
        'Gunakan Beranda Eksekutif (Beranda Administrator) untuk memantau jumlah siswa aktif, akun GTK, rombongan belajar, dan distribusi kelas aktif secara real-time.',
        'Pastikan seluruh GTK dan Wali Kelas memperbarui kehadiran, nilai, dan pembinaan agar statistik terpusat yang dilihat Kepala Madrasah dan Guru BK selalu mutakhir.',
        'Untuk laporan administratif atau dokumen berita acara resmi yang diterbitkan peran terkait, gunakan tombol Pratinjau & Cetak Dokumen Resmi berkop madrasah atau unduh dalam format Word (.docx), Excel (.xlsx), dan PDF.',
        'Lakukan pencadangan serta pembaruan referensi Katalog BK di Panel Administrasi → Katalog BK agar pelaporan pembinaan memiliki standar kriteria yang seragam.',
      ],
      rules:
        'Setiap cetakan dokumen resmi selalu memakai tata letak kertas putih berkop madrasah yang bersih meskipun aplikasi sedang menggunakan Dark Mode.',
      actionLabel: 'Buka Beranda Eksekutif',
      targetView: 'dashboard',
    },
  ];

  function renderAdminGuideTopic(topicId) {
    const topic = ADMIN_GUIDE_TOPICS.find((t) => t.id === topicId) || ADMIN_GUIDE_TOPICS[0];
    const navEl = document.getElementById('admin-guide-nav');
    const contentEl = document.getElementById('admin-guide-content');
    if (!navEl || !contentEl) return;

    navEl.innerHTML = ADMIN_GUIDE_TOPICS.map(function (t) {
      const active = t.id === topic.id ? ' active' : '';
      return (
        '<button type="button" class="admin-guide-nav-btn' +
        active +
        '" data-guide-topic="' +
        t.id +
        '">' +
        '<span class="admin-guide-num">' +
        t.num +
        '</span>' +
        '<span class="text-truncate">' +
        esc(t.title) +
        '</span>' +
        '</button>'
      );
    }).join('');

    const stepsHtml = topic.steps
      .map(function (step, idx) {
        return (
          '<li class="admin-guide-step-item">' +
          '<span class="admin-guide-step-badge">' +
          (idx + 1) +
          '</span>' +
          '<div class="small">' +
          esc(step) +
          '</div>' +
          '</li>'
        );
      })
      .join('');

    contentEl.innerHTML =
      '<div class="d-flex align-items-center gap-2 mb-2">' +
      '<span class="status-mark mark-info font-mono">Bagian ' +
      topic.num +
      '</span>' +
      '</div>' +
      '<h4 class="h5 fw-bold mb-2 d-flex align-items-center gap-2">' +
      '<i class="bi ' +
      topic.icon +
      ' text-success"></i>' +
      '<span>' +
      esc(topic.title) +
      '</span>' +
      '</h4>' +
      '<p class="small text-secondary mb-3">' +
      esc(topic.summary) +
      '</p>' +
      '<div class="small fw-bold text-uppercase text-secondary mb-2" style="letter-spacing:0.04em;">Tata Cara Pelaksanaan</div>' +
      '<ol class="admin-guide-step-list mb-3">' +
      stepsHtml +
      '</ol>' +
      '<div class="admin-guide-rule-box mb-4">' +
      '<div class="small fw-bold mb-1"><i class="bi bi-shield-check me-1"></i> Ketentuan &amp; Validasi Sistem</div>' +
      '<div class="small">' +
      esc(topic.rules) +
      '</div>' +
      '</div>' +
      '<div class="d-flex justify-content-end">' +
      '<button type="button" class="btn btn-sm btn-emerald" id="btn-guide-jump">' +
      '<i class="bi bi-box-arrow-up-right me-1"></i> ' +
      esc(topic.actionLabel) +
      '</button>' +
      '</div>';

    navEl.querySelectorAll('.admin-guide-nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderAdminGuideTopic(btn.getAttribute('data-guide-topic'));
      });
    });

    const jumpBtn = document.getElementById('btn-guide-jump');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', function () {
        const modalEl = document.getElementById('modalAdminGuide');
        const modalInst = modalEl && window.bootstrap ? window.bootstrap.Modal.getInstance(modalEl) : null;
        if (modalInst) modalInst.hide();
        if (topic.targetView === 'master' && topic.targetMtab) {
          state.master.tab = topic.targetMtab;
          setAdminMenuExpanded(true);
        }
        switchView(topic.targetView);
      });
    }
  }

  function openAdminGuideModal(topicId) {
    renderAdminGuideTopic(topicId || 'users');
    const modalEl = document.getElementById('modalAdminGuide');
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  const USER_GUIDE_TABS = [
    {
      id: 'guru_mapel',
      roleCode: 'GURU_MAPEL',
      tabNum: 'Tab 1',
      title: 'Guru Mapel',
      icon: 'bi-journal-check',
      summary:
        'Panduan tugas Guru Mata Pelajaran dalam mengelola absensi pertemuan kelas, pengisian daftar nilai lengkap, serta penanganan awal pelanggaran siswa pada Tahap 1.',
      pillars: [
        {
          icon: 'bi-calendar2-check',
          title: 'Absensi Pertemuan',
          desc: 'Isi daftar hadir per sesi pertemuan kelas & mapel sesuai jadwal hari mengajar.',
        },
        {
          icon: 'bi-award',
          title: 'Daftar Nilai Mapel',
          desc: 'Input 10 Tugas, 4 UH, UTS, dan UAS untuk kelas yang diajar sesuai jadwal.',
        },
        {
          icon: 'bi-diagram-3',
          title: 'Pelanggaran Tahap 1',
          desc: 'Catat & bina pelanggaran awal secara mandiri, lalu limpahkan ke Wali Kelas bila perlu.',
        },
      ],
      steps: [
        'Buka menu Absensi & Rekap (ruang lingkup Guru Mapel), pilih kelas dan mata pelajaran yang terjadwal pada hari ini, buat sesi pertemuan, lalu simpan status kehadiran siswa.',
        'Buka menu Entry Nilai Mapel untuk mengisi nilai Tugas 1–10 (termasuk catatan keterangan tugas), Ulangan Harian 1–4, UTS, dan UAS di kelas yang Anda ajar sesuai jadwal mengajar.',
        'Pada menu Pembinaan Berjenjang (atau tombol Catat Pelanggaran di Header), catat pelanggaran siswa beserta tingkat pelanggaran dan referensi Katalog BK yang sesuai.',
        'Tangani pembinaan Tahap 1 pada kasus yang Anda buat sendiri. Jika diperlukan tindak lanjut berjenjang, lakukan pelimpahan resmi kepada Wali Kelas agar pembinaan Tahap 2 dapat berjalan.',
      ],
      rules:
        'Pengisian absensi pertemuan dan entry nilai hanya aktif sesuai hari pada jadwal mengajar Anda, dan kasus Tahap 1 yang Anda tangani tidak dapat dicampuri oleh Guru Mapel lain.',
      actionLabel: 'Buka Entry Nilai Mapel',
      targetView: 'grades',
    },
    {
      id: 'wali_kelas',
      roleCode: 'WALI_KELAS',
      tabNum: 'Tab 2',
      title: 'Wali Kelas',
      icon: 'bi-person-check',
      summary:
        'Panduan tugas Wali Kelas dalam menjaga kedisiplinan harian kelas perwalian, mencatat prestasi siswa binaan, dan menangani pelanggaran Tahap 2.',
      pillars: [
        {
          icon: 'bi-calendar-check',
          title: 'Absensi Harian Kelas',
          desc: 'Lakukan absensi harian seluruh siswa di kelas perwalian Anda setiap hari belajar.',
        },
        {
          icon: 'bi-trophy',
          title: 'Pencatatan Prestasi',
          desc: 'Catat prestasi akademik & non-akademik khusus siswa di kelas perwalian Anda.',
        },
        {
          icon: 'bi-shield-exclamation',
          title: 'Penanganan Tahap 2',
          desc: 'Bina kasus pelimpahan resmi dari Guru Mapel sebelum diselesaikan atau diteruskan ke BK.',
        },
      ],
      steps: [
        'Buka menu Absensi & Rekap pada ruang lingkup Wali Kelas, pilih kelas perwalian dan tanggal berjalan, lalu catat kehadiran harian seluruh siswa binaan Anda setiap hari.',
        'Untuk mengapresiasi siswa berprestasi, buka Pembinaan Berjenjang → Prestasi dan klik Catat Prestasi. Pilihan siswa otomatis terfokus pada siswa kelas perwalian Anda.',
        'Anda juga dapat mencatat Catatan Positif dengan memilih aspek sikap dan referensi katalog positif yang sesuai sebagai bahan evaluasi perkembangan karakter siswa.',
        'Pada kasus pelanggaran siswa kelas Anda, lakukan penanganan Tahap 2 setelah tercatat pelimpahan resmi dari Guru Mapel, lalu selesaikan kasus atau limpahkan ke Guru BK (Tahap 3).',
      ],
      rules:
        'Wali Kelas baru dapat menangani kasus pelanggaran di kelasnya setelah Guru Mapel melakukan pelimpahan resmi, serta hanya dapat mencatat prestasi bagi siswa di kelas perwaliannya.',
      actionLabel: 'Buka Absensi Kelas Perwalian',
      targetView: 'attendance',
    },
    {
      id: 'guru_bk',
      roleCode: 'GURU_BK',
      tabNum: 'Tab 3',
      title: 'Guru BK',
      icon: 'bi-chat-heart',
      summary:
        'Panduan tugas Guru Bimbingan & Konseling dalam pendampingan konseling intensif Tahap 3, pencatatan prestasi maupun pelanggaran, serta monitoring kesiswaan lintas kelas.',
      pillars: [
        {
          icon: 'bi-chat-square-text',
          title: 'Konseling Tahap 3',
          desc: 'Tangani layanan konseling intensif dari kasus pelimpahan Wali Kelas pada Tahap 3.',
        },
        {
          icon: 'bi-clipboard2-plus',
          title: 'Prestasi & Pelanggaran',
          desc: 'Catat pelanggaran, catatan positif, serta prestasi siswa lintas rombel binaan.',
        },
        {
          icon: 'bi-eye',
          title: 'Monitoring Kesiswaan',
          desc: 'Pantau rekap kehadiran harian seluruh kelas dan perkembangan pembinaan siswa.',
        },
      ],
      steps: [
        'Buka Pembinaan Berjenjang dan saring kasus pada Tahap 3 · Guru BK untuk menindaklanjuti siswa yang telah dilimpahkan secara resmi oleh Wali Kelas.',
        'Catat sesi konseling, kesepakatan pembinaan, serta tindak lanjut intensif; tutup kasus jika tuntas atau limpahkan ke Kepala Madrasah (Tahap 4) untuk eskalasi tingkat berat.',
        'Gunakan fitur Catat Pelanggaran, Catatan Positif, dan Catat Prestasi lintas kelas dengan referensi Katalog BK/Positif sesuai tingkat dan aspeknya.',
        'Buka menu Rekap Kehadiran setiap hari untuk memonitor ketidakhadiran siswa seluruh kelas dan mencetak berita acara pembinaan resmi berkop madrasah.',
      ],
      rules:
        'Guru BK tidak mengisi absensi harian kelas ataupun entry nilai mapel; seluruh fungsi absensi diarahkan pada pemantauan Rekap Kehadiran Harian terpusat.',
      actionLabel: 'Buka Pembinaan Berjenjang',
      targetView: 'coaching',
    },
    {
      id: 'kepala_madrasah',
      roleCode: 'KEPALA_MADRASAH',
      tabNum: 'Tab 4',
      title: 'Kepala Madrasah',
      icon: 'bi-building-check',
      summary:
        'Panduan tugas Kepala Madrasah dalam menangani pembinaan puncak siswa bermasalah Tahap 4, menetapkan kebijakan resmi, dan memantau laporan madrasah terpusat.',
      pillars: [
        {
          icon: 'bi-shield-lock',
          title: 'Pembinaan Tahap 4',
          desc: 'Tangani eskalasi pembinaan tingkat puncak hasil pelimpahan resmi Guru BK.',
        },
        {
          icon: 'bi-file-earmark-check',
          title: 'Kebijakan Resmi',
          desc: 'Tetapkan keputusan akhir resmi dan sahkan berita acara berkop madrasah.',
        },
        {
          icon: 'bi-bar-chart-line',
          title: 'Laporan Madrasah',
          desc: 'Pantau ringkasan eksekutif, tren pembinaan, dan rekap kehadiran seluruh rombel.',
        },
      ],
      steps: [
        'Pantau Beranda Eksekutif untuk melihat ringkasan jumlah siswa, tingkat kehadiran harian, antrean kasus aktif, serta catatan positif dan prestasi terbaru madrasah.',
        'Buka Pembinaan Berjenjang dan pilih filter Tahap 4 · Kepala Madrasah untuk meninjau berkas kasus berat yang telah melalui Guru Mapel, Wali Kelas, dan Guru BK.',
        'Tetapkan keputusan kebijakan resmi (Pembinaan Lanjut, Skorsing, Pengembalian Sementara ke Orang Tua, Mutasi / Pindah, atau Dikeluarkan) beserta catatan resmi.',
        'Buka Rekap Kehadiran untuk memantau laporan kehadiran harian seluruh kelas, lalu gunakan fitur Pratinjau & Cetak Dokumen Resmi atau ekspor Word, Excel, dan PDF.',
      ],
      rules:
        'Kepala Madrasah tidak mengisi absensi kelas ataupun entry nilai mapel, melainkan berfokus pada pengawasan laporan terpusat serta penetapan kebijakan puncak Tahap 4.',
      actionLabel: 'Buka Beranda Eksekutif',
      targetView: 'dashboard',
    },
  ];

  function canCurrentUserOpenView(viewName) {
    if (!state.user) return false;
    if (viewName === 'grades') return !hasRole('ADMIN') && hasAnyRole(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK']);
    if (viewName === 'journal') return !hasRole('ADMIN') && hasAnyRole(['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH']);
    if (viewName === 'attendance' || viewName === 'coaching') return !hasRole('ADMIN');
    return true;
  }

  function renderUserGuideTab(tabId) {
    const activeTab = USER_GUIDE_TABS.find((t) => t.id === tabId) || USER_GUIDE_TABS[0];
    const tabsEl = document.getElementById('user-guide-tabs');
    const contentEl = document.getElementById('user-guide-content');
    if (!tabsEl || !contentEl) return;

    tabsEl.innerHTML = USER_GUIDE_TABS.map(function (t) {
      const isActive = t.id === activeTab.id ? ' active' : '';
      const isMyRole = hasRole(t.roleCode);
      return (
        '<button type="button" role="tab" class="user-guide-tab-btn' +
        isActive +
        '" data-user-guide-tab="' +
        t.id +
        '" aria-selected="' +
        (t.id === activeTab.id ? 'true' : 'false') +
        '">' +
        '<i class="bi ' +
        t.icon +
        '"></i>' +
        '<span>' +
        esc(t.tabNum + ' · ' + t.title) +
        '</span>' +
        (isMyRole ? '<span class="user-guide-role-pill">Peran Anda</span>' : '') +
        '</button>'
      );
    }).join('');

    const pillarsHtml = activeTab.pillars
      .map(function (p) {
        return (
          '<div class="user-guide-pillar-card">' +
          '<span class="user-guide-pillar-icon"><i class="bi ' +
          p.icon +
          '"></i></span>' +
          '<div class="fw-bold small">' +
          esc(p.title) +
          '</div>' +
          '<div class="small text-secondary">' +
          esc(p.desc) +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    const stepsHtml = activeTab.steps
      .map(function (step, idx) {
        return (
          '<li class="admin-guide-step-item">' +
          '<span class="admin-guide-step-badge">' +
          (idx + 1) +
          '</span>' +
          '<div class="small">' +
          esc(step) +
          '</div>' +
          '</li>'
        );
      })
      .join('');

    const canJump = canCurrentUserOpenView(activeTab.targetView);
    const hasTabRole = hasRole(activeTab.roleCode);

    contentEl.innerHTML =
      '<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">' +
      '  <div>' +
      '    <div class="d-flex align-items-center gap-2 mb-1">' +
      '      <span class="status-mark mark-info font-mono">' +
      esc(activeTab.tabNum) +
      '</span>' +
      (hasTabRole ? '<span class="status-mark mark-success">Aktif pada Akun Anda</span>' : '<span class="status-mark mark-neutral">Referensi Peran Lain</span>') +
      '    </div>' +
      '    <h4 class="h5 fw-bold mb-1 d-flex align-items-center gap-2">' +
      '      <i class="bi ' +
      activeTab.icon +
      ' text-success"></i>' +
      '      <span>Panduan Peran ' +
      esc(activeTab.title) +
      '</span>' +
      '    </h4>' +
      '    <p class="small text-secondary mb-0">' +
      esc(activeTab.summary) +
      '</p>' +
      '  </div>' +
      '</div>' +
      '<div class="user-guide-pillar-grid mb-3">' +
      pillarsHtml +
      '</div>' +
      '<div class="small fw-bold text-uppercase text-secondary mb-2" style="letter-spacing:0.04em;">Alur Tugas &amp; Langkah Penggunaan</div>' +
      '<ol class="admin-guide-step-list mb-3">' +
      stepsHtml +
      '</ol>' +
      '<div class="admin-guide-rule-box mb-3">' +
      '  <div class="small fw-bold mb-1"><i class="bi bi-shield-check me-1"></i> Ketentuan Kewenangan &amp; Batasan Sistem</div>' +
      '  <div class="small">' +
      esc(activeTab.rules) +
      '</div>' +
      '</div>' +
      (canJump
        ? '<div class="d-flex justify-content-end">' +
          '  <button type="button" class="btn btn-sm btn-emerald" id="btn-user-guide-jump">' +
          '    <i class="bi bi-box-arrow-up-right me-1"></i> ' +
          esc(activeTab.actionLabel) +
          '  </button>' +
          '</div>'
        : '');

    tabsEl.querySelectorAll('.user-guide-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderUserGuideTab(btn.getAttribute('data-user-guide-tab'));
      });
    });

    const jumpBtn = document.getElementById('btn-user-guide-jump');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', function () {
        const modalEl = document.getElementById('modalUserGuide');
        const modalInst = modalEl && window.bootstrap ? window.bootstrap.Modal.getInstance(modalEl) : null;
        if (modalInst) modalInst.hide();
        switchView(activeTab.targetView);
      });
    }
  }

  function openUserGuideModal(tabId) {
    renderUserGuideTab(tabId || 'guru_mapel');
    const modalEl = document.getElementById('modalUserGuide');
    if (modalEl && window.bootstrap) {
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
    }
  }

  function setAdminMenuExpanded(expanded) {
    state.adminMenuExpanded = Boolean(expanded);
    document.querySelectorAll('#desktop-admin-toggle, #mobile-admin-toggle').forEach(function (btn) {
      btn.classList.toggle('is-expanded', state.adminMenuExpanded);
      btn.setAttribute('aria-expanded', state.adminMenuExpanded ? 'true' : 'false');
    });
    document.querySelectorAll('#desktop-admin-subnav, #mobile-admin-subnav').forEach(function (sub) {
      sub.classList.toggle('d-none', !state.adminMenuExpanded);
    });
  }

  function setRecapMenuExpanded(expanded) {
    state.recapMenuExpanded = Boolean(expanded);
    document.querySelectorAll('#desktop-recap-toggle, #mobile-recap-toggle').forEach(function (btn) {
      btn.classList.toggle('is-expanded', state.recapMenuExpanded);
      btn.setAttribute('aria-expanded', state.recapMenuExpanded ? 'true' : 'false');
    });
    document.querySelectorAll('#desktop-recap-subnav, #mobile-recap-subnav').forEach(function (sub) {
      sub.classList.toggle('d-none', !state.recapMenuExpanded);
    });
  }

  function setUserMenuExpanded(groupKey, expanded) {
    if (!state.userMenuExpanded) state.userMenuExpanded = {};
    state.userMenuExpanded[groupKey] = Boolean(expanded);
    document.querySelectorAll('#desktop-' + groupKey + '-toggle, #mobile-' + groupKey + '-toggle').forEach(function (btn) {
      btn.classList.toggle('is-expanded', state.userMenuExpanded[groupKey]);
      btn.setAttribute('aria-expanded', state.userMenuExpanded[groupKey] ? 'true' : 'false');
    });
    document.querySelectorAll('#desktop-' + groupKey + '-subnav, #mobile-' + groupKey + '-subnav').forEach(function (sub) {
      sub.classList.toggle('d-none', !state.userMenuExpanded[groupKey]);
    });
  }

  function getUserActiveTabForView(viewName) {
    if (viewName === 'attendance') return state.att.tab || 'daily';
    if (viewName === 'grades') return state.grades.tab || 'input';
    if (viewName === 'coaching') return state.coaching.tab || 'cases';
    if (viewName === 'journal') return state.journal.tab || 'daily';
    return '';
  }

  function getUserViewBreadcrumbTitle(viewName) {
    if (viewName === 'attendance') {
      return state.att.tab === 'daily'
        ? 'Absensi & Rekap · Input Absensi'
        : 'Absensi & Rekap · Rekap Harian / Bulanan / Semester / Tahunan';
    }
    if (viewName === 'grades') {
      const gLabels = {
        input: 'Input Nilai',
        recap: 'Rekap Nilai Mapel',
        class_recap: 'Rekap Lintas Mapel Kelas',
      };
      const isPureBk =
        !hasRole('ADMIN') &&
        hasRole('GURU_BK') &&
        !hasAnyRole(['GURU_MAPEL', 'WALI_KELAS']);
      const baseGrades = isPureBk ? 'Rekap Nilai' : 'Entry Nilai Mapel';
      return baseGrades + ' · ' + (gLabels[state.grades.tab] || 'Rekap Lintas Mapel Kelas');
    }
    if (viewName === 'coaching') {
      const cLabels = {
        cases: 'Pelanggaran & Eskalasi',
        positives: 'Catatan Positif',
        achievements: 'Prestasi (Wali Kelas)',
        student_recap: 'Rekap Pembinaan Per Siswa',
      };
      return 'Pembinaan Berjenjang · ' + (cLabels[state.coaching.tab] || 'Pelanggaran & Eskalasi');
    }
    if (viewName === 'journal') {
      const base = hasRole('KEPALA_MADRASAH') ? 'Jurnal Harian Kepala Madrasah' : 'Jurnal Harian Guru';
      return (
        base +
        ' · ' +
        (state.journal.tab === 'recap' ? 'Rekap Bulanan & Cetak Laporan' : 'Input Jurnal Harian')
      );
    }
    return '';
  }

  function syncAdminSidebarHighlight() {
    const isAdmin = hasRole('ADMIN');
    const isMaster = state.currentView === 'master';
    const isRecapView =
      isAdmin && ['attendance', 'grades', 'coaching', 'journal'].includes(state.currentView);

    document.querySelectorAll('#desktop-admin-toggle, #mobile-admin-toggle, #top-admin-toggle').forEach(function (btn) {
      btn.classList.toggle('active-parent', isMaster);
      btn.classList.remove('active');
    });
    document.querySelectorAll('#desktop-recap-toggle, #mobile-recap-toggle, #top-recap-toggle').forEach(function (btn) {
      btn.classList.toggle('active-parent', isRecapView);
      btn.classList.remove('active');
    });
    document.querySelectorAll('#desktop-nav .nav-subitem-btn[data-mtab], #mobile-nav .nav-subitem-btn[data-mtab], #top-layout-nav .nav-subitem-btn[data-mtab]').forEach(function (btn) {
      btn.classList.toggle('active', isMaster && btn.getAttribute('data-mtab') === state.master.tab);
    });
    document.querySelectorAll('#desktop-nav .nav-subitem-btn[data-recap-view], #mobile-nav .nav-subitem-btn[data-recap-view], #top-layout-nav .nav-subitem-btn[data-recap-view]').forEach(function (btn) {
      btn.classList.toggle('active', isRecapView && btn.getAttribute('data-recap-view') === state.currentView);
    });

    // Highlight kepala menu & submenu pengguna (non-admin)
    ['attendance', 'grades', 'coaching', 'journal'].forEach(function (groupKey) {
      const isActiveGroup = !isAdmin && state.currentView === groupKey;
      document.querySelectorAll('[data-group-toggle="' + groupKey + '"]').forEach(function (btn) {
        btn.classList.toggle('active-parent', isActiveGroup);
        btn.classList.remove('active');
      });
    });
    const activeUserTab = getUserActiveTabForView(state.currentView);
    document.querySelectorAll('[data-user-view][data-user-tab]').forEach(function (btn) {
      const isMatch =
        !isAdmin &&
        btn.getAttribute('data-user-view') === state.currentView &&
        btn.getAttribute('data-user-tab') === activeUserTab;
      btn.classList.toggle('active', isMatch);
    });

    const titleEl = document.getElementById('topbar-title');
    if (titleEl) {
      if (isMaster) {
        titleEl.textContent = 'Panel Administrasi · ' + (MASTER_TAB_LABELS[state.master.tab] || 'Siswa');
      } else if (!isAdmin && ['attendance', 'grades', 'coaching', 'journal'].includes(state.currentView)) {
        titleEl.textContent = getUserViewBreadcrumbTitle(state.currentView);
      }
    }
  }

  function switchView(viewName) {
    const isAdmin = hasRole('ADMIN');
    if ((viewName === 'master' || viewName === 'settings' || viewName === 'admin-profile') && !isAdmin) {
      showToast('Menu ini hanya dapat diakses oleh Administrator.', 'danger');
      viewName = 'dashboard';
    }
    if (viewName === 'grades' && !isAdmin && !hasAnyRole(['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK'])) {
      showToast('Kepala Madrasah tidak mengajar di kelas dan tidak mengakses menu Nilai Siswa.', 'warning');
      viewName = 'dashboard';
    }
    if (viewName === 'journal' && !isAdmin && !hasAnyRole(['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH'])) {
      showToast('Menu Jurnal Harian khusus untuk Guru Mapel, Guru BK, Kepala Madrasah, dan rekap Administrator.', 'warning');
      viewName = 'dashboard';
    }
    state.currentView = viewName;
    if (viewName === 'master') {
      setAdminMenuExpanded(true);
    }
    if (isAdmin && ['attendance', 'grades', 'coaching', 'journal'].includes(viewName)) {
      setRecapMenuExpanded(true);
    }
    if (!isAdmin && ['attendance', 'grades', 'coaching', 'journal'].includes(viewName)) {
      setUserMenuExpanded(viewName, true);
    }
    document.querySelectorAll('.nav-item-btn').forEach(function (btn) {
      const isToggle =
        btn.hasAttribute('data-group-toggle') ||
        btn.id === 'desktop-admin-toggle' ||
        btn.id === 'mobile-admin-toggle' ||
        btn.id === 'top-admin-toggle' ||
        btn.id === 'desktop-recap-toggle' ||
        btn.id === 'mobile-recap-toggle' ||
        btn.id === 'top-recap-toggle';
      if (isToggle) {
        btn.classList.remove('active');
      } else {
        btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
      }
    });
    const titles = {
      dashboard: isAdmin ? 'Beranda Administrator · MAN 1 Gunungkidul' : 'Beranda Eksekutif · MAN 1 Gunungkidul',
      attendance: isAdmin
        ? 'Rekapitulasi Absensi Siswa (Pratinjau & Cetak)'
        : getUserViewBreadcrumbTitle('attendance'),
      grades: isAdmin
        ? 'Rekapitulasi Nilai Siswa (Pratinjau & Cetak)'
        : getUserViewBreadcrumbTitle('grades'),
      coaching: isAdmin
        ? 'Rekapitulasi Pembinaan Berjenjang, Catatan Positif & Prestasi'
        : getUserViewBreadcrumbTitle('coaching'),
      journal: isAdmin
        ? 'Rekapitulasi Jurnal Harian Guru & Kepala Madrasah'
        : getUserViewBreadcrumbTitle('journal'),
      master: 'Panel Administrasi · ' + (MASTER_TAB_LABELS[state.master.tab] || 'Siswa'),
      settings: 'Pengaturan Aplikasi, Logo & Favicon',
      'admin-profile': 'Profil Administrator & Manajemen Akun Admin',
    };
    document.getElementById('topbar-title').textContent = titles[viewName] || 'SIGAP MANSAGEKA';
    syncAdminSidebarHighlight();
    renderCurrentView();
  }

  async function renderCurrentView() {
    const container = document.getElementById('view-container');
    container.classList.remove('view-reveal');
    container.innerHTML =
      '<div class="surface-card p-5 text-center text-secondary small"><div class="spinner-border spinner-border-sm text-success me-2"></div>Memuat data...</div>';
    try {
      if (state.currentView === 'dashboard') await renderDashboard(container);
      else if (state.currentView === 'attendance') await renderAttendance(container);
      else if (state.currentView === 'grades') await renderGrades(container);
      else if (state.currentView === 'coaching') await renderCoaching(container);
      else if (state.currentView === 'journal') await renderJournal(container);
      else if (state.currentView === 'master') await renderMaster(container);
      else if (state.currentView === 'settings') await renderSettings(container);
      else if (state.currentView === 'admin-profile') await renderAdminProfile(container);
      void container.offsetWidth;
      container.classList.add('view-reveal');
    } catch (err) {
      container.innerHTML = '<div class="alert alert-danger small">' + esc(err.message) + '</div>';
    }
  }

  // ===========================================================================
  // VIEW 1: BERANDA EKSEKUTIF
  // ===========================================================================
  function getTimeGreeting() {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }

  function formatDashboardTodayLabel() {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch (_e) {
      return todayISO();
    }
  }

  function buildWelcomeStrip(settingsObj) {
    const userName = (state.user && state.user.full_name) || 'Pengguna';
    const rolesText = formatRoles((state.user && state.user.roles) || []);
    const ta = (settingsObj && settingsObj.active_academic_year) || state.settings.active_academic_year || '2026/2027';
    const sem = (settingsObj && settingsObj.active_semester) || state.settings.active_semester || 'Genap';
    return (
      '<div class="dash-welcome-strip">' +
      '  <div>' +
      '    <div class="dash-welcome-kicker">' + esc(getTimeGreeting()) + '</div>' +
      '    <h2 class="dash-welcome-title">' + esc(userName) + '</h2>' +
      '    <div class="dash-welcome-meta">' + esc(rolesText) + ' · Tahun Ajaran ' + esc(ta) + ' · Semester ' + esc(sem) + '</div>' +
      '  </div>' +
      '  <div class="dash-welcome-date">' +
      '    <div class="fw-semibold text-body">' + esc(formatDashboardTodayLabel()) + '</div>' +
      '    <div class="small">MAN 1 Gunungkidul</div>' +
      '  </div>' +
      '</div>'
    );
  }

  async function renderDashboard(container) {
    const data = await api.request('/dashboard');
    const k = data.kpis;
    const sc = data.stageCounts || {};
    const trendSvg = buildTrendSvg(data.attendanceTrend || []);
    const welcomeHtml = buildWelcomeStrip(data.settings);

    if (hasRole('ADMIN')) {
      const countX = state.classes.filter((c) => c.grade_level === 'X').length;
      const countXI = state.classes.filter((c) => c.grade_level === 'XI').length;
      const countXII = state.classes.filter((c) => c.grade_level === 'XII').length;
      const classSummaryRows = state.classes.length
        ? state.classes
            .slice(0, 18)
            .map(function (c) {
              const fase = c.curriculum_phase || getKurikulumPhaseLabel(c.grade_level);
              return (
                '<tr>' +
                '<td class="fw-bold font-mono">' + esc(c.name) + '</td>' +
                '<td><span class="small fw-semibold">Kelas ' + esc(c.grade_level) + '</span> · <span class="small text-success font-mono">' + esc(fase) + '</span></td>' +
                '<td class="small">' + esc(c.major_program || getDefaultProgramForGrade(c.grade_level)) + '</td>' +
                '<td class="small">' + esc(c.homeroom_teacher_name || 'Belum Ditugaskan') + '</td>' +
                '<td class="text-end font-mono">' + esc(c.student_count || 0) + ' siswa</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada data rombongan belajar.</td></tr>';

      container.innerHTML =
        welcomeHtml +
        '<div class="row g-3 mb-4">' +
        '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Siswa Aktif</div><span class="kpi-icon-box"><i class="bi bi-people"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.totalStudents) + '</div><div class="kpi-foot">TA ' + esc(data.settings.active_academic_year) + ' · ' + esc(data.settings.active_semester) + '</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Rombel Kurikulum Merdeka</div><span class="kpi-icon-box"><i class="bi bi-building"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.totalClasses) + '</div><div class="kpi-foot">X (' + esc(countX) + ') · XI (' + esc(countXI) + ') · XII (' + esc(countXII) + ')</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Mata Pelajaran &amp; Jadwal</div><span class="kpi-icon-box"><i class="bi bi-calendar-week"></i></span></div><div class="kpi-value tabular-nums">' + esc(state.subjects.length) + '</div><div class="kpi-foot">' + esc(state.assignments.length) + ' jadwal mengajar aktif</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Kehadiran Siswa Hari Ini</div><span class="kpi-icon-box"><i class="bi bi-check2-circle"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.attendanceRateToday) + '%</div><div class="kpi-foot">Rekap harian madrasah</div></div></div>' +
        '</div>' +
        '<div class="row g-3 mb-4">' +
        '  <div class="col-lg-7"><div class="surface-card p-4 h-100 d-flex flex-column justify-content-between"><div><h2 class="h6 fw-bold mb-1">Tren Kehadiran 7 Hari Terakhir</h2><div class="small text-secondary mb-3">Hadir (Aksen Utama) · Izin/Sakit (Biru) · Alpa (Merah)</div></div><div class="my-auto">' + trendSvg + '</div></div></div>' +
        '  <div class="col-lg-5"><div class="surface-card p-4 h-100">' +
        '    <h2 class="h6 fw-bold mb-1">Tata Kelola Administrator</h2>' +
        '    <p class="small text-secondary mb-3">Akses cepat pengelolaan data induk, rombel, jadwal, serta konfigurasi madrasah.</p>' +
        '    <div class="dash-action-grid">' +
        '      <button type="button" class="dash-action-btn btn-admin-jump" data-mtab="students"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-person-lines-fill"></i></span><span>Data Induk Siswa</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn btn-admin-jump" data-mtab="promotions"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-mortarboard"></i></span><span>Kenaikan Kelas &amp; Alumni</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn btn-admin-jump" data-mtab="users"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-people"></i></span><span>Kelola User GTK &amp; Reset Sandi</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn btn-admin-jump" data-mtab="classes"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-building"></i></span><span>Kelola Rombel Kurikulum Merdeka</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn btn-admin-jump" data-mtab="journal-categories"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-list-check"></i></span><span>Kelola Jenis Kegiatan Jurnal</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn" id="btn-dash-settings"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-gear"></i></span><span>Pengaturan Aplikasi, Logo &amp; Favicon</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '      <button type="button" class="dash-action-btn" id="btn-dash-admin-profile"><span class="d-flex align-items-center gap-2"><span class="dash-action-icon"><i class="bi bi-person-badge"></i></span><span>Profil Administrator Independen</span></span><i class="bi bi-chevron-right small text-secondary"></i></button>' +
        '    </div>' +
        '    <div class="border-top pt-3 mt-3">' +
        '      <div class="small fw-semibold text-secondary mb-2">Pusat Rekapitulasi, Pratinjau &amp; Cetak</div>' +
        '      <div class="row g-2">' +
        '        <div class="col-6"><button type="button" class="dash-recap-btn btn-admin-recap-jump" data-rview="attendance"><i class="bi bi-calendar2-check"></i><span>Rekap Absensi</span></button></div>' +
        '        <div class="col-6"><button type="button" class="dash-recap-btn btn-admin-recap-jump" data-rview="grades"><i class="bi bi-journal-check"></i><span>Rekap Nilai</span></button></div>' +
        '        <div class="col-6"><button type="button" class="dash-recap-btn btn-admin-recap-jump" data-rview="journal"><i class="bi bi-journal-richtext"></i><span>Rekap Jurnal</span></button></div>' +
        '        <div class="col-6"><button type="button" class="dash-recap-btn btn-admin-recap-jump" data-rview="coaching"><i class="bi bi-diagram-3"></i><span>Rekap Pembinaan</span></button></div>' +
        '      </div>' +
        '    </div>' +
        '  </div></div>' +
        '</div>' +
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 px-4 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2"><h2 class="h6 fw-bold mb-0">Rombongan Belajar Aktif (Kurikulum Merdeka)</h2><button type="button" class="btn btn-sm btn-light border btn-admin-jump" data-mtab="classes">Buka Panel Administrasi</button></div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Kelas</th><th>Tingkat &amp; Fase</th><th>Program Pilihan</th><th>Wali Kelas</th><th class="text-end">Jumlah Siswa</th></tr></thead><tbody>' + classSummaryRows + '</tbody></table></div>' +
        '</div>';

      container.querySelectorAll('.btn-admin-jump').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.master.tab = btn.getAttribute('data-mtab') || 'students';
          switchView('master');
        });
      });
      container.querySelectorAll('.btn-admin-recap-jump').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const targetView = btn.getAttribute('data-rview');
          if (targetView) switchView(targetView);
        });
      });
      const dashSettingsBtn = document.getElementById('btn-dash-settings');
      if (dashSettingsBtn) {
        dashSettingsBtn.addEventListener('click', function () {
          switchView('settings');
        });
      }
      const adminProfBtn = document.getElementById('btn-dash-admin-profile');
      if (adminProfBtn) {
        adminProfBtn.addEventListener('click', function () {
          switchView('admin-profile');
        });
      }
      return;
    }

    const queueRows = (data.priorityQueue || []).length
      ? data.priorityQueue
          .map(function (c) {
            const sevCls = c.severity === 'BERAT' ? 'mark-danger' : c.severity === 'SEDANG' ? 'mark-warning' : 'mark-info';
            const canHandleDash = canHandleCoachingCase(c);
            const dashAction = canHandleDash
              ? '<button type="button" class="btn btn-sm btn-emerald btn-dash-handle" data-id="' + c.id + '">Tangani</button>'
              : '<span class="small text-secondary">' + esc(getCoachingLockMessage(c)) + '</span>';
            return (
              '<tr>' +
              '<td><div class="fw-semibold">' + esc(c.student_name) + '</div><div class="small text-secondary">NIS ' + esc(c.nis) + ' · Kelas ' + esc(c.class_name) + '</div></td>' +
              '<td><span class="status-mark ' + sevCls + '">' + esc(c.severity) + '</span> ' + esc(c.manual_criteria) + '</td>' +
              '<td><span class="status-mark mark-neutral">' + esc(STAGE_LABELS[c.current_stage] || c.current_stage) + '</span></td>' +
              '<td class="font-mono small">Mapel ' + esc(c.mapel_count) + '/3 · Wali ' + esc(c.walikelas_count) + '/3 · BK ' + esc(c.bk_count) + '/3</td>' +
              '<td class="text-end">' + dashAction + '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada kasus pelanggaran aktif.</td></tr>';

    const stageItems = [
      { label: 'Tahap 1 · Guru Mapel (Maks 3x)', count: Number(sc.GURU_MAPEL || 0), tone: '' },
      { label: 'Tahap 2 · Wali Kelas (Maks 3x)', count: Number(sc.WALI_KELAS || 0), tone: '' },
      { label: 'Tahap 3 · Guru BK (Maks 3x)', count: Number(sc.GURU_BK || 0), tone: '' },
      { label: 'Tahap 4 · Kepala Madrasah', count: Number(sc.KEPALA_MADRASAH || 0), tone: '' },
      { label: 'Selesai Ditangani', count: Number(sc.SELESAI || 0), tone: 'text-success' },
    ];
    const stageTotal = Math.max(
      1,
      stageItems.reduce(function (acc, item) {
        return acc + item.count;
      }, 0)
    );
    const stageRowsHtml = stageItems
      .map(function (item) {
        const pct = item.count > 0 ? Math.max(6, Math.round((item.count / stageTotal) * 100)) : 0;
        return (
          '<div class="stage-progress-row">' +
          '  <div class="d-flex justify-content-between align-items-center small">' +
          '    <span>' + esc(item.label) + '</span>' +
          '    <strong class="font-mono ' + item.tone + '">' + esc(item.count) + '</strong>' +
          '  </div>' +
          '  <div class="stage-progress-track"><div class="stage-progress-fill" style="width:' + pct + '%"></div></div>' +
          '</div>'
        );
      })
      .join('');

    container.innerHTML =
      welcomeHtml +
      '<div class="row g-3 mb-4">' +
      '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Siswa Aktif</div><span class="kpi-icon-box"><i class="bi bi-people"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.totalStudents) + '</div><div class="kpi-foot">' + esc(k.totalClasses) + ' rombongan belajar</div></div></div>' +
      '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Kehadiran Hari Ini</div><span class="kpi-icon-box"><i class="bi bi-check2-circle"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.attendanceRateToday) + '%</div><div class="kpi-foot">TA ' + esc(data.settings.active_academic_year) + ' · ' + esc(data.settings.active_semester) + '</div></div></div>' +
      '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Kasus Pembinaan Aktif</div><span class="kpi-icon-box"><i class="bi bi-shield-check"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.activeCasesCount) + '</div><div class="kpi-foot">Dalam alur eskalasi berjenjang</div></div></div>' +
      '  <div class="col-6 col-xl-3"><div class="kpi-card"><div class="kpi-card-top"><div class="kpi-label">Prestasi &amp; Catatan Positif</div><span class="kpi-icon-box"><i class="bi bi-award"></i></span></div><div class="kpi-value tabular-nums">' + esc(k.achievementsCount + k.positiveCount) + '</div><div class="kpi-foot">' + esc(k.achievementsCount) + ' prestasi · ' + esc(k.positiveCount) + ' catatan positif</div></div></div>' +
      '</div>' +
      '<div class="row g-3 mb-4">' +
      '  <div class="col-lg-7"><div class="surface-card p-4 h-100 d-flex flex-column justify-content-between"><div><h2 class="h6 fw-bold mb-1">Tren Kehadiran 7 Hari Terakhir</h2><div class="small text-secondary mb-3">Hadir (Aksen Utama) · Izin/Sakit (Biru) · Alpa (Merah)</div></div><div class="my-auto">' + trendSvg + '</div></div></div>' +
      '  <div class="col-lg-5"><div class="surface-card p-4 h-100"><h2 class="h6 fw-bold mb-2">Sebaran Tahap Pembinaan Berjenjang</h2>' + stageRowsHtml + '</div></div>' +
      '</div>' +
      '<div class="surface-card overflow-hidden">' +
      '  <div class="p-3 px-4 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2"><h2 class="h6 fw-bold mb-0">Antrean Kasus Pelanggaran Aktif</h2><button type="button" class="btn btn-sm btn-light border" id="btn-dash-all-cases">Buka Modul Pembinaan</button></div>' +
      '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Siswa</th><th>Kriteria Pelanggaran</th><th>Tahap Saat Ini</th><th>Hitungan Penanganan</th><th class="text-end">Aksi</th></tr></thead><tbody>' + queueRows + '</tbody></table></div>' +
      '</div>';

    document.getElementById('btn-dash-all-cases').addEventListener('click', function () {
      switchView('coaching');
    });

    const queue = data.priorityQueue || [];
    container.querySelectorAll('.btn-dash-handle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const cid = Number(btn.getAttribute('data-id'));
        const item = queue.find(function (x) {
          return x.id === cid;
        });
        if (item) openHandleCaseModal(item);
      });
    });
  }

  function buildTrendSvg(trend) {
    const maxVal = Math.max(
      10,
      trend.reduce(function (m, t) {
        return Math.max(m, t.hadir + t.izin_sakit + t.alpa);
      }, 0)
    );
    const w = 560;
    const h = 196;
    const padT = 20;
    const padB = 28;
    const plotH = h - padT - padB;
    const colW = w / Math.max(1, trend.length);
    const baseY = h - padB;
    const gridLines = [0.25, 0.5, 0.75, 1]
      .map(function (ratio) {
        const gy = (baseY - plotH * ratio).toFixed(1);
        return '<line x1="0" y1="' + gy + '" x2="' + w + '" y2="' + gy + '" stroke="var(--border-subtle)" stroke-dasharray="3 4"/>';
      })
      .join('');
    let rects = '';
    trend.forEach(function (t, i) {
      const cx = i * colW + colW / 2;
      const bw = 30;
      const x = cx - bw / 2;
      const total = t.hadir + t.izin_sakit + t.alpa;
      const hh = (t.hadir / maxVal) * plotH;
      const hi = (t.izin_sakit / maxVal) * plotH;
      const ha = (t.alpa / maxVal) * plotH;
      const yh = baseY - hh;
      const yi = yh - hi;
      const ya = yi - ha;
      if (hh > 0) {
        rects += '<rect x="' + x.toFixed(1) + '" y="' + yh.toFixed(1) + '" width="' + bw + '" height="' + hh.toFixed(1) + '" fill="var(--accent-emerald)" rx="4"/>';
      }
      if (hi > 0) {
        rects += '<rect x="' + x.toFixed(1) + '" y="' + yi.toFixed(1) + '" width="' + bw + '" height="' + hi.toFixed(1) + '" fill="#0284c7" rx="3"/>';
      }
      if (ha > 0) {
        rects += '<rect x="' + x.toFixed(1) + '" y="' + ya.toFixed(1) + '" width="' + bw + '" height="' + ha.toFixed(1) + '" fill="#dc2626" rx="3"/>';
      }
      if (total > 0) {
        rects +=
          '<text x="' + cx.toFixed(1) + '" y="' + Math.max(12, ya - 5).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-secondary)" font-family="JetBrains Mono, monospace">' +
          esc(total) +
          '</text>';
      }
      rects +=
        '<text x="' + cx.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle" font-size="10.5" fill="var(--text-secondary)" font-family="JetBrains Mono, monospace">' +
        esc(t.date.slice(8, 10) + '/' + t.date.slice(5, 7)) +
        '</text>';
    });
    return (
      '<svg viewBox="0 0 ' + w + ' ' + h + '" class="w-100" style="max-height:210px;">' +
      gridLines +
      '<line x1="0" y1="' + baseY + '" x2="' + w + '" y2="' + baseY + '" stroke="var(--border-strong)"/>' +
      rects +
      '</svg>'
    );
  }

  // ===========================================================================
  // VIEW 2: ABSENSI (WALI KELAS, GURU MAPEL AUTO PERTEMUAN, REKAPITULASI)
  // ===========================================================================
  function computeAttendanceSummary(rows) {
    const counts = { HADIR: 0, IZIN: 0, SAKIT: 0, ALPA: 0 };
    (rows || []).forEach(function (r) {
      if (counts[r.status] !== undefined) counts[r.status]++;
    });
    return { ...counts, total: (rows || []).length };
  }

  function isWeekendDate(dateStr) {
    const day = getClientDayIndex(dateStr);
    return day !== null && (day === 0 || day === 6);
  }

  function updateAttendanceSummaryBanner(container) {
    const box = container.querySelector('#att-live-summary');
    if (!box) return;
    const c = computeAttendanceSummary(state.att.rows);
    box.innerHTML =
      '<span>Total: <strong class="font-mono">' + c.total + '</strong></span>' +
      '<span class="text-success">Hadir: <strong class="font-mono">' + c.HADIR + '</strong></span>' +
      '<span class="text-primary">Izin: <strong class="font-mono">' + c.IZIN + '</strong></span>' +
      '<span class="text-warning-emphasis">Sakit: <strong class="font-mono">' + c.SAKIT + '</strong></span>' +
      '<span class="text-danger">Alpa: <strong class="font-mono">' + c.ALPA + '</strong></span>';
  }

  async function renderAttendance(container) {
    const canWaliInput = hasRole('WALI_KELAS');
    const canMapelInput = hasRole('GURU_MAPEL');
    const canInputDailyAtt = canWaliInput || canMapelInput;

    if (!canInputDailyAtt) {
      state.att.tab = 'recap';
      if (!['HARIAN', 'BULANAN', 'SEMESTER', 'TAHUNAN'].includes(state.att.recapPeriod)) {
        state.att.recapPeriod = 'HARIAN';
      }
    }
    if (state.att.scope === 'WALI_KELAS' && !canWaliInput && canMapelInput) {
      state.att.scope = 'GURU_MAPEL';
    } else if (state.att.scope === 'GURU_MAPEL' && !canMapelInput && canWaliInput) {
      state.att.scope = 'WALI_KELAS';
    } else if (state.att.scope !== 'WALI_KELAS' && state.att.scope !== 'GURU_MAPEL') {
      state.att.scope = canWaliInput ? 'WALI_KELAS' : 'GURU_MAPEL';
    }
    if (state.att.recapScope === 'GURU_PIKET') {
      state.att.recapScope = 'ALL';
    }

    const isDaily = canInputDailyAtt && state.att.tab === 'daily';
    const myHomeroomClasses = state.user
      ? state.classes.filter((c) => Number(c.homeroom_teacher_id) === Number(state.user.id))
      : [];
    const myAssignments = state.user
      ? state.assignments.filter((a) => Number(a.teacher_id) === Number(state.user.id))
      : [];

    if (isDaily && state.att.scope === 'WALI_KELAS') {
      if (myHomeroomClasses.length > 0 && !myHomeroomClasses.some((c) => String(c.id) === String(state.att.classId))) {
        state.att.classId = String(myHomeroomClasses[0].id);
      } else if (myHomeroomClasses.length === 0) {
        state.att.classId = '';
      }
    }
    if (isDaily && state.att.scope === 'GURU_MAPEL') {
      if (myAssignments.length > 0 && !myAssignments.some((a) => String(a.id) === String(state.att.assignmentId))) {
        const todayMatch = myAssignments.find((a) => doesClientDateMatchSchedule(state.att.date, a.day_of_week).valid);
        state.att.assignmentId = String((todayMatch || myAssignments[0]).id);
      } else if (myAssignments.length === 0) {
        state.att.assignmentId = '';
      }
    }

    const attScopeInfo = getUserClassScopeInfo();
    const waliRecapClassIdSet = new Set();
    if (!attScopeInfo.all) {
      if (hasRole('WALI_KELAS')) {
        attScopeInfo.homeroomClassIds.forEach(function (cid) {
          waliRecapClassIdSet.add(cid);
        });
      }
      if (hasRole('GURU_BK')) {
        attScopeInfo.bkClassIds.forEach(function (cid) {
          waliRecapClassIdSet.add(cid);
        });
      }
    }
    const canViewWaliAttRecap = attScopeInfo.all || waliRecapClassIdSet.size > 0;
    if (!canViewWaliAttRecap) {
      state.att.recapScope = 'GURU_MAPEL';
    }

    const recapAllowedClasses = attScopeInfo.all
      ? state.classes
      : state.att.recapScope === 'WALI_KELAS'
        ? state.classes.filter((c) => waliRecapClassIdSet.has(Number(c.id)))
        : state.classes.filter((c) => attScopeInfo.classIds.has(Number(c.id)));
    if (
      state.att.recapClassId &&
      !recapAllowedClasses.some((c) => String(c.id) === String(state.att.recapClassId))
    ) {
      state.att.recapClassId = '';
    }

    const recapClassOpts = recapAllowedClasses
      .map(function (c) {
        const isOwn = state.user && Number(c.homeroom_teacher_id) === Number(state.user.id);
        return (
          '<option value="' +
          c.id +
          '"' +
          (String(c.id) === String(state.att.recapClassId) ? ' selected' : '') +
          '>Kelas ' +
          esc(c.name) +
          (isOwn ? ' (Perwalian Anda)' : '') +
          '</option>'
        );
      })
      .join('');

    const waliClassOpts = myHomeroomClasses.length
      ? myHomeroomClasses
          .map(function (c) {
            return (
              '<option value="' +
              c.id +
              '"' +
              (String(c.id) === String(state.att.classId) ? ' selected' : '') +
              '>Kelas ' +
              esc(c.name) +
              ' (Perwalian Anda)</option>'
            );
          })
          .join('')
      : '<option value="">Belum ada kelas perwalian atas nama Anda</option>';

    let contentHtml = '';

    if (isDaily) {
      const attSemester = state.att.semester || state.settings.active_semester || 'GANJIL';
      state.att.semester = attSemester;
      const attAcademicYear = state.settings.active_academic_year || '2026/2027';
      const attSemLabel = attSemester === 'GENAP' ? 'Semester Genap' : 'Semester Ganjil';
      state.att.nextMeetingNumber = 1;
      let activeAssign = null;
      if (state.att.scope === 'GURU_MAPEL') {
        if (state.att.assignmentId) {
          const sRes = await api.request(
            '/attendance/sessions?assignmentId=' +
              encodeURIComponent(state.att.assignmentId) +
              '&semester=' +
              encodeURIComponent(attSemester) +
              '&academicYear=' +
              encodeURIComponent(attAcademicYear)
          );
          state.att.sessions = sRes.sessions || [];
          state.att.nextMeetingNumber = sRes.nextMeetingNumber || state.att.sessions.length + 1;
          activeAssign = sRes.assignment || myAssignments.find((a) => String(a.id) === String(state.att.assignmentId)) || null;
          if (state.att.sessions.length > 0 && !state.att.sessions.some((s) => String(s.id) === String(state.att.sessionId))) {
            state.att.sessionId = String(state.att.sessions[0].id);
          } else if (state.att.sessions.length === 0) {
            state.att.sessionId = '';
          }
          if (activeAssign) state.att.classId = String(activeAssign.class_id);
        } else {
          state.att.sessions = [];
          state.att.sessionId = '';
        }
      }

      if (
        (state.att.scope === 'WALI_KELAS' && state.att.classId && myHomeroomClasses.length > 0) ||
        (state.att.scope === 'GURU_MAPEL' && state.att.sessionId)
      ) {
        const q =
          'scope=' +
          encodeURIComponent(state.att.scope) +
          '&classId=' +
          encodeURIComponent(state.att.classId) +
          '&date=' +
          encodeURIComponent(state.att.date) +
          (state.att.scope === 'GURU_MAPEL' ? '&sessionId=' + encodeURIComponent(state.att.sessionId) : '');
        const res = await api.request('/attendance?' + q);
        state.att.rows = res.records || [];
      } else {
        state.att.rows = [];
      }

      const assignOpts = myAssignments.length
        ? myAssignments
            .map(function (a) {
              return (
                '<option value="' +
                a.id +
                '"' +
                (String(a.id) === String(state.att.assignmentId) ? ' selected' : '') +
                '>' +
                esc(a.subject_name) +
                ' · ' +
                esc(a.class_name) +
                ' [' +
                esc(a.day_of_week) +
                ']</option>'
              );
            })
            .join('')
        : '<option value="">Belum ada jadwal mengajar atas nama Anda</option>';

      const sessOpts = state.att.sessions.length
        ? state.att.sessions
            .map(function (s) {
              return (
                '<option value="' +
                s.id +
                '"' +
                (String(s.id) === String(state.att.sessionId) ? ' selected' : '') +
                '>Pertemuan ke-' +
                esc(s.meeting_number) +
                ' (' +
                esc(s.session_date) +
                (s.topic ? ' · ' + esc(s.topic) : '') +
                ')</option>'
              );
            })
            .join('')
        : '<option value="">Belum ada pertemuan (' + esc(attSemLabel) + ') — klik + Pertemuan ke-1</option>';

      const attSemSelectHtml =
        '<select id="att-semester" class="form-select form-select-sm" style="width:auto;" title="Pilih Semester">' +
        '  <option value="GANJIL"' + (attSemester === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option>' +
        '  <option value="GENAP"' + (attSemester === 'GENAP' ? ' selected' : '') + '>Semester Genap</option>' +
        '</select>';

      const activeClassObj = state.classes.find((c) => String(c.id) === String(state.att.classId));
      const isOwnHomeroom = Boolean(
        activeClassObj && state.user && Number(activeClassObj.homeroom_teacher_id) === Number(state.user.id)
      );
      const weekendBlocked = state.att.scope === 'WALI_KELAS' && isWeekendDate(state.att.date);

      const newSessDayCheck = activeAssign
        ? doesClientDateMatchSchedule(state.att.date, activeAssign.day_of_week)
        : { valid: false, dayName: '', reason: 'Jadwal mengajar tidak ditemukan.' };
      const activeSessObj = state.att.sessions.find((s) => String(s.id) === String(state.att.sessionId)) || null;
      const activeSessDayCheck =
        activeAssign && activeSessObj
          ? doesClientDateMatchSchedule(activeSessObj.session_date, activeAssign.day_of_week)
          : { valid: false, dayName: '', reason: '' };

      const canCreateSession = Boolean(
        canMapelInput &&
          myAssignments.length > 0 &&
          activeAssign &&
          state.user &&
          Number(activeAssign.teacher_id) === Number(state.user.id) &&
          newSessDayCheck.valid
      );

      const canWriteAtt =
        state.att.scope === 'WALI_KELAS'
          ? canWaliInput && isOwnHomeroom && !weekendBlocked && state.att.rows.length > 0
          : canMapelInput &&
            Boolean(activeAssign) &&
            Boolean(activeSessObj) &&
            state.user &&
            Number(activeAssign.teacher_id) === Number(state.user.id) &&
            activeSessDayCheck.valid &&
            state.att.rows.length > 0;

      const rowsHtml = state.att.rows.length
        ? state.att.rows
            .map(function (r, idx) {
              const statuses = [
                { key: 'HADIR', short: 'H' },
                { key: 'IZIN', short: 'I' },
                { key: 'SAKIT', short: 'S' },
                { key: 'ALPA', short: 'A' },
              ];
              const btns = statuses
                .map(function (s) {
                  return (
                    '<button type="button" class="att-choice-btn' +
                    (r.status === s.key ? ' active-' + s.key : '') +
                    '" data-sid="' +
                    r.student_id +
                    '" data-st="' +
                    s.key +
                    '"' +
                    (canWriteAtt ? '' : ' disabled') +
                    '>' +
                    s.short +
                    '</button>'
                  );
                })
                .join('');
              return (
                '<tr>' +
                '<td class="font-mono text-secondary">' + esc(idx + 1) + '</td>' +
                '<td class="font-mono">' + esc(r.nis) + '</td>' +
                '<td class="fw-semibold">' + esc(r.full_name) + '</td>' +
                '<td><div class="att-choice-group">' + btns + '</div></td>' +
                '<td><input type="text" class="form-control form-control-sm att-ket" data-sid="' + r.student_id + '" value="' + esc(r.keterangan || '') + '" placeholder="Keterangan..."' + (canWriteAtt ? '' : ' disabled') + ' /></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">' +
          (state.att.scope === 'WALI_KELAS' && myHomeroomClasses.length === 0
            ? 'Anda belum ditetapkan sebagai Wali Kelas pada rombel manapun. Hubungi Administrator melalui Panel Administrasi → Kelas.'
            : state.att.scope === 'GURU_MAPEL' && myAssignments.length === 0
              ? 'Belum ada jadwal mata pelajaran yang ditugaskan atas nama Anda. Hubungi Administrator melalui Panel Administrasi → Mapel &amp; Jadwal.'
              : state.att.scope === 'GURU_MAPEL'
                ? 'Belum ada pertemuan untuk jadwal ini pada <strong>' +
                  esc(attSemLabel) +
                  ' (TA ' +
                  esc(attAcademicYear) +
                  ')</strong>. Pilih tanggal sesuai jadwal (' +
                  esc(activeAssign ? activeAssign.day_of_week : '-') +
                  ') lalu klik <strong>+ Pertemuan ke-' +
                  esc(state.att.nextMeetingNumber) +
                  '</strong>.'
                : 'Pilih kelas perwalian terlebih dahulu.') +
          '</td></tr>';

      const controlsHtml =
        state.att.scope === 'GURU_MAPEL'
          ? '<div class="d-flex flex-wrap align-items-center gap-2">' +
            '  ' + attSemSelectHtml +
            '  <select id="att-assign" class="form-select form-select-sm" style="width:auto;">' + assignOpts + '</select>' +
            '  <select id="att-session" class="form-select form-select-sm font-mono" style="width:auto;">' + sessOpts + '</select>' +
            (activeAssign
              ? '<input type="date" id="att-date" class="form-control form-control-sm font-mono" style="width:auto;" value="' + esc(state.att.date) + '" title="Tanggal pertemuan baru" />' +
                '<input type="text" id="att-topic" class="form-control form-control-sm" style="width:180px;" placeholder="Materi pertemuan ke-' + esc(state.att.nextMeetingNumber) + '..." />' +
                '<button type="button" id="btn-new-session" class="btn btn-sm btn-light border"' +
                (canCreateSession ? '' : ' disabled title="Tanggal harus sesuai hari jadwal mengajar"') +
                '>+ Pertemuan ke-' + esc(state.att.nextMeetingNumber) + '</button>'
              : '') +
            '</div>'
          : '<div class="d-flex flex-wrap align-items-center gap-2">' +
            '  ' + attSemSelectHtml +
            '  <select id="att-class" class="form-select form-select-sm" style="width:auto;">' + waliClassOpts + '</select>' +
            '  <input type="date" id="att-date" class="form-control form-control-sm font-mono" style="width:auto;" value="' + esc(state.att.date) + '" />' +
            '  <span class="small text-secondary">' +
            (activeClassObj
              ? 'Wali Kelas: <strong>' + esc(activeClassObj.homeroom_teacher_name || state.user.full_name) + '</strong> · '
              : '') +
            'Senin–Jumat (Setiap Hari)</span>' +
            '</div>';

      let infoBannerHtml = '';
      if (state.att.scope === 'WALI_KELAS') {
        if (myHomeroomClasses.length === 0) {
          infoBannerHtml =
            '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-exclamation-triangle me-1"></i>Anda memiliki peran Wali Kelas, tetapi belum ditetapkan ke kelas manapun.</div>';
        } else if (weekendBlocked) {
          infoBannerHtml =
            '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-exclamation-triangle me-1"></i>Tanggal ' +
            esc(state.att.date) +
            ' adalah hari Sabtu/Minggu. Absensi Wali Kelas hanya berlaku hari Senin hingga Jumat.</div>';
        } else if (activeClassObj) {
          infoBannerHtml =
            '<div class="px-3 py-2 bg-light border-bottom small text-secondary"><i class="bi bi-check-circle text-success me-1"></i>Anda bertugas melakukan absensi harian siswa di kelas perwalian Anda: <strong>Kelas ' +
            esc(activeClassObj.name) +
            '</strong> (' +
            esc(getClientDayName(state.att.date)) +
            ', ' +
            esc(state.att.date) +
            ' · <strong>' +
            esc(attSemLabel) +
            ' TA ' +
            esc(attAcademicYear) +
            '</strong>).</div>';
        }
      } else if (activeAssign) {
        const mismatchWarning = !newSessDayCheck.valid
          ? '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-calendar-x me-1"></i>' +
            esc(newSessDayCheck.reason) +
            ' Tombol tambah pertemuan &amp; pengisian pada hari di luar jadwal dikunci.</div>'
          : activeSessObj && !activeSessDayCheck.valid
            ? '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-calendar-x me-1"></i>Sesi pertemuan ini bertanggal ' +
              esc(activeSessObj.session_date) +
              ' dan tidak cocok dengan jadwal (' +
              esc(activeAssign.day_of_week) +
              ').</div>'
            : '';
        infoBannerHtml =
          '<div class="px-3 py-2 bg-light border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2 small text-secondary">' +
          '<span>Jadwal Mapel: <strong>' +
          esc(activeAssign.subject_name) +
          '</strong> · Kelas <strong>' +
          esc(activeAssign.class_name) +
          '</strong> (Hari Jadwal: <strong>' +
          esc(activeAssign.day_of_week) +
          '</strong>) · Pengampu: ' +
          esc(activeAssign.teacher_name) +
          '</span>' +
          '<span class="font-mono">' +
          esc(attSemLabel) +
          ' TA ' +
          esc(attAcademicYear) +
          ' · Total Pertemuan: ' +
          esc(state.att.sessions.length) +
          ' · Berikutnya: Pertemuan ke-' +
          esc(state.att.nextMeetingNumber) +
          '</span></div>' +
          mismatchWarning;
      }

      contentHtml =
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        controlsHtml +
        '    <div class="d-flex gap-2">' +
        (canWriteAtt
          ? '<button type="button" id="btn-att-all-hadir" class="btn btn-sm btn-light border">Semua Hadir</button>' +
            '<button type="button" id="btn-att-save" class="btn btn-sm btn-emerald">Simpan Absensi</button>'
          : '<span class="small text-secondary align-self-center">' +
            (weekendBlocked
              ? 'Di luar Senin–Jumat'
              : state.att.scope === 'GURU_MAPEL' && activeAssign && (!activeSessObj || !activeSessDayCheck.valid)
                ? 'Sesuaikan Hari Jadwal (' + esc(activeAssign.day_of_week) + ')'
                : 'Input Terkunci') +
            '</span>') +
        '    </div>' +
        '  </div>' +
        infoBannerHtml +
        '  <div id="att-live-summary" class="px-3 py-2 border-bottom bg-white d-flex flex-wrap gap-3 small"></div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>No</th><th>NIS</th><th>Nama Siswa</th><th>Status (H / I / S / A)</th><th>Keterangan</th></tr></thead><tbody>' +
        rowsHtml +
        '</tbody></table></div>' +
        '</div>';
    } else {
      const uid = state.user ? Number(state.user.id) : 0;
      const recapAllowedAssignments = attScopeInfo.all
        ? state.assignments
        : state.assignments.filter(function (a) {
            const cid = Number(a.class_id);
            if (!attScopeInfo.classIds.has(cid)) return false;
            if (attScopeInfo.homeroomClassIds.has(cid) || attScopeInfo.bkClassIds.has(cid)) return true;
            return Number(a.teacher_id) === uid;
          });
      if (
        state.att.recapAssignmentId &&
        !recapAllowedAssignments.some((a) => String(a.id) === String(state.att.recapAssignmentId))
      ) {
        state.att.recapAssignmentId = '';
      }

      if (!attScopeInfo.all && recapAllowedClasses.length === 0) {
        state.att.recapRows = [];
      } else {
        const rq =
          'scope=' +
          encodeURIComponent(state.att.recapScope) +
          '&classId=' +
          encodeURIComponent(state.att.recapClassId) +
          (state.att.recapScope === 'GURU_MAPEL' && state.att.recapAssignmentId
            ? '&assignmentId=' + encodeURIComponent(state.att.recapAssignmentId)
            : '') +
          '&periodType=' +
          encodeURIComponent(state.att.recapPeriod) +
          '&date=' +
          encodeURIComponent(state.att.recapDate || getTodayDate()) +
          '&month=' +
          encodeURIComponent(state.att.recapMonth) +
          '&semester=' +
          encodeURIComponent(state.att.recapSemester) +
          '&academicYear=' +
          encodeURIComponent(state.att.recapYear);
        const res = await api.request('/attendance/recap?' + rq);
        state.att.recapRows = res.recap || [];
      }

      const recapAssignOpts =
        '<option value="">' +
        (attScopeInfo.all ? 'Semua Jadwal Mapel' : 'Semua Jadwal Mapel Ampuan') +
        '</option>' +
        recapAllowedAssignments
          .map(function (a) {
            return (
              '<option value="' +
              a.id +
              '"' +
              (String(a.id) === String(state.att.recapAssignmentId) ? ' selected' : '') +
              '>' +
              esc(a.subject_name) +
              ' · ' +
              esc(a.class_name) +
              '</option>'
            );
          })
          .join('');

      let sumH = 0;
      let sumI = 0;
      let sumS = 0;
      let sumA = 0;
      let sumTotal = 0;
      state.att.recapRows.forEach(function (r) {
        sumH += Number(r.HADIR || 0);
        sumI += Number(r.IZIN || 0);
        sumS += Number(r.SAKIT || 0);
        sumA += Number(r.ALPA || 0);
        sumTotal += Number(r.total || 0);
      });
      const avgPct = sumTotal > 0 ? Math.round((sumH / sumTotal) * 100) : 100;

      const recapHtml = state.att.recapRows.length
        ? state.att.recapRows
            .map(function (r) {
              const isEmptyDaily = state.att.recapPeriod === 'HARIAN' && Number(r.total || 0) === 0;
              const cls = isEmptyDaily
                ? 'mark-neutral'
                : r.persentase >= 90
                  ? 'mark-success'
                  : r.persentase >= 75
                    ? 'mark-warning'
                    : 'mark-danger';
              const statusText = isEmptyDaily ? 'Belum Diisi' : esc(r.persentase) + '%';
              return (
                '<tr>' +
                '<td class="font-mono">' + esc(r.nis) + '</td>' +
                '<td class="fw-semibold">' + esc(r.full_name) + '</td>' +
                '<td>' + esc(r.class_name) + '</td>' +
                '<td class="text-end font-mono">' + esc(r.HADIR) + '</td>' +
                '<td class="text-end font-mono">' + esc(r.IZIN) + '</td>' +
                '<td class="text-end font-mono">' + esc(r.SAKIT) + '</td>' +
                '<td class="text-end font-mono text-danger fw-semibold">' + esc(r.ALPA) + '</td>' +
                '<td class="text-end font-mono text-secondary">' + esc(r.total) + '</td>' +
                '<td class="text-end"><span class="status-mark ' + cls + ' font-mono">' + statusText + '</span></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="9" class="text-center py-4 text-secondary small">' +
          (!attScopeInfo.all && recapAllowedClasses.length === 0
            ? 'Belum ada kelas yang ditugaskan kepada Anda sehingga belum ada rekap absensi.'
            : 'Belum ada rekaman absensi pada periode ini.') +
          '</td></tr>';

      const recapNoticeLabel =
        !attScopeInfo.all && !canViewWaliAttRecap
          ? 'Khusus Absensi Guru Mapel (' +
            (recapAllowedClasses.length
              ? recapAllowedClasses.map((c) => c.name).join(', ')
              : 'belum ada kelas diajar') +
            ') — Rekap absensi Wali Kelas tidak tersedia pada akun tanpa tugas Wali Kelas.'
          : !attScopeInfo.all && hasRole('GURU_MAPEL') && hasRole('WALI_KELAS')
            ? state.att.recapScope === 'WALI_KELAS'
              ? 'Rekap Absensi Wali Kelas (Khusus Kelas Perwalian Anda: ' +
                (recapAllowedClasses.length ? recapAllowedClasses.map((c) => c.name).join(', ') : '-') +
                ')'
              : 'Mapel yang Anda ajarkan & Kelas Perwalian Anda (' +
                (recapAllowedClasses.length ? recapAllowedClasses.map((c) => c.name).join(', ') : '-') +
                ')'
            : attScopeInfo.label;

      const readOnlyRecapNotice = !canInputDailyAtt
        ? '<div class="alert alert-info py-2 px-3 small mb-3"><i class="bi bi-eye me-1"></i>' +
          (hasRole('ADMIN')
            ? '<strong>Mode Rekapitulasi &amp; Cetak Administrator:</strong> Kelola filter rekapitulasi absensi harian, bulanan, semester, dan tahunan serta pratinjau cetak atau unduh laporan.'
            : hasRole('KEPALA_MADRASAH')
              ? '<strong>Mode Rekapitulasi Kehadiran (Kepala Madrasah):</strong> Memantau &amp; mengekspor rekapitulasi kehadiran siswa seluruh kelas madrasah.'
              : '<strong>Mode Rekapitulasi Kehadiran (Guru BK):</strong> Menampilkan rekap kehadiran khusus pada kelas penugasan Anda: <strong>' +
                esc(attScopeInfo.label) +
                '</strong>.') +
          '</div>'
        : '<div class="alert alert-light border py-2 px-3 small mb-3 text-secondary"><i class="bi bi-funnel me-1 text-success"></i><strong>Cakupan Rekap Absensi Anda:</strong> ' +
          esc(recapNoticeLabel) +
          '</div>';

      const recapScopeOptionsHtml = canViewWaliAttRecap
        ? '        <option value="ALL"' + (state.att.recapScope === 'ALL' ? ' selected' : '') + '>Semua Jenis Absensi</option>' +
          '        <option value="WALI_KELAS"' + (state.att.recapScope === 'WALI_KELAS' ? ' selected' : '') + '>Wali Kelas</option>' +
          '        <option value="GURU_MAPEL"' + (state.att.recapScope === 'GURU_MAPEL' ? ' selected' : '') + '>Guru Mapel</option>'
        : '        <option value="GURU_MAPEL" selected>Guru Mapel</option>';

      const recapClassSelectHtml =
        recapAllowedClasses.length > 0
          ? '<option value="">' +
            (attScopeInfo.all
              ? 'Semua Kelas'
              : state.att.recapScope === 'WALI_KELAS' && hasRole('WALI_KELAS') && !hasRole('GURU_BK')
                ? 'Semua Kelas Perwalian (' + recapAllowedClasses.length + ')'
                : 'Semua Kelas Ampuan (' + recapAllowedClasses.length + ')') +
            '</option>' +
            recapClassOpts
          : '<option value="">Belum ada kelas ampuan</option>';

      contentHtml =
        readOnlyRecapNotice +
        '<div class="row g-2 mb-3">' +
        '  <div class="col-6 col-md-3"><div class="surface-card p-3"><div class="kpi-label">Siswa Terevaluasi</div><div class="h5 fw-bold font-mono mb-0">' + esc(state.att.recapRows.length) + '</div></div></div>' +
        '  <div class="col-6 col-md-3"><div class="surface-card p-3"><div class="kpi-label">Rata-Rata Kehadiran</div><div class="h5 fw-bold font-mono text-success mb-0">' + esc(avgPct) + '%</div></div></div>' +
        '  <div class="col-6 col-md-3"><div class="surface-card p-3"><div class="kpi-label">Total Hadir / Izin+Sakit</div><div class="h5 fw-bold font-mono mb-0">' + esc(sumH) + ' / ' + esc(sumI + sumS) + '</div></div></div>' +
        '  <div class="col-6 col-md-3"><div class="surface-card p-3"><div class="kpi-label">Total Alpa</div><div class="h5 fw-bold font-mono text-danger mb-0">' + esc(sumA) + '</div></div></div>' +
        '</div>' +
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      <select id="recap-scope" class="form-select form-select-sm" style="width:auto;">' +
        recapScopeOptionsHtml +
        '      </select>' +
        (state.att.recapScope === 'GURU_MAPEL'
          ? '<select id="recap-assign" class="form-select form-select-sm" style="width:auto;">' + recapAssignOpts + '</select>'
          : '') +
        '      <select id="recap-class" class="form-select form-select-sm" style="width:auto;">' + recapClassSelectHtml + '</select>' +
        '      <select id="recap-period" class="form-select form-select-sm" style="width:auto;">' +
        '        <option value="HARIAN"' + (state.att.recapPeriod === 'HARIAN' ? ' selected' : '') + '>Harian (Setiap Hari)</option>' +
        '        <option value="BULANAN"' + (state.att.recapPeriod === 'BULANAN' ? ' selected' : '') + '>Bulanan</option>' +
        '        <option value="SEMESTER"' + (state.att.recapPeriod === 'SEMESTER' ? ' selected' : '') + '>Semester (Ganjil/Genap)</option>' +
        '        <option value="TAHUNAN"' + (state.att.recapPeriod === 'TAHUNAN' ? ' selected' : '') + '>Tahunan</option>' +
        '      </select>' +
        (state.att.recapPeriod === 'HARIAN'
          ? '<input type="date" id="recap-date" class="form-control form-control-sm font-mono" style="width:auto;" value="' + esc(state.att.recapDate || getTodayDate()) + '" />'
          : '') +
        (state.att.recapPeriod === 'BULANAN'
          ? '<input type="month" id="recap-month" class="form-control form-control-sm font-mono" style="width:auto;" value="' + esc(state.att.recapMonth) + '" />'
          : '') +
        (state.att.recapPeriod === 'SEMESTER'
          ? '<select id="recap-semester" class="form-select form-select-sm" style="width:auto;"><option value="GANJIL"' + (state.att.recapSemester === 'GANJIL' ? ' selected' : '') + '>Ganjil</option><option value="GENAP"' + (state.att.recapSemester === 'GENAP' ? ' selected' : '') + '>Genap</option></select>'
          : '') +
        (state.att.recapPeriod === 'SEMESTER' || state.att.recapPeriod === 'TAHUNAN'
          ? '<select id="recap-year" class="form-select form-select-sm font-mono" style="width:auto;" title="Tahun Ajaran">' + buildAcademicYearOptionsHtml(state.att.recapYear) + '</select>'
          : '') +
        '    </div>' +
        '    <div class="d-flex flex-wrap gap-1">' +
        '      <button type="button" class="btn btn-sm btn-light border btn-att-exp" data-fmt="docx">Word (.docx)</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-att-exp" data-fmt="xlsx">Excel (.xlsx)</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-att-exp" data-fmt="pdf">PDF</button>' +
        '      <button type="button" class="btn btn-sm btn-emerald" id="btn-att-print"><i class="bi bi-printer me-1"></i> Pratinjau &amp; Cetak</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th class="text-end">Hadir</th><th class="text-end">Izin</th><th class="text-end">Sakit</th><th class="text-end">Alpa</th><th class="text-end">Total</th><th class="text-end">Kehadiran</th></tr></thead><tbody>' +
        recapHtml +
        '</tbody></table></div>' +
        '</div>';
    }

    const scopeButtonsHtml =
      (canWaliInput
        ? '<button type="button" class="segmented-btn ' + (state.att.scope === 'WALI_KELAS' ? 'active' : '') + '" data-ascope="WALI_KELAS">Wali Kelas (Sen–Jum)</button>'
        : '') +
      (canMapelInput
        ? '<button type="button" class="segmented-btn ' + (state.att.scope === 'GURU_MAPEL' ? 'active' : '') + '" data-ascope="GURU_MAPEL">Guru Mapel (Pertemuan)</button>'
        : '');

    container.innerHTML =
      (isDaily && scopeButtonsHtml
        ? '<div class="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">' +
          '  <div class="segmented-bar">' + scopeButtonsHtml + '</div>' +
          '</div>'
        : '') +
      contentHtml;

    syncAdminSidebarHighlight();

    if (isDaily) {
      updateAttendanceSummaryBanner(container);
    }

    container.querySelectorAll('[data-ascope]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.att.scope = btn.getAttribute('data-ascope');
        renderAttendance(container);
      });
    });

    if (isDaily) {
      const semEl = document.getElementById('att-semester');
      if (semEl) {
        semEl.addEventListener('change', function (e) {
          state.att.semester = e.target.value;
          state.att.sessionId = '';
          renderAttendance(container);
        });
      }
      const clsEl = document.getElementById('att-class');
      if (clsEl) {
        clsEl.addEventListener('change', function (e) {
          state.att.classId = e.target.value;
          renderAttendance(container);
        });
      }
      const dateEl = document.getElementById('att-date');
      if (dateEl) {
        dateEl.addEventListener('change', function (e) {
          state.att.date = e.target.value;
          renderAttendance(container);
        });
      }
      const assignEl = document.getElementById('att-assign');
      if (assignEl) {
        assignEl.addEventListener('change', function (e) {
          state.att.assignmentId = e.target.value;
          state.att.sessionId = '';
          renderAttendance(container);
        });
      }
      const sessEl = document.getElementById('att-session');
      if (sessEl) {
        sessEl.addEventListener('change', function (e) {
          state.att.sessionId = e.target.value;
          renderAttendance(container);
        });
      }
      const newSessBtn = document.getElementById('btn-new-session');
      if (newSessBtn) {
        newSessBtn.addEventListener('click', async function () {
          if (!state.att.assignmentId) return showToast('Pilih penugasan mapel terlebih dahulu.', 'warning');
          try {
            const res = await api.request('/attendance/sessions', {
              method: 'POST',
              body: {
                assignment_id: Number(state.att.assignmentId),
                session_date: state.att.date,
                semester: state.att.semester || state.settings.active_semester || 'GANJIL',
                academic_year: state.settings.active_academic_year || '2026/2027',
                topic: document.getElementById('att-topic').value.trim(),
              },
            });
            state.att.sessionId = String(res.session.id);
            showToast(
              'Pertemuan ke-' +
                res.session.meeting_number +
                ' (' +
                (state.att.semester === 'GENAP' ? 'Semester Genap' : 'Semester Ganjil') +
                ') berhasil dibuat secara otomatis.',
              'success'
            );
            renderAttendance(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }

      container.querySelectorAll('.att-choice-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (btn.disabled) return;
          const sid = Number(btn.getAttribute('data-sid'));
          const st = btn.getAttribute('data-st');
          const row = state.att.rows.find((r) => r.student_id === sid);
          if (row) row.status = st;
          btn.parentNode.querySelectorAll('.att-choice-btn').forEach((b) => (b.className = 'att-choice-btn'));
          btn.classList.add('active-' + st);
          updateAttendanceSummaryBanner(container);
        });
      });

      container.querySelectorAll('.att-ket').forEach(function (inp) {
        inp.addEventListener('input', function () {
          const sid = Number(inp.getAttribute('data-sid'));
          const row = state.att.rows.find((r) => r.student_id === sid);
          if (row) row.keterangan = inp.value;
        });
      });

      const allHadirBtn = document.getElementById('btn-att-all-hadir');
      if (allHadirBtn) {
        allHadirBtn.addEventListener('click', function () {
          state.att.rows.forEach((r) => (r.status = 'HADIR'));
          container.querySelectorAll('.att-choice-group').forEach(function (g) {
            g.querySelectorAll('.att-choice-btn').forEach(function (b) {
              b.className = 'att-choice-btn';
              if (b.getAttribute('data-st') === 'HADIR') b.classList.add('active-HADIR');
            });
          });
          updateAttendanceSummaryBanner(container);
        });
      }

      const saveAttBtn = document.getElementById('btn-att-save');
      if (saveAttBtn) {
        saveAttBtn.addEventListener('click', async function () {
          try {
            const res = await api.request('/attendance/bulk', {
              method: 'POST',
              body: {
                scope: state.att.scope,
                class_id: Number(state.att.classId),
                session_id: state.att.scope === 'GURU_MAPEL' ? Number(state.att.sessionId) : null,
                attendance_date: state.att.date,
                semester: state.att.semester || state.settings.active_semester || 'GANJIL',
                academic_year: state.settings.active_academic_year || '2026/2027',
                records: state.att.rows.map((r) => ({
                  student_id: r.student_id,
                  status: r.status,
                  keterangan: r.keterangan || '',
                })),
              },
            });
            showToast(res.message + ' (' + res.savedCount + ' siswa)', 'success');
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
    } else {
      document.getElementById('recap-scope').addEventListener('change', function (e) {
        state.att.recapScope = e.target.value;
        if (state.att.recapScope !== 'GURU_MAPEL') state.att.recapAssignmentId = '';
        renderAttendance(container);
      });
      const raEl = document.getElementById('recap-assign');
      if (raEl) {
        raEl.addEventListener('change', function (e) {
          state.att.recapAssignmentId = e.target.value;
          const matched = state.assignments.find((a) => String(a.id) === String(e.target.value));
          if (matched) state.att.recapClassId = String(matched.class_id);
          renderAttendance(container);
        });
      }
      document.getElementById('recap-class').addEventListener('change', function (e) {
        state.att.recapClassId = e.target.value;
        renderAttendance(container);
      });
      document.getElementById('recap-period').addEventListener('change', function (e) {
        state.att.recapPeriod = e.target.value;
        renderAttendance(container);
      });
      const dEl = document.getElementById('recap-date');
      if (dEl) {
        dEl.addEventListener('change', function (e) {
          state.att.recapDate = e.target.value || getTodayDate();
          renderAttendance(container);
        });
      }
      const mEl = document.getElementById('recap-month');
      if (mEl) {
        mEl.addEventListener('change', function (e) {
          state.att.recapMonth = e.target.value;
          renderAttendance(container);
        });
      }
      const sEl = document.getElementById('recap-semester');
      if (sEl) {
        sEl.addEventListener('change', function (e) {
          state.att.recapSemester = e.target.value;
          renderAttendance(container);
        });
      }
      const yEl = document.getElementById('recap-year');
      if (yEl) {
        yEl.addEventListener('change', function (e) {
          state.att.recapYear = e.target.value;
          renderAttendance(container);
        });
      }

      container.querySelectorAll('.btn-att-exp').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!attScopeInfo.all && recapAllowedClasses.length === 0) {
            showToast('Belum ada kelas dalam cakupan rekap absensi Anda untuk diekspor.', 'warning');
            return;
          }
          const fmt = btn.getAttribute('data-fmt');
          const rq =
            'scope=' +
            encodeURIComponent(state.att.recapScope) +
            '&classId=' +
            encodeURIComponent(state.att.recapClassId) +
            (state.att.recapScope === 'GURU_MAPEL' && state.att.recapAssignmentId
              ? '&assignmentId=' + encodeURIComponent(state.att.recapAssignmentId)
              : '') +
            '&periodType=' +
            encodeURIComponent(state.att.recapPeriod) +
            '&date=' +
            encodeURIComponent(state.att.recapDate || getTodayDate()) +
            '&month=' +
            encodeURIComponent(state.att.recapMonth) +
            '&semester=' +
            encodeURIComponent(state.att.recapSemester) +
            '&academicYear=' +
            encodeURIComponent(state.att.recapYear);
          downloadWithAuth('/attendance/export/' + fmt + '?' + rq, 'rekap-absensi-mansageka.' + fmt);
        });
      });

      document.getElementById('btn-att-print').addEventListener('click', function () {
        if (!attScopeInfo.all && recapAllowedClasses.length === 0) {
          showToast('Belum ada kelas dalam cakupan rekap absensi Anda untuk dicetak.', 'warning');
          return;
        }
        const clsObj = state.classes.find((c) => String(c.id) === String(state.att.recapClassId));
        const assignObj = state.assignments.find((a) => String(a.id) === String(state.att.recapAssignmentId));
        const periodTxt =
          state.att.recapPeriod === 'HARIAN'
            ? 'Tanggal ' + (state.att.recapDate || getTodayDate())
            : state.att.recapPeriod === 'BULANAN'
              ? 'Bulan ' + state.att.recapMonth
              : state.att.recapPeriod === 'SEMESTER'
                ? 'Semester ' + state.att.recapSemester + ' · TA ' + state.att.recapYear
                : 'Tahun Ajaran ' + state.att.recapYear;
        const scopeTxt =
          state.att.recapScope === 'ALL'
            ? 'Semua Jenis'
            : state.att.recapScope === 'GURU_MAPEL' && assignObj
              ? 'Guru Mapel (' + assignObj.subject_name + ')'
              : state.att.recapScope;

        let tH = 0;
        let tI = 0;
        let tS = 0;
        let tA = 0;
        let tAll = 0;
        state.att.recapRows.forEach(function (r) {
          tH += Number(r.HADIR || 0);
          tI += Number(r.IZIN || 0);
          tS += Number(r.SAKIT || 0);
          tA += Number(r.ALPA || 0);
          tAll += Number(r.total || 0);
        });
        const tPct = tAll > 0 ? Math.round((tH / tAll) * 100) : 100;

        openPrintPreview(
          'REKAPITULASI ABSENSI SISWA (' + state.att.recapPeriod + ')',
          '<div class="mb-2 text-center" style="font-size:12px;">Jenis: <strong>' +
            esc(scopeTxt) +
            '</strong> · Kelas: <strong>' +
            esc(clsObj ? clsObj.name : attScopeInfo.all ? 'Semua Kelas' : 'Kelas Ampuan') +
            '</strong> · Periode: <strong>' +
            esc(periodTxt) +
            '</strong></div>' +
            '<table class="table table-bordered table-sm" style="font-size:12px;"><thead><tr><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th class="text-end">Hadir</th><th class="text-end">Izin</th><th class="text-end">Sakit</th><th class="text-end">Alpa</th><th class="text-end">Total</th><th class="text-end">%</th></tr></thead><tbody>' +
            state.att.recapRows
              .map(
                (r) =>
                  '<tr><td>' +
                  esc(r.nis) +
                  '</td><td>' +
                  esc(r.full_name) +
                  '</td><td>' +
                  esc(r.class_name) +
                  '</td><td class="text-end">' +
                  esc(r.HADIR) +
                  '</td><td class="text-end">' +
                  esc(r.IZIN) +
                  '</td><td class="text-end">' +
                  esc(r.SAKIT) +
                  '</td><td class="text-end">' +
                  esc(r.ALPA) +
                  '</td><td class="text-end">' +
                  esc(r.total) +
                  '</td><td class="text-end">' +
                  esc(r.persentase) +
                  '%</td></tr>'
              )
              .join('') +
            '</tbody><tfoot><tr class="fw-bold"><td colspan="3" class="text-end">TOTAL</td><td class="text-end">' +
            esc(tH) +
            '</td><td class="text-end">' +
            esc(tI) +
            '</td><td class="text-end">' +
            esc(tS) +
            '</td><td class="text-end">' +
            esc(tA) +
            '</td><td class="text-end">' +
            esc(tAll) +
            '</td><td class="text-end">' +
            esc(tPct) +
            '%</td></tr></tfoot></table>'
        );
      });
    }
  }

  // ===========================================================================
  // VIEW 3: ENTRY NILAI (10 TUGAS + KETERANGAN, 4 UH, UTS, UAS) & REKAP NILAI
  // ===========================================================================
  function resolveGradeWeightNum(val, fallback) {
    const n = Number(val);
    return val !== null && val !== undefined && val !== '' && Number.isFinite(n) ? n : fallback;
  }

  function computeClientGradeMetrics(entry, customWeights) {
    const wSrc = customWeights || state.grades.weights || state.settings || {};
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

    const avgTugas = tugasVals.length
      ? Number((tugasVals.reduce((a, b) => a + b, 0) / tugasVals.length).toFixed(2))
      : null;
    const avgUh = uhVals.length
      ? Number((uhVals.reduce((a, b) => a + b, 0) / uhVals.length).toFixed(2))
      : null;

    const wTugas = resolveGradeWeightNum(wSrc.weight_tugas, 30);
    const wUh = resolveGradeWeightNum(wSrc.weight_uh, 30);
    const wUts = resolveGradeWeightNum(wSrc.weight_uts, 20);
    const wUas = resolveGradeWeightNum(wSrc.weight_uas, 20);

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

    return { avg_tugas: avgTugas, avg_uh: avgUh, nilai_akhir: nilaiAkhir, predikat };
  }

  function predikatBadgeClass(pred) {
    if (pred === 'A') return 'mark-success';
    if (pred === 'B') return 'mark-info';
    if (pred === 'C') return 'mark-warning';
    if (pred === 'D') return 'mark-danger';
    return 'mark-neutral';
  }

  async function renderGrades(container, opts) {
    const skipFetch = Boolean(opts && opts.skipFetch);
    const isAdmin = hasRole('ADMIN');
    const isGuruMapel = !isAdmin && hasRole('GURU_MAPEL');
    const isWaliKelas = !isAdmin && hasRole('WALI_KELAS');
    const isGuruBk = !isAdmin && hasRole('GURU_BK');
    const isPureBk = isGuruBk && !isGuruMapel && !isWaliKelas;

    if (!isAdmin && !isGuruMapel && !isWaliKelas && !isGuruBk) {
      container.innerHTML =
        '<div class="alert alert-warning small">Kepala Madrasah tidak mengajar di kelas sehingga tidak mengakses menu Nilai Siswa.</div>';
      return;
    }

    const canInputGrades = isGuruMapel;
    const canViewSubjectRecap = isAdmin || isGuruMapel || isWaliKelas;

    if (!canInputGrades && state.grades.tab === 'input') {
      state.grades.tab = 'class_recap';
    }
    if (!canViewSubjectRecap && state.grades.tab === 'recap') {
      state.grades.tab = 'class_recap';
    }
    const tab = state.grades.tab || (canInputGrades ? 'input' : 'class_recap');
    state.grades.tab = tab;

    const gradeScope = getUserClassScopeInfo();
    const myAssignments = gradeScope.myAssignments || [];

    if (tab === 'input' && myAssignments.length > 0) {
      const hasCurrentAssign = myAssignments.some(
        (a) =>
          String(a.subject_id) === String(state.grades.subjectId) &&
          String(a.class_id) === String(state.grades.classId)
      );
      if (!hasCurrentAssign) {
        const matchSubj = myAssignments.find((a) => String(a.subject_id) === String(state.grades.subjectId));
        const pick = matchSubj || myAssignments[0];
        state.grades.subjectId = String(pick.subject_id);
        state.grades.classId = String(pick.class_id);
      }
    }

    const taughtSubjectIds = new Set(myAssignments.map((a) => String(a.subject_id)));
    let subjListForUi = [];
    let clsListForUi = [];

    if (tab === 'input') {
      subjListForUi = state.subjects.filter((s) => taughtSubjectIds.has(String(s.id)));
      const taughtClassIdsForSubj = new Set(
        myAssignments
          .filter((a) => String(a.subject_id) === String(state.grades.subjectId))
          .map((a) => String(a.class_id))
      );
      clsListForUi = state.classes.filter((c) => taughtClassIdsForSubj.has(String(c.id)));
    } else if (tab === 'class_recap') {
      if (gradeScope.all) {
        clsListForUi = state.classes;
      } else if (isWaliKelas) {
        const waliClassRecapIds = new Set(gradeScope.homeroomClassIds || []);
        if (isGuruBk && gradeScope.bkClassIds) {
          gradeScope.bkClassIds.forEach(function (cid) {
            waliClassRecapIds.add(cid);
          });
        }
        clsListForUi = state.classes.filter((c) => waliClassRecapIds.has(Number(c.id)));
      } else {
        clsListForUi = state.classes.filter((c) => gradeScope.classIds.has(Number(c.id)));
      }
      if (clsListForUi.length > 0) {
        if (!clsListForUi.some((c) => String(c.id) === String(state.grades.classId))) {
          const homeroomFirst = clsListForUi.find((c) => gradeScope.homeroomClassIds.has(Number(c.id)));
          state.grades.classId = String((homeroomFirst || clsListForUi[0]).id);
        }
      } else {
        state.grades.classId = '';
      }
      subjListForUi = state.subjects;
    } else {
      // tab === 'recap' (Rekap Nilai Mapel) — hanya ADMIN, GURU_MAPEL, atau WALI_KELAS
      if (isAdmin) {
        clsListForUi = state.classes;
        subjListForUi = state.subjects;
        if (clsListForUi.length > 0 && !clsListForUi.some((c) => String(c.id) === String(state.grades.classId))) {
          state.grades.classId = String(clsListForUi[0].id);
        }
        if (subjListForUi.length > 0 && !subjListForUi.some((s) => String(s.id) === String(state.grades.subjectId))) {
          state.grades.subjectId = String(subjListForUi[0].id);
        }
      } else if (isWaliKelas) {
        clsListForUi = state.classes.filter((c) => gradeScope.gradeRecapClassIds.has(Number(c.id)));
        if (clsListForUi.length > 0) {
          if (!clsListForUi.some((c) => String(c.id) === String(state.grades.classId))) {
            const homeroomFirst = clsListForUi.find((c) => gradeScope.homeroomClassIds.has(Number(c.id)));
            state.grades.classId = String((homeroomFirst || clsListForUi[0]).id);
          }
          const selectedCid = Number(state.grades.classId);
          if (gradeScope.homeroomClassIds.has(selectedCid)) {
            subjListForUi = state.subjects;
          } else {
            const taughtInSelected = myAssignments.filter((a) => Number(a.class_id) === selectedCid);
            if (taughtInSelected.length > 0) {
              const allowedSubjIds = new Set(taughtInSelected.map((a) => String(a.subject_id)));
              subjListForUi = state.subjects.filter((s) => allowedSubjIds.has(String(s.id)));
            } else if (gradeScope.assignedSubjectIds.size > 0) {
              subjListForUi = state.subjects.filter((s) => gradeScope.assignedSubjectIds.has(Number(s.id)));
            } else {
              subjListForUi = state.subjects;
            }
          }
          if (subjListForUi.length > 0) {
            if (!subjListForUi.some((s) => String(s.id) === String(state.grades.subjectId))) {
              state.grades.subjectId = String(subjListForUi[0].id);
            }
          } else {
            state.grades.subjectId = '';
          }
        } else {
          state.grades.classId = '';
          state.grades.subjectId = '';
          subjListForUi = [];
        }
      } else {
        // Pure GURU_MAPEL
        if (myAssignments.length > 0) {
          subjListForUi = state.subjects.filter((s) => taughtSubjectIds.has(String(s.id)));
          if (subjListForUi.length > 0 && !subjListForUi.some((s) => String(s.id) === String(state.grades.subjectId))) {
            state.grades.subjectId = String(subjListForUi[0].id);
          } else if (subjListForUi.length === 0) {
            state.grades.subjectId = '';
          }
          const taughtClassIdsForSubj = new Set(
            myAssignments
              .filter((a) => String(a.subject_id) === String(state.grades.subjectId))
              .map((a) => String(a.class_id))
          );
          clsListForUi = state.classes.filter((c) => taughtClassIdsForSubj.has(String(c.id)));
          if (clsListForUi.length > 0 && !clsListForUi.some((c) => String(c.id) === String(state.grades.classId))) {
            state.grades.classId = String(clsListForUi[0].id);
          } else if (clsListForUi.length === 0) {
            state.grades.classId = '';
          }
        } else {
          clsListForUi = state.classes.filter((c) => gradeScope.gradeRecapClassIds.has(Number(c.id)));
          subjListForUi =
            gradeScope.assignedSubjectIds.size > 0
              ? state.subjects.filter((s) => gradeScope.assignedSubjectIds.has(Number(s.id)))
              : state.subjects;
          if (clsListForUi.length > 0 && !clsListForUi.some((c) => String(c.id) === String(state.grades.classId))) {
            state.grades.classId = String(clsListForUi[0].id);
          } else if (clsListForUi.length === 0) {
            state.grades.classId = '';
          }
          if (subjListForUi.length > 0 && !subjListForUi.some((s) => String(s.id) === String(state.grades.subjectId))) {
            state.grades.subjectId = String(subjListForUi[0].id);
          } else if (subjListForUi.length === 0) {
            state.grades.subjectId = '';
          }
        }
      }
    }

    const subjOpts = subjListForUi.length
      ? subjListForUi
          .map(function (s) {
            return '<option value="' + s.id + '"' + (String(s.id) === String(state.grades.subjectId) ? ' selected' : '') + '>' + esc(s.name) + ' (' + esc(s.code) + ')</option>';
          })
          .join('')
      : '<option value="">' + (tab === 'input' ? 'Belum ada mapel yang Anda ampu' : 'Belum ada mata pelajaran tersedia') + '</option>';

    const clsOpts = clsListForUi.length
      ? clsListForUi
          .map(function (c) {
            const matchedAssign = myAssignments.find(
              (a) => String(a.subject_id) === String(state.grades.subjectId) && String(a.class_id) === String(c.id)
            );
            const isHomeroom = gradeScope.homeroomClassIds && gradeScope.homeroomClassIds.has(Number(c.id));
            const dayTag = tab !== 'class_recap' && matchedAssign ? ' [' + matchedAssign.day_of_week + ']' : '';
            const waliTag = isHomeroom ? ' (Perwalian Anda)' : '';
            return '<option value="' + c.id + '"' + (String(c.id) === String(state.grades.classId) ? ' selected' : '') + '>Kelas ' + esc(c.name) + esc(waliTag) + esc(dayTag) + '</option>';
          })
          .join('')
      : '<option value="">Belum ada kelas sesuai penugasan Anda</option>';

    if (!skipFetch && tab === 'class_recap') {
      state.grades.scheduleAccess = null;
      if (state.grades.classId && clsListForUi.length > 0) {
        const res = await api.request(
          '/grades/class-recap?classId=' +
            encodeURIComponent(state.grades.classId) +
            '&semester=' +
            encodeURIComponent(state.grades.semester) +
            '&academicYear=' +
            encodeURIComponent(state.grades.academicYear)
        );
        state.grades.classRecap = {
          subjects: res.subjects || [],
          rows: res.rows || [],
        };
      } else {
        state.grades.classRecap = { subjects: [], rows: [] };
      }
    } else if (
      !skipFetch &&
      state.grades.subjectId &&
      state.grades.classId &&
      clsListForUi.length > 0 &&
      subjListForUi.length > 0 &&
      (tab !== 'input' || myAssignments.length > 0)
    ) {
      const res = await api.request(
        '/grades/sheet?subjectId=' +
          encodeURIComponent(state.grades.subjectId) +
          '&classId=' +
          encodeURIComponent(state.grades.classId) +
          '&semester=' +
          encodeURIComponent(state.grades.semester) +
          '&academicYear=' +
          encodeURIComponent(state.grades.academicYear)
      );
      state.grades.entries = res.entries || [];
      state.grades.summary = res.summary || null;
      state.grades.taskDescriptions = res.taskDescriptions || [];
      state.grades.scheduleAccess = res.scheduleAccess || null;
      state.grades.weights = res.weights || null;
    } else if (!skipFetch) {
      state.grades.entries = [];
      state.grades.summary = null;
      state.grades.taskDescriptions = [];
      state.grades.scheduleAccess = null;
      state.grades.weights = null;
    }

    const schedAccess = state.grades.scheduleAccess;
    const canEditGrades = Boolean(isGuruMapel && myAssignments.length > 0 && schedAccess && schedAccess.canEdit);
    const canEditWeights = Boolean(
      isGuruMapel &&
        state.grades.subjectId &&
        state.grades.classId &&
        myAssignments.some(
          (a) =>
            String(a.subject_id) === String(state.grades.subjectId) &&
            String(a.class_id) === String(state.grades.classId)
        )
    );
    const activeWeights = state.grades.weights || {
      weight_tugas: resolveGradeWeightNum(state.settings.weight_tugas, 30),
      weight_uh: resolveGradeWeightNum(state.settings.weight_uh, 30),
      weight_uts: resolveGradeWeightNum(state.settings.weight_uts, 20),
      weight_uas: resolveGradeWeightNum(state.settings.weight_uas, 20),
      is_custom: false,
      default_weights: {
        weight_tugas: resolveGradeWeightNum(state.settings.weight_tugas, 30),
        weight_uh: resolveGradeWeightNum(state.settings.weight_uh, 30),
        weight_uts: resolveGradeWeightNum(state.settings.weight_uts, 20),
        weight_uas: resolveGradeWeightNum(state.settings.weight_uas, 20),
      },
    };
    const exportMode = tab === 'recap' ? 'rekap' : tab === 'class_recap' ? 'class-recap' : 'detail';

    let bodyHtml = '';

    if (tab === 'input') {
      const subTab = ['TUGAS', 'UH', 'UTS', 'UAS'].includes(state.grades.inputSubTab)
        ? state.grades.inputSubTab
        : 'TUGAS';
      state.grades.inputSubTab = subTab;

      let taskBulkOpts = '';
      for (let i = 1; i <= 10; i++) {
        taskBulkOpts += '<option value="' + i + '"' + (String(i) === String(state.grades.bulkNoteIdx) ? ' selected' : '') + '>Tugas ' + i + ' (T' + i + ')</option>';
      }

      const gradeScheduleBanner =
        myAssignments.length === 0
          ? '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-calendar-x me-1"></i>Anda belum memiliki jadwal mengajar yang terdaftar. Hubungi Administrator melalui Panel Administrasi → Mapel &amp; Jadwal.</div>'
          : schedAccess && !schedAccess.canEdit
            ? '<div class="px-3 py-2 bg-warning-subtle text-warning-emphasis border-bottom small fw-medium"><i class="bi bi-lock me-1"></i>' +
              esc(schedAccess.reason) +
              '</div>'
            : schedAccess && schedAccess.canEdit
              ? '<div class="px-3 py-2 bg-success-subtle text-success-emphasis border-bottom small fw-medium"><i class="bi bi-check-circle me-1"></i>Jadwal Aktif Hari Ini (' +
                esc(schedAccess.todayDay) +
                ', ' +
                esc(schedAccess.todayDate) +
                ') · Jadwal Mapel: ' +
                esc((schedAccess.scheduledDays || []).join(', ')) +
                '</div>'
              : '';

      let subTableHead = '';
      let subColSpan = 5;
      if (subTab === 'TUGAS') {
        let taskHeaders = '';
        for (let i = 1; i <= 10; i++) taskHeaders += '<th class="text-center">T' + i + '</th>';
        subTableHead = '<tr><th>NIS</th><th>Nama Siswa</th>' + taskHeaders + '<th class="text-end">Rata Tugas</th></tr>';
        subColSpan = 13;
      } else if (subTab === 'UH') {
        let uhHeaders = '';
        for (let i = 1; i <= 4; i++) uhHeaders += '<th class="text-center">UH' + i + '</th>';
        subTableHead = '<tr><th>NIS</th><th>Nama Siswa</th>' + uhHeaders + '<th class="text-end">Rata UH</th></tr>';
        subColSpan = 7;
      } else if (subTab === 'UTS') {
        subTableHead = '<tr><th>NIS</th><th>Nama Siswa</th><th class="text-center">Nilai UTS</th></tr>';
        subColSpan = 3;
      } else {
        subTableHead = '<tr><th>NIS</th><th>Nama Siswa</th><th class="text-center">Nilai UAS</th><th class="text-end">Nilai Akhir</th><th class="text-center">Pred</th></tr>';
        subColSpan = 5;
      }

      const rowsHtml = state.grades.entries.length
        ? state.grades.entries
            .map(function (e, rowIdx) {
              const metrics = computeClientGradeMetrics(e);
              if (subTab === 'TUGAS') {
                let tugasCells = '';
                for (let i = 1; i <= 10; i++) {
                  const val = e['tugas_' + i] !== null && e['tugas_' + i] !== undefined ? e['tugas_' + i] : '';
                  const ket = e['ket_tugas_' + i] || '';
                  tugasCells +=
                    '<td>' +
                    '<input type="number" min="0" max="100" step="0.1" class="form-control form-control-sm grade-input gr-cell" data-idx="' + rowIdx + '" data-field="tugas_' + i + '" value="' + esc(val) + '"' + (canEditGrades ? '' : ' disabled') + ' />' +
                    (state.grades.showTaskNotes
                      ? '<input type="text" maxlength="160" class="form-control form-control-sm mt-1 gr-note" style="width:94px;font-size:0.7rem;" placeholder="Ket T' + i + '" data-idx="' + rowIdx + '" data-field="ket_tugas_' + i + '" value="' + esc(ket) + '"' + (canEditGrades ? '' : ' disabled') + ' />'
                      : '') +
                    '</td>';
                }
                return (
                  '<tr data-row-idx="' + rowIdx + '">' +
                  '<td class="font-mono">' + esc(e.nis) + '</td>' +
                  '<td class="fw-semibold text-nowrap">' + esc(e.full_name) + '</td>' +
                  tugasCells +
                  '<td class="text-end font-mono fw-semibold text-success gr-avg-tugas">' + esc(metrics.avg_tugas ?? '-') + '</td>' +
                  '</tr>'
                );
              }
              if (subTab === 'UH') {
                let uhCells = '';
                for (let i = 1; i <= 4; i++) {
                  const val = e['uh_' + i] !== null && e['uh_' + i] !== undefined ? e['uh_' + i] : '';
                  uhCells +=
                    '<td><input type="number" min="0" max="100" step="0.1" class="form-control form-control-sm grade-input gr-cell mx-auto" data-idx="' + rowIdx + '" data-field="uh_' + i + '" value="' + esc(val) + '"' + (canEditGrades ? '' : ' disabled') + ' /></td>';
                }
                return (
                  '<tr data-row-idx="' + rowIdx + '">' +
                  '<td class="font-mono">' + esc(e.nis) + '</td>' +
                  '<td class="fw-semibold text-nowrap">' + esc(e.full_name) + '</td>' +
                  uhCells +
                  '<td class="text-end font-mono fw-semibold text-success gr-avg-uh">' + esc(metrics.avg_uh ?? '-') + '</td>' +
                  '</tr>'
                );
              }
              if (subTab === 'UTS') {
                return (
                  '<tr data-row-idx="' + rowIdx + '">' +
                  '<td class="font-mono">' + esc(e.nis) + '</td>' +
                  '<td class="fw-semibold text-nowrap">' + esc(e.full_name) + '</td>' +
                  '<td class="text-center"><input type="number" min="0" max="100" step="0.1" class="form-control form-control-sm grade-input grade-input-wide gr-cell mx-auto" data-idx="' + rowIdx + '" data-field="uts" value="' + esc(e.uts ?? '') + '"' + (canEditGrades ? '' : ' disabled') + ' /></td>' +
                  '</tr>'
                );
              }
              return (
                '<tr data-row-idx="' + rowIdx + '">' +
                '<td class="font-mono">' + esc(e.nis) + '</td>' +
                '<td class="fw-semibold text-nowrap">' + esc(e.full_name) + '</td>' +
                '<td class="text-center"><input type="number" min="0" max="100" step="0.1" class="form-control form-control-sm grade-input grade-input-wide gr-cell mx-auto" data-idx="' + rowIdx + '" data-field="uas" value="' + esc(e.uas ?? '') + '"' + (canEditGrades ? '' : ' disabled') + ' /></td>' +
                '<td class="text-end font-mono fw-bold text-success gr-final-cell">' + esc(metrics.nilai_akhir ?? '-') + '</td>' +
                '<td class="text-center gr-pred-cell"><span class="status-mark ' + predikatBadgeClass(metrics.predikat) + '">' + esc(metrics.predikat) + '</span></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="' + subColSpan + '" class="text-center py-4 text-secondary small">' +
          (myAssignments.length === 0
            ? 'Belum ada jadwal mata pelajaran yang Anda ampu.'
            : 'Belum ada siswa pada kelas ini.') +
          '</td></tr>';

      const wTugas = resolveGradeWeightNum(activeWeights.weight_tugas, 30);
      const wUh = resolveGradeWeightNum(activeWeights.weight_uh, 30);
      const wUts = resolveGradeWeightNum(activeWeights.weight_uts, 20);
      const wUas = resolveGradeWeightNum(activeWeights.weight_uas, 20);
      const wTotal = Number((wTugas + wUh + wUts + wUas).toFixed(2));
      const wDef = activeWeights.default_weights || {
        weight_tugas: resolveGradeWeightNum(state.settings.weight_tugas, 30),
        weight_uh: resolveGradeWeightNum(state.settings.weight_uh, 30),
        weight_uts: resolveGradeWeightNum(state.settings.weight_uts, 20),
        weight_uas: resolveGradeWeightNum(state.settings.weight_uas, 20),
      };

      const weightEditorBar = canEditWeights
        ? '<div class="px-3 py-3 border-bottom bg-white grade-weight-panel">' +
          '  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">' +
          '    <span class="small fw-semibold text-secondary">Pembobotan Nilai (' +
          (activeWeights.is_custom
            ? '<span class="text-primary">Kustom Mapel</span>'
            : '<span>Default Admin</span>') +
          ')</span>' +
          '    <span id="gr-w-total" class="small font-mono fw-bold ' + (Math.abs(wTotal - 100) < 0.01 ? 'text-success' : 'text-danger') + '">Total: ' + esc(wTotal) + '%</span>' +
          '  </div>' +
          '  <div class="row g-2 mb-2">' +
          '    <div class="col-6">' +
          '      <div class="input-group input-group-sm">' +
          '        <span class="input-group-text grade-weight-label">Tugas</span>' +
          '        <input type="number" id="gr-wt" min="0" max="100" step="1" class="form-control font-mono text-end gr-weight-inp" value="' + esc(wTugas) + '" />' +
          '        <span class="input-group-text">%</span>' +
          '      </div>' +
          '    </div>' +
          '    <div class="col-6">' +
          '      <div class="input-group input-group-sm">' +
          '        <span class="input-group-text grade-weight-label">UH</span>' +
          '        <input type="number" id="gr-wu" min="0" max="100" step="1" class="form-control font-mono text-end gr-weight-inp" value="' + esc(wUh) + '" />' +
          '        <span class="input-group-text">%</span>' +
          '      </div>' +
          '    </div>' +
          '    <div class="col-6">' +
          '      <div class="input-group input-group-sm">' +
          '        <span class="input-group-text grade-weight-label">UTS</span>' +
          '        <input type="number" id="gr-wts" min="0" max="100" step="1" class="form-control font-mono text-end gr-weight-inp" value="' + esc(wUts) + '" />' +
          '        <span class="input-group-text">%</span>' +
          '      </div>' +
          '    </div>' +
          '    <div class="col-6">' +
          '      <div class="input-group input-group-sm">' +
          '        <span class="input-group-text grade-weight-label">UAS</span>' +
          '        <input type="number" id="gr-was" min="0" max="100" step="1" class="form-control font-mono text-end gr-weight-inp" value="' + esc(wUas) + '" />' +
          '        <span class="input-group-text">%</span>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">' +
          '    <span class="small text-secondary">Default Admin: <span class="font-mono">' + esc(wDef.weight_tugas) + '/' + esc(wDef.weight_uh) + '/' + esc(wDef.weight_uts) + '/' + esc(wDef.weight_uas) + '%</span></span>' +
          '    <div class="d-flex flex-wrap align-items-center gap-1">' +
          '      <button type="button" id="btn-gr-save-weights" class="btn btn-sm btn-outline-success">Simpan Bobot</button>' +
          (activeWeights.is_custom
            ? '<button type="button" id="btn-gr-reset-weights" class="btn btn-sm btn-light border">Reset Default</button>'
            : '') +
          '    </div>' +
          '  </div>' +
          '</div>'
        : '';

      const gradeSubTabBar =
        '<div class="px-3 py-2 border-bottom bg-light d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '  <div class="segmented-bar grade-subtab-bar" role="tablist" aria-label="Komponen Entry Nilai">' +
        '    <button type="button" class="segmented-btn ' + (subTab === 'TUGAS' ? 'active' : '') + '" data-grsub="TUGAS">Tugas (T1–T10)</button>' +
        '    <button type="button" class="segmented-btn ' + (subTab === 'UH' ? 'active' : '') + '" data-grsub="UH">UH (UH1–UH4)</button>' +
        '    <button type="button" class="segmented-btn ' + (subTab === 'UTS' ? 'active' : '') + '" data-grsub="UTS">UTS</button>' +
        '    <button type="button" class="segmented-btn ' + (subTab === 'UAS' ? 'active' : '') + '" data-grsub="UAS">UAS</button>' +
        '  </div>' +
        '  <div class="small text-secondary">Gabungan Tugas, UH, UTS &amp; UAS dapat dilihat di menu <strong>Rekap Nilai Mapel</strong>.</div>' +
        '</div>';

      bodyHtml =
        '<div class="surface-card overflow-hidden">' +
        '  <div class="px-3 py-2 bg-light border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="small text-secondary">Bobot Aktif: Tugas <strong>' + esc(wTugas) + '%</strong> · UH <strong>' + esc(wUh) + '%</strong> · UTS <strong>' + esc(wUts) + '%</strong> · UAS <strong>' + esc(wUas) + '%</strong>' + (activeWeights.is_custom ? ' <span class="status-mark mark-info ms-1">Kustom Guru Mapel</span>' : ' <span class="text-secondary">(Default Admin)</span>') + '</div>' +
        '    <div class="d-flex flex-wrap gap-2">' +
        (subTab === 'TUGAS'
          ? '<button type="button" id="btn-toggle-task-notes" class="btn btn-sm btn-light border">' + (state.grades.showTaskNotes ? 'Sembunyikan Ket. Tugas' : 'Tampilkan Kolom Ket. Tugas') + '</button>'
          : '') +
        (canEditGrades
          ? '<button type="button" class="btn btn-sm btn-emerald" id="btn-gr-save"><i class="bi bi-check2-circle me-1"></i>Simpan Semua Nilai</button>'
          : '<span class="small text-secondary align-self-center">Entry Terkunci</span>') +
        '    </div>' +
        '  </div>' +
        weightEditorBar +
        gradeScheduleBanner +
        gradeSubTabBar +
        (canEditGrades && subTab === 'TUGAS'
          ? '<div class="px-3 py-2 border-bottom bg-white d-flex flex-wrap align-items-center gap-2">' +
            '  <span class="small fw-semibold text-secondary">Isi Keterangan Tugas Massal:</span>' +
            '  <select id="gr-bulk-note-idx" class="form-select form-select-sm" style="width:auto;">' + taskBulkOpts + '</select>' +
            '  <input type="text" id="gr-bulk-note-text" maxlength="160" class="form-control form-control-sm" style="max-width:280px;" placeholder="Contoh: Resume Bab 1 / Praktikum" value="' + esc(state.grades.bulkNoteText || '') + '" />' +
            '  <button type="button" id="btn-apply-bulk-note" class="btn btn-sm btn-outline-success">Terapkan ke Semua Siswa</button>' +
            '</div>'
          : '') +
        '  <div class="table-responsive"><table class="table table-sigap"><thead>' + subTableHead + '</thead><tbody>' + rowsHtml + '</tbody></table></div>' +
        '</div>';
    } else if (tab === 'recap') {
      const sum = state.grades.summary || {
        totalStudents: 0,
        gradedCount: 0,
        classAvg: null,
        maxScore: null,
        minScore: null,
        passedCount: 0,
        passRate: 0,
        kkm: 75,
      };
      const kpiHtml =
        '<div class="row g-3 mb-3">' +
        '  <div class="col-sm-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Siswa Dinilai</div><div class="kpi-value font-mono">' + esc(sum.gradedCount) + ' / ' + esc(sum.totalStudents) + '</div></div></div>' +
        '  <div class="col-sm-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Rata-Rata Kelas</div><div class="kpi-value font-mono text-success">' + esc(sum.classAvg ?? '-') + '</div></div></div>' +
        '  <div class="col-sm-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Tertinggi / Terendah</div><div class="kpi-value font-mono">' + esc(sum.maxScore ?? '-') + ' / ' + esc(sum.minScore ?? '-') + '</div></div></div>' +
        '  <div class="col-sm-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Ketuntasan (KKM ' + esc(sum.kkm) + ')</div><div class="kpi-value font-mono">' + esc(sum.passRate) + '% <span class="fs-6 text-secondary fw-normal">(' + esc(sum.passedCount) + ' siswa)</span></div></div></div>' +
        '</div>';

      const recapRowsHtml = state.grades.entries.length
        ? state.grades.entries
            .map(function (e, idx) {
              const filledNotes = [];
              for (let i = 1; i <= 10; i++) {
                const k = String(e['ket_tugas_' + i] || '').trim();
                if (k) filledNotes.push('T' + i + ': ' + k);
              }
              const na = e.nilai_akhir;
              const statusBadge =
                na === null || na === undefined
                  ? '<span class="status-mark mark-neutral">Belum Lengkap</span>'
                  : Number(na) >= sum.kkm
                  ? '<span class="status-mark mark-success">Tuntas</span>'
                  : '<span class="status-mark mark-danger">Belum Tuntas</span>';

              return (
                '<tr>' +
                '<td class="font-mono text-end">' + (idx + 1) + '</td>' +
                '<td class="font-mono">' + esc(e.nis) + '</td>' +
                '<td class="fw-semibold text-nowrap">' + esc(e.full_name) + '</td>' +
                '<td class="text-end font-mono">' + esc(e.avg_tugas ?? '-') + '</td>' +
                '<td class="text-end font-mono">' + esc(e.avg_uh ?? '-') + '</td>' +
                '<td class="text-end font-mono">' + esc(e.uts ?? '-') + '</td>' +
                '<td class="text-end font-mono">' + esc(e.uas ?? '-') + '</td>' +
                '<td class="text-end font-mono fw-bold text-success">' + esc(na ?? '-') + '</td>' +
                '<td class="text-center"><span class="status-mark ' + predikatBadgeClass(e.predikat) + '">' + esc(e.predikat || '-') + '</span></td>' +
                '<td>' + statusBadge + '</td>' +
                '<td class="small text-secondary">' + esc(filledNotes.length ? filledNotes.slice(0, 3).join(' · ') + (filledNotes.length > 3 ? ' (+' + (filledNotes.length - 3) + ')' : '') : '-') + '</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="11" class="text-center py-4 text-secondary small">Belum ada data nilai pada kelas dan mata pelajaran ini.</td></tr>';

      const taskDescRows = (state.grades.taskDescriptions || [])
        .map(function (t) {
          return (
            '<tr>' +
            '<td class="font-mono fw-semibold text-nowrap">T' + esc(t.index) + ' (' + esc(t.label) + ')</td>' +
            '<td class="small">' + esc(t.summary || '-') + '</td>' +
            '</tr>'
          );
        })
        .join('');

      bodyHtml =
        kpiHtml +
        '<div class="surface-card overflow-hidden mb-3">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="fw-semibold small">Rekapitulasi Nilai Akhir Per Siswa</div>' +
        '    <div class="small text-secondary">Bobot: Tugas ' + esc(resolveGradeWeightNum(activeWeights.weight_tugas, 30)) + '% · UH ' + esc(resolveGradeWeightNum(activeWeights.weight_uh, 30)) + '% · UTS ' + esc(resolveGradeWeightNum(activeWeights.weight_uts, 20)) + '% · UAS ' + esc(resolveGradeWeightNum(activeWeights.weight_uas, 20)) + '% · Skala: A (&ge;90) · B (80–89) · C (70–79) · D (&lt;70)</div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th class="text-end">No</th><th>NIS</th><th>Nama Siswa</th><th class="text-end">Rata Tugas</th><th class="text-end">Rata UH</th><th class="text-end">UTS</th><th class="text-end">UAS</th><th class="text-end">Nilai Akhir</th><th class="text-center">Pred</th><th>Ketuntasan</th><th>Catatan Tugas</th></tr></thead><tbody>' +
        recapRowsHtml +
        '  </tbody></table></div>' +
        '</div>' +
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom fw-semibold small">Daftar Keterangan Tugas (Tugas 1 s/d Tugas 10)</div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th style="width:160px;">Kolom</th><th>Topik / Keterangan Tugas</th></tr></thead><tbody>' +
        taskDescRows +
        '  </tbody></table></div>' +
        '</div>';
    } else {
      const subjects = state.grades.classRecap.subjects || [];
      const rows = state.grades.classRecap.rows || [];
      const subjHeaders = subjects
        .map(function (s) {
          return '<th class="text-end" title="' + esc(s.name) + '">' + esc(s.code || s.name.slice(0, 8)) + '</th>';
        })
        .join('');
      const classRowsHtml = rows.length
        ? rows
            .map(function (r, idx) {
              const cells = subjects
                .map(function (s) {
                  const v = r.scores && r.scores[s.id] !== undefined ? r.scores[s.id] : null;
                  return '<td class="text-end font-mono">' + esc(v ?? '-') + '</td>';
                })
                .join('');
              return (
                '<tr>' +
                '<td class="font-mono text-end">' + (idx + 1) + '</td>' +
                '<td class="font-mono">' + esc(r.nis) + '</td>' +
                '<td class="fw-semibold text-nowrap">' + esc(r.full_name) + '</td>' +
                cells +
                '<td class="text-end font-mono fw-bold text-success">' + esc(r.avg_overall ?? '-') + '</td>' +
                '<td class="text-center"><span class="status-mark ' + predikatBadgeClass(r.predikat) + '">' + esc(r.predikat || '-') + '</span></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="' + (subjects.length + 5) + '" class="text-center py-4 text-secondary small">Belum ada siswa pada kelas ini.</td></tr>';

      bodyHtml =
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="fw-semibold small">Rekap Nilai Akhir Lintas Mata Pelajaran</div>' +
        '    <div class="small text-secondary">Menampilkan nilai akhir setiap mapel untuk siswa aktif di kelas terpilih.</div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th class="text-end">No</th><th>NIS</th><th>Nama Siswa</th>' + subjHeaders + '<th class="text-end">Rata-Rata</th><th class="text-center">Pred</th></tr></thead><tbody>' +
        classRowsHtml +
        '  </tbody></table></div>' +
        '</div>';
    }

    const adminGradesTabBar = isAdmin
      ? '<div class="mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '  <div class="segmented-bar">' +
        '    <button type="button" class="segmented-btn ' + (tab === 'recap' ? 'active' : '') + '" data-grtab="recap">Rekap Nilai Mapel</button>' +
        '    <button type="button" class="segmented-btn ' + (tab === 'class_recap' ? 'active' : '') + '" data-grtab="class_recap">Rekap Lintas Mapel Kelas</button>' +
        '  </div>' +
        '</div>'
      : isPureBk
        ? '<div class="alert alert-info py-2 px-3 small mb-3"><i class="bi bi-eye me-1"></i><strong>Mode Rekap Nilai Lintas Mapel (Guru BK):</strong> Guru BK tidak mengajar mapel sehingga tidak dapat menginput nilai atau melihat rekap per mapel. Anda hanya dapat memantau rekap nilai lintas mapel pada kelas penugasan Anda: <strong>' +
          esc(gradeScope.label) +
          '</strong>.</div>'
        : tab !== 'input'
          ? '<div class="alert alert-light border py-2 px-3 small mb-3 text-secondary"><i class="bi bi-funnel me-1 text-success"></i><strong>' +
            (tab === 'class_recap' && isWaliKelas
              ? 'Cakupan Rekap Lintas Mapel Kelas (Khusus Kelas Perwalian Anda):'
              : 'Cakupan Kelas Rekap Nilai Anda:') +
            '</strong> ' +
            esc(
              clsListForUi.length
                ? clsListForUi.map((c) => c.name).join(', ')
                : tab === 'class_recap' && isWaliKelas
                  ? 'Belum ada kelas perwalian yang ditetapkan pada akun Anda'
                  : 'Belum ada kelas yang ditugaskan kepada Anda'
            ) +
            '</div>'
          : '';

    const filterDropdownsHtml =
      tab === 'class_recap'
        ? '<select id="gr-cls" class="form-select form-select-sm" style="width:auto;">' + clsOpts + '</select>'
        : isWaliKelas && tab === 'recap'
          ? '<select id="gr-cls" class="form-select form-select-sm" style="width:auto;">' + clsOpts + '</select>' +
            '<select id="gr-subj" class="form-select form-select-sm" style="width:auto;">' + subjOpts + '</select>'
          : '<select id="gr-subj" class="form-select form-select-sm" style="width:auto;">' + subjOpts + '</select>' +
            '<select id="gr-cls" class="form-select form-select-sm" style="width:auto;">' + clsOpts + '</select>';

    container.innerHTML =
      adminGradesTabBar +
      '<div class="surface-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
      '  <div class="d-flex flex-wrap align-items-center gap-2">' +
      filterDropdownsHtml +
      '    <select id="gr-sem" class="form-select form-select-sm" style="width:auto;"><option value="GANJIL"' + (state.grades.semester === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option><option value="GENAP"' + (state.grades.semester === 'GENAP' ? ' selected' : '') + '>Semester Genap</option></select>' +
      '    <select id="gr-year" class="form-select form-select-sm font-mono" style="width:auto;" title="Tahun Ajaran">' + buildAcademicYearOptionsHtml(state.grades.academicYear) + '</select>' +
      '  </div>' +
      '  <div class="d-flex flex-wrap gap-1">' +
      '    <button type="button" class="btn btn-sm btn-light border btn-gr-exp" data-fmt="docx" data-mode="' + exportMode + '">Word (.docx)</button>' +
      '    <button type="button" class="btn btn-sm btn-light border btn-gr-exp" data-fmt="xlsx" data-mode="' + exportMode + '">Excel (.xlsx)</button>' +
      '    <button type="button" class="btn btn-sm btn-light border btn-gr-exp" data-fmt="pdf" data-mode="' + exportMode + '">PDF</button>' +
      '    <button type="button" class="btn btn-sm btn-light border" id="btn-gr-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
      '  </div>' +
      '</div>' +
      bodyHtml;

    syncAdminSidebarHighlight();

    container.querySelectorAll('[data-grtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.grades.tab = btn.getAttribute('data-grtab');
        renderGrades(container);
      });
    });

    container.querySelectorAll('[data-grsub]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.grades.inputSubTab = btn.getAttribute('data-grsub') || 'TUGAS';
        renderGrades(container, { skipFetch: true });
      });
    });

    const subjEl = document.getElementById('gr-subj');
    if (subjEl) {
      subjEl.addEventListener('change', function (e) {
        state.grades.subjectId = e.target.value;
        renderGrades(container);
      });
    }
    document.getElementById('gr-cls').addEventListener('change', function (e) {
      state.grades.classId = e.target.value;
      renderGrades(container);
    });
    document.getElementById('gr-sem').addEventListener('change', function (e) {
      state.grades.semester = e.target.value;
      renderGrades(container);
    });
    document.getElementById('gr-year').addEventListener('change', function (e) {
      state.grades.academicYear = e.target.value.trim() || state.settings.active_academic_year || '2026/2027';
      renderGrades(container);
    });

    const toggleNotesBtn = document.getElementById('btn-toggle-task-notes');
    if (toggleNotesBtn) {
      toggleNotesBtn.addEventListener('click', function () {
        state.grades.showTaskNotes = !state.grades.showTaskNotes;
        renderGrades(container, { skipFetch: true });
      });
    }

    const bulkIdxEl = document.getElementById('gr-bulk-note-idx');
    const bulkTextEl = document.getElementById('gr-bulk-note-text');
    const bulkApplyBtn = document.getElementById('btn-apply-bulk-note');
    if (bulkIdxEl && bulkTextEl && bulkApplyBtn) {
      bulkIdxEl.addEventListener('change', function () {
        state.grades.bulkNoteIdx = bulkIdxEl.value;
      });
      bulkTextEl.addEventListener('input', function () {
        state.grades.bulkNoteText = bulkTextEl.value;
      });
      bulkApplyBtn.addEventListener('click', function () {
        const idx = bulkIdxEl.value;
        const txt = bulkTextEl.value.trim();
        state.grades.entries.forEach(function (entry) {
          entry['ket_tugas_' + idx] = txt;
        });
        state.grades.showTaskNotes = true;
        showToast('Keterangan Tugas ' + idx + ' diterapkan ke seluruh siswa. Klik Simpan Semua Nilai untuk menyimpan.', 'success');
        renderGrades(container, { skipFetch: true });
      });
    }

    function readWeightInputs() {
      const wtEl = document.getElementById('gr-wt');
      const wuEl = document.getElementById('gr-wu');
      const wtsEl = document.getElementById('gr-wts');
      const wasEl = document.getElementById('gr-was');
      if (!wtEl || !wuEl || !wtsEl || !wasEl) return null;
      return {
        weight_tugas: Number(wtEl.value),
        weight_uh: Number(wuEl.value),
        weight_uts: Number(wtsEl.value),
        weight_uas: Number(wasEl.value),
      };
    }

    function recomputeVisibleGradeRows(weightObj) {
      state.grades.entries.forEach(function (entry, idx) {
        const metrics = computeClientGradeMetrics(entry, weightObj);
        const rowEl = container.querySelector('tr[data-row-idx="' + idx + '"]');
        if (rowEl) {
          const avgT = rowEl.querySelector('.gr-avg-tugas');
          const avgU = rowEl.querySelector('.gr-avg-uh');
          const fin = rowEl.querySelector('.gr-final-cell');
          const pred = rowEl.querySelector('.gr-pred-cell');
          if (avgT) avgT.textContent = metrics.avg_tugas ?? '-';
          if (avgU) avgU.textContent = metrics.avg_uh ?? '-';
          if (fin) fin.textContent = metrics.nilai_akhir ?? '-';
          if (pred) {
            pred.innerHTML =
              '<span class="status-mark ' +
              predikatBadgeClass(metrics.predikat) +
              '">' +
              esc(metrics.predikat) +
              '</span>';
          }
        }
      });
    }

    container.querySelectorAll('.gr-weight-inp').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const w = readWeightInputs();
        if (!w) return;
        const total = w.weight_tugas + w.weight_uh + w.weight_uts + w.weight_uas;
        const totalEl = document.getElementById('gr-w-total');
        const isValid =
          [w.weight_tugas, w.weight_uh, w.weight_uts, w.weight_uas].every(
            (n) => Number.isFinite(n) && n >= 0 && n <= 100
          ) && Math.abs(total - 100) <= 0.01;
        if (totalEl) {
          totalEl.textContent = 'Total: ' + (Number.isFinite(total) ? Number(total.toFixed(2)) : 0) + '%';
          totalEl.className = 'small font-mono fw-bold ' + (isValid ? 'text-success' : 'text-danger');
        }
        if (isValid) {
          state.grades.weights = Object.assign({}, state.grades.weights || {}, w);
          recomputeVisibleGradeRows(w);
        }
      });
    });

    const saveWeightsBtn = document.getElementById('btn-gr-save-weights');
    if (saveWeightsBtn) {
      saveWeightsBtn.addEventListener('click', async function () {
        const w = readWeightInputs();
        if (!w) return;
        const list = [w.weight_tugas, w.weight_uh, w.weight_uts, w.weight_uas];
        if (list.some((n) => !Number.isFinite(n) || n < 0 || n > 100)) {
          showToast('Setiap bobot penilaian harus bernilai antara 0 sampai 100.', 'warning');
          return;
        }
        const total = w.weight_tugas + w.weight_uh + w.weight_uts + w.weight_uas;
        if (Math.abs(total - 100) > 0.01) {
          showToast('Total bobot Tugas + UH + UTS + UAS harus tepat 100%.', 'warning');
          return;
        }
        try {
          const res = await api.request('/grades/weights', {
            method: 'PUT',
            body: {
              subject_id: Number(state.grades.subjectId),
              class_id: Number(state.grades.classId),
              semester: state.grades.semester,
              academic_year: state.grades.academicYear,
              weight_tugas: w.weight_tugas,
              weight_uh: w.weight_uh,
              weight_uts: w.weight_uts,
              weight_uas: w.weight_uas,
            },
          });
          state.grades.weights = res.weights || state.grades.weights;
          showToast('Pembobotan nilai mata pelajaran berhasil disimpan.', 'success');
          renderGrades(container, { skipFetch: true });
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    const resetWeightsBtn = document.getElementById('btn-gr-reset-weights');
    if (resetWeightsBtn) {
      resetWeightsBtn.addEventListener('click', async function () {
        try {
          const res = await api.request(
            '/grades/weights?subjectId=' +
              encodeURIComponent(state.grades.subjectId) +
              '&classId=' +
              encodeURIComponent(state.grades.classId) +
              '&semester=' +
              encodeURIComponent(state.grades.semester) +
              '&academicYear=' +
              encodeURIComponent(state.grades.academicYear),
            { method: 'DELETE' }
          );
          state.grades.weights = res.weights || state.grades.weights;
          showToast('Bobot dikembalikan ke default Administrator.', 'success');
          renderGrades(container, { skipFetch: true });
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    container.querySelectorAll('.gr-cell, .gr-note').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const idx = Number(inp.getAttribute('data-idx'));
        const field = inp.getAttribute('data-field');
        const entry = state.grades.entries[idx];
        if (!entry) return;
        entry[field] = inp.value;

        if (inp.classList.contains('gr-cell')) {
          const v = inp.value === '' ? null : Number(inp.value);
          inp.classList.toggle('is-invalid', v !== null && (!Number.isFinite(v) || v < 0 || v > 100));
          const metrics = computeClientGradeMetrics(entry);
          const rowEl = container.querySelector('tr[data-row-idx="' + idx + '"]');
          if (rowEl) {
            const avgT = rowEl.querySelector('.gr-avg-tugas');
            const avgU = rowEl.querySelector('.gr-avg-uh');
            const fin = rowEl.querySelector('.gr-final-cell');
            const pred = rowEl.querySelector('.gr-pred-cell');
            if (avgT) avgT.textContent = metrics.avg_tugas ?? '-';
            if (avgU) avgU.textContent = metrics.avg_uh ?? '-';
            if (fin) fin.textContent = metrics.nilai_akhir ?? '-';
            if (pred) {
              pred.innerHTML =
                '<span class="status-mark ' +
                predikatBadgeClass(metrics.predikat) +
                '">' +
                esc(metrics.predikat) +
                '</span>';
            }
          }
        }
      });
    });

    const saveGrBtn = document.getElementById('btn-gr-save');
    if (saveGrBtn) {
      saveGrBtn.addEventListener('click', async function () {
        const w = readWeightInputs();
        let weightPayload;
        if (w) {
          const list = [w.weight_tugas, w.weight_uh, w.weight_uts, w.weight_uas];
          const total = w.weight_tugas + w.weight_uh + w.weight_uts + w.weight_uas;
          if (list.some((n) => !Number.isFinite(n) || n < 0 || n > 100) || Math.abs(total - 100) > 0.01) {
            showToast('Periksa bobot penilaian: total Tugas + UH + UTS + UAS harus tepat 100%.', 'warning');
            return;
          }
          weightPayload = w;
        }
        try {
          await api.request('/grades/bulk', {
            method: 'POST',
            body: {
              subject_id: Number(state.grades.subjectId),
              class_id: Number(state.grades.classId),
              semester: state.grades.semester,
              academic_year: state.grades.academicYear,
              weights: weightPayload,
              entries: state.grades.entries,
            },
          });
          showToast('Seluruh nilai dan keterangan tugas berhasil disimpan.', 'success');
          renderGrades(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    container.querySelectorAll('.btn-gr-exp').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!state.grades.classId || (tab !== 'class_recap' && !state.grades.subjectId)) {
          showToast('Belum ada kelas atau mata pelajaran yang dapat diekspor.', 'warning');
          return;
        }
        const fmt = btn.getAttribute('data-fmt');
        const mode = btn.getAttribute('data-mode') || 'detail';
        const q =
          'mode=' +
          encodeURIComponent(mode) +
          '&subjectId=' +
          encodeURIComponent(state.grades.subjectId) +
          '&classId=' +
          encodeURIComponent(state.grades.classId) +
          '&semester=' +
          encodeURIComponent(state.grades.semester) +
          '&academicYear=' +
          encodeURIComponent(state.grades.academicYear);
        const fnamePrefix =
          mode === 'class-recap'
            ? 'rekap-nilai-kelas'
            : mode === 'rekap'
            ? 'rekap-nilai-mapel'
            : 'daftar-nilai-mansageka';
        downloadWithAuth('/grades/export/' + fmt + '?' + q, fnamePrefix + '.' + fmt);
      });
    });

    document.getElementById('btn-gr-print').addEventListener('click', function () {
      if (!state.grades.classId || (tab !== 'class_recap' && !state.grades.subjectId)) {
        showToast('Belum ada kelas atau mata pelajaran untuk pratinjau cetak.', 'warning');
        return;
      }
      const subj = state.subjects.find((s) => String(s.id) === String(state.grades.subjectId));
      const cls = state.classes.find((c) => String(c.id) === String(state.grades.classId));
      const metaSub =
        'Semester ' +
        esc(state.grades.semester) +
        ' · Tahun Ajaran ' +
        esc(state.grades.academicYear);

      if (tab === 'class_recap') {
        const subjects = state.grades.classRecap.subjects || [];
        const rows = state.grades.classRecap.rows || [];
        const ths = subjects.map((s) => '<th>' + esc(s.code || s.name.slice(0, 8)) + '</th>').join('');
        const trs = rows
          .map(function (r, idx) {
            const tds = subjects
              .map((s) => '<td class="text-end">' + esc(r.scores && r.scores[s.id] !== undefined ? r.scores[s.id] ?? '-' : '-') + '</td>')
              .join('');
            return (
              '<tr><td class="text-end">' +
              (idx + 1) +
              '</td><td>' +
              esc(r.nis) +
              '</td><td>' +
              esc(r.full_name) +
              '</td>' +
              tds +
              '<td class="text-end"><strong>' +
              esc(r.avg_overall ?? '-') +
              '</strong></td><td class="text-center">' +
              esc(r.predikat || '-') +
              '</td></tr>'
            );
          })
          .join('');
        openPrintPreview(
          'REKAP NILAI LINTAS MATA PELAJARAN — KELAS ' + (cls ? cls.name : ''),
          '<div class="text-center small mb-2">' + metaSub + '</div>' +
            '<table class="table table-bordered table-sm" style="font-size:11px;"><thead><tr><th>No</th><th>NIS</th><th>Nama Siswa</th>' +
            ths +
            '<th>Rata2</th><th>Pred</th></tr></thead><tbody>' +
            trs +
            '</tbody></table>'
        );
        return;
      }

      const activeNotes = (state.grades.taskDescriptions || []).filter((t) => t.notes.length > 0);
      const notesHtml = activeNotes.length
        ? '<div class="mt-3" style="font-size:11px;"><strong>Keterangan Tugas:</strong><ul class="mb-0 ps-3">' +
          activeNotes.map((t) => '<li>' + esc(t.label) + ': ' + esc(t.summary) + '</li>').join('') +
          '</ul></div>'
        : '';

      if (tab === 'recap') {
        const sum = state.grades.summary || {};
        openPrintPreview(
          'REKAPITULASI NILAI AKHIR ' + (subj ? subj.name.toUpperCase() : '') + ' — KELAS ' + (cls ? cls.name : ''),
          '<div class="text-center small mb-2">' + metaSub + '</div>' +
            '<table class="table table-bordered table-sm" style="font-size:11px;"><thead><tr><th>No</th><th>NIS</th><th>Nama Siswa</th><th>Rata Tugas</th><th>Rata UH</th><th>UTS</th><th>UAS</th><th>Akhir</th><th>Pred</th><th>Ketuntasan</th></tr></thead><tbody>' +
            state.grades.entries
              .map(function (e, idx) {
                const status =
                  e.nilai_akhir === null || e.nilai_akhir === undefined
                    ? 'Belum Lengkap'
                    : Number(e.nilai_akhir) >= 75
                    ? 'Tuntas'
                    : 'Belum Tuntas';
                return (
                  '<tr><td class="text-end">' +
                  (idx + 1) +
                  '</td><td>' +
                  esc(e.nis) +
                  '</td><td>' +
                  esc(e.full_name) +
                  '</td><td class="text-end">' +
                  esc(e.avg_tugas ?? '-') +
                  '</td><td class="text-end">' +
                  esc(e.avg_uh ?? '-') +
                  '</td><td class="text-end">' +
                  esc(e.uts ?? '-') +
                  '</td><td class="text-end">' +
                  esc(e.uas ?? '-') +
                  '</td><td class="text-end"><strong>' +
                  esc(e.nilai_akhir ?? '-') +
                  '</strong></td><td class="text-center">' +
                  esc(e.predikat || '-') +
                  '</td><td>' +
                  esc(status) +
                  '</td></tr>'
                );
              })
              .join('') +
            '</tbody><tfoot><tr class="fw-bold"><td colspan="7" class="text-end">RATA-RATA KELAS / KETUNTASAN</td><td class="text-end">' +
            esc(sum.classAvg ?? '-') +
            '</td><td colspan="2" class="text-center">' +
            esc(sum.passRate ?? 0) +
            '% Tuntas</td></tr></tfoot></table>' +
            notesHtml
        );
        return;
      }

      openPrintPreview(
        'DAFTAR NILAI DETAIL ' + (subj ? subj.name.toUpperCase() : '') + ' — KELAS ' + (cls ? cls.name : ''),
        '<div class="text-center small mb-2">' + metaSub + '</div>' +
          '<table class="table table-bordered table-sm" style="font-size:10.5px;"><thead><tr><th>NIS</th><th>Nama</th><th>T1</th><th>T2</th><th>T3</th><th>T4</th><th>T5</th><th>T6</th><th>T7</th><th>T8</th><th>T9</th><th>T10</th><th>UH1</th><th>UH2</th><th>UH3</th><th>UH4</th><th>UTS</th><th>UAS</th><th>Akhir</th><th>Pred</th></tr></thead><tbody>' +
          state.grades.entries
            .map(function (e) {
              const m = computeClientGradeMetrics(e);
              let cols = '<td>' + esc(e.nis) + '</td><td>' + esc(e.full_name) + '</td>';
              for (let i = 1; i <= 10; i++) cols += '<td class="text-end">' + esc(e['tugas_' + i] ?? '-') + '</td>';
              for (let i = 1; i <= 4; i++) cols += '<td class="text-end">' + esc(e['uh_' + i] ?? '-') + '</td>';
              cols +=
                '<td class="text-end">' +
                esc(e.uts ?? '-') +
                '</td><td class="text-end">' +
                esc(e.uas ?? '-') +
                '</td><td class="text-end"><strong>' +
                esc(m.nilai_akhir ?? '-') +
                '</strong></td><td class="text-center">' +
                esc(m.predikat) +
                '</td>';
              return '<tr>' + cols + '</tr>';
            })
            .join('') +
          '</tbody></table>' +
          notesHtml
      );
    });
  }

  // ===========================================================================
  // VIEW 4: PEMBINAAN BERJENJANG (PELANGGARAN, POSITIF, PRESTASI)
  // ===========================================================================
  function renderStageStepper(c) {
    const steps = [
      { code: 'GURU_MAPEL', label: '1. Guru Mapel', count: c.mapel_count, max: 3 },
      { code: 'WALI_KELAS', label: '2. Wali Kelas', count: c.walikelas_count, max: 3 },
      { code: 'GURU_BK', label: '3. Guru BK', count: c.bk_count, max: 3 },
      { code: 'KEPALA_MADRASAH', label: '4. Kepmad', count: c.current_stage === 'SELESAI' && c.decided_by ? 1 : 0, max: 1 },
    ];
    const order = ['GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH', 'SELESAI'];
    const curIdx = order.indexOf(c.current_stage);

    return (
      '<div class="d-flex flex-wrap align-items-center gap-2 mt-2 pt-2 border-top small font-mono">' +
      steps
        .map(function (st, idx) {
          const isCurrent = c.current_stage === st.code;
          const isSkippedStage1 = st.code === 'GURU_MAPEL' && Boolean(c.direct_to_walikelas);
          const isDone = !isSkippedStage1 && (curIdx > idx || c.current_stage === 'SELESAI');
          const cls = isSkippedStage1
            ? 'text-secondary text-decoration-line-through opacity-75'
            : isCurrent
            ? 'text-success fw-bold'
            : isDone
            ? 'text-slate-900 fw-semibold'
            : 'text-secondary';
          const suffix = isSkippedStage1
            ? ' (Langsung Tahap 2)'
            : st.max > 1
            ? ' (' + esc(st.count) + '/' + st.max + ')'
            : '';
          return (
            '<span class="' + cls + '">' + esc(st.label) + suffix + '</span>' +
            (idx < steps.length - 1 ? '<span class="text-secondary" aria-hidden="true">→</span>' : '')
          );
        })
        .join('') +
      '</div>'
    );
  }

  function buildStudentCoachingHistoryPrintHtml(report) {
    const st = report.student || {};
    const cls = report.classInfo || {};
    const sum = report.summary || {};
    const cases = Array.isArray(report.cases) ? report.cases : [];
    const positives = Array.isArray(report.positives) ? report.positives : [];
    const achievements = Array.isArray(report.achievements) ? report.achievements : [];
    const semLabel =
      report.semester === 'GANJIL'
        ? 'Semester Ganjil'
        : report.semester === 'GENAP'
        ? 'Semester Genap'
        : 'Semua Semester';
    const yearLabel = (report.settings && report.settings.active_academic_year) || '2026/2027';
    const escMap = {
      TIDAK: 'Tetap di Tahap Berjalan',
      WALI_KELAS: 'Dieskalasi ke Tahap 2 (Wali Kelas)',
      GURU_BK: 'Dieskalasi ke Tahap 3 (Guru BK)',
      KEPALA_MADRASAH: 'Dieskalasi ke Tahap 4 (Kepala Madrasah)',
      SELESAI: 'Selesai / Tuntas',
    };

    const identityRows = [
      ['Nama Peserta Didik', st.full_name || '-'],
      ['NIS / NISN', (st.nis || '-') + (st.nisn ? ' / ' + st.nisn : '')],
      ['Kelas / Jenjang', (st.class_name || cls.name || '-') + (cls.grade_level ? ' (Kelas ' + cls.grade_level + ')' : '')],
      ['Jenis Kelamin', st.gender === 'P' ? 'Perempuan' : 'Laki-laki'],
      ['Wali Kelas', cls.homeroom_teacher_name || '-'],
      ['Orang Tua / Wali', (st.parent_name || '-') + (st.parent_phone ? ' (' + st.parent_phone + ')' : '')],
      ['Periode Rekap', 'Tahun Ajaran ' + yearLabel + ' · ' + semLabel],
    ];

    const casesHtml = cases.length
      ? cases
          .map(function (c, idx) {
            const decText =
              c.final_decision && c.final_decision !== 'BELUM_ADA'
                ? DECISION_LABELS[c.final_decision] || c.final_decision
                : '-';
            const mins = Array.isArray(c.minutes) ? c.minutes : [];
            const minsTable = mins.length
              ? '<table class="table table-bordered table-sm mb-2" style="font-size:10.5px;">' +
                '  <thead><tr style="background:#f1f5f9;"><th style="width:18%;">No. BA &amp; Tanggal</th><th style="width:22%;">Tahap &amp; Petugas</th><th style="width:40%;">Uraian Pembinaan &amp; Tindak Lanjut</th><th style="width:20%;">Status / Eskalasi</th></tr></thead>' +
                '  <tbody>' +
                mins
                  .map(function (m) {
                    return (
                      '<tr>' +
                      '  <td class="font-mono">' + esc(m.document_number || '-') + '<br/>' + esc(m.action_date || '-') + '</td>' +
                      '  <td><strong>' + esc(STAGE_LABELS[m.stage] || m.stage) + ' (Ke-' + esc(m.handling_sequence || 1) + ')</strong><br/>Petugas: ' + esc(m.handler_name || '-') + '<br/>Orang Tua: ' + (m.parent_present ? 'Hadir' : 'Tidak Hadir') + '</td>' +
                      '  <td>' + esc(m.summary || '-') +
                      (m.follow_up_plan ? '<br/><strong>Tindak Lanjut:</strong> ' + esc(m.follow_up_plan) : '') +
                      (m.student_commitment ? '<br/><strong>Komitmen Siswa:</strong> ' + esc(m.student_commitment) : '') +
                      '  </td>' +
                      '  <td>' + esc(escMap[m.escalated_to] || m.escalated_to || '-') + '</td>' +
                      '</tr>'
                    );
                  })
                  .join('') +
                '  </tbody></table>'
              : '<div style="font-size:10.5px;color:#64748b;margin-bottom:8px;font-style:italic;">Belum ada Berita Acara penanganan tercatat untuk kasus ini.</div>';

            return (
              '<div style="margin-bottom:10px;">' +
              '  <div style="font-size:11.5px;font-weight:700;">' +
              (idx + 1) + '. [' + esc(c.occurred_on || '-') + '] Pelanggaran ' + esc(c.severity || '-') + ' — ' + esc(c.manual_criteria || '-') +
              '  </div>' +
              '  <div style="font-size:10.5px;color:#334155;margin-bottom:4px;">' +
              '    Tahap Saat Ini: <strong>' + esc(STAGE_LABELS[c.current_stage] || c.current_stage) + '</strong> · ' +
              '    Eskalasi (M/W/BK): <span class="font-mono">' + esc((c.mapel_count || 0) + '/3 · ' + (c.walikelas_count || 0) + '/3 · ' + (c.bk_count || 0) + '/3') + '</span> · ' +
              '    Keputusan Akhir: <strong>' + esc(decText) + '</strong>' +
              (c.description ? '<br/>Kronologi: ' + esc(c.description) : '') +
              '  </div>' +
              minsTable +
              '</div>'
            );
          })
          .join('')
      : '<p style="font-size:11px;color:#475569;font-style:italic;">Tidak terdapat catatan kasus pelanggaran pada periode rekap ini.</p>';

    const posHtml = positives.length
      ? '<table class="table table-bordered table-sm" style="font-size:10.5px;">' +
        '  <thead><tr style="background:#f1f5f9;"><th style="width:6%;">No</th><th style="width:15%;">Tanggal</th><th style="width:16%;">Aspek</th><th>Kriteria &amp; Uraian</th><th style="width:20%;">Pencatat</th></tr></thead>' +
        '  <tbody>' +
        positives
          .map(function (p, i) {
            return (
              '<tr><td class="text-end">' + (i + 1) + '</td><td class="font-mono">' + esc(p.recorded_on || '-') + '</td><td>' + esc(p.aspect || '-') + '</td><td>' + esc(p.manual_criteria || '-') + (p.description ? ' — ' + esc(p.description) : '') + '</td><td>' + esc(p.recorder_name || '-') + '</td></tr>'
            );
          })
          .join('') +
        '  </tbody></table>'
      : '<p style="font-size:11px;color:#475569;font-style:italic;">Belum ada catatan perilaku positif pada periode rekap ini.</p>';

    const achHtml = achievements.length
      ? '<table class="table table-bordered table-sm" style="font-size:10.5px;">' +
        '  <thead><tr style="background:#f1f5f9;"><th style="width:6%;">No</th><th style="width:15%;">Tanggal</th><th style="width:16%;">Tingkat</th><th>Kejuaraan &amp; Capaian</th><th style="width:20%;">Wali Kelas</th></tr></thead>' +
        '  <tbody>' +
        achievements
          .map(function (a, i) {
            return (
              '<tr><td class="text-end">' + (i + 1) + '</td><td class="font-mono">' + esc(a.achieved_on || '-') + '</td><td>' + esc(a.level || '-') + '</td><td>' + esc(a.title || '-') + ' — <strong>' + esc(a.rank_result || '-') + '</strong>' + (a.organizer ? ' (' + esc(a.organizer) + ')' : '') + '</td><td>' + esc(a.recorder_name || '-') + '</td></tr>'
            );
          })
          .join('') +
        '  </tbody></table>'
      : '<p style="font-size:11px;color:#475569;font-style:italic;">Belum ada catatan prestasi siswa pada periode rekap ini.</p>';

    return (
      '<div class="text-center small text-secondary mb-3" style="font-size:11px;">' +
      esc((report.settings && report.settings.school_name) || 'MAN 1 Gunungkidul') +
      ' · Tahun Ajaran ' + esc(yearLabel) + ' · ' + esc(semLabel) +
      '</div>' +
      '<div style="font-size:11.5px;font-weight:700;margin-bottom:4px;">A. IDENTITAS PESERTA DIDIK</div>' +
      '<table class="table table-bordered table-sm mb-3" style="font-size:11px;"><tbody>' +
      identityRows
        .map(function (pair) {
          return '<tr><th style="width:28%;background:#f8fafc;">' + esc(pair[0]) + '</th><td>' + esc(pair[1]) + '</td></tr>';
        })
        .join('') +
      '</tbody></table>' +
      '<div style="font-size:11.5px;font-weight:700;margin-bottom:4px;">B. RINGKASAN PEMBINAAN BERJENJANG</div>' +
      '<table class="table table-bordered table-sm mb-3 text-center" style="font-size:10.5px;">' +
      '  <thead><tr style="background:#f1f5f9;"><th>Total Kasus Pelanggaran</th><th>Total Berita Acara</th><th>Catatan Positif</th><th>Prestasi Siswa</th></tr></thead>' +
      '  <tbody><tr>' +
      '    <td><strong>' + esc(sum.totalCases || 0) + ' kasus</strong><br/><span style="color:#475569;">Ringan: ' + esc(sum.severityRingan || 0) + ' · Sedang: ' + esc(sum.severitySedang || 0) + ' · Berat: ' + esc(sum.severityBerat || 0) + '</span></td>' +
      '    <td><strong>' + esc(sum.totalMinutes || 0) + ' BA</strong><br/><span style="color:#475569;">Mapel: ' + esc(sum.stageMapelMinutes || 0) + ' · Wali: ' + esc(sum.stageWaliMinutes || 0) + ' · BK: ' + esc(sum.stageBkMinutes || 0) + ' · Kepmad: ' + esc(sum.stageKepmadMinutes || 0) + '</span></td>' +
      '    <td><strong>' + esc(sum.totalPositives || 0) + '</strong> catatan</td>' +
      '    <td><strong>' + esc(sum.totalAchievements || 0) + '</strong> prestasi</td>' +
      '  </tr></tbody>' +
      '</table>' +
      '<div style="font-size:11.5px;font-weight:700;margin-bottom:6px;">C. RIWAYAT KASUS PELANGGARAN &amp; PENANGANAN BERJENJANG</div>' +
      casesHtml +
      '<div style="font-size:11.5px;font-weight:700;margin:10px 0 4px;">D. RIWAYAT CATATAN PERILAKU POSITIF</div>' +
      posHtml +
      '<div style="font-size:11.5px;font-weight:700;margin:10px 0 4px;">E. RIWAYAT PRESTASI PESERTA DIDIK</div>' +
      achHtml
    );
  }

  async function openStudentCoachingHistoryPrintPreview(studentId, semester) {
    try {
      const qs = semester ? '?semester=' + encodeURIComponent(semester) : '';
      const res = await api.request('/coaching/student-history/' + Number(studentId) + qs);
      if (!res || !res.report) {
        showToast('Data riwayat pembinaan siswa tidak ditemukan.', 'warning');
        return;
      }
      openPrintPreview(
        'REKAPITULASI RIWAYAT PEMBINAAN BERJENJANG PESERTA DIDIK',
        buildStudentCoachingHistoryPrintHtml(res.report),
        { dualSignature: res.report.dualSignature }
      );
    } catch (err) {
      showToast(err.message || 'Gagal memuat pratinjau cetak riwayat pembinaan siswa.', 'danger');
    }
  }

  async function renderCoaching(container) {
    const isAdmin = hasRole('ADMIN');
    const recapScope = getStudentCoachingRecapScope();
    if (state.coaching.tab === 'student_recap' && !recapScope.allowed) {
      state.coaching.tab = 'cases';
    }
    const tab = state.coaching.tab;
    const searchQ = (state.coaching.searchText || '').trim().toLowerCase();
    if (!isAdmin && !state.coaching.semester) {
      state.coaching.semester = state.settings.active_semester || 'GANJIL';
    }
    const activeCoachingSem = state.coaching.semester || '';
    const coachingSemSelectHtml =
      '<select id="cc-semester" class="form-select form-select-sm" style="width:auto;" title="Pilih Semester">' +
      (isAdmin ? '  <option value=""' + (!activeCoachingSem ? ' selected' : '') + '>Semua Semester</option>' : '') +
      '  <option value="GANJIL"' + (activeCoachingSem === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option>' +
      '  <option value="GENAP"' + (activeCoachingSem === 'GENAP' ? ' selected' : '') + '>Semester Genap</option>' +
      '</select>';
    let bodyHtml = '';

    if (tab === 'cases') {
      const qs = [];
      if (activeCoachingSem) qs.push('semester=' + encodeURIComponent(activeCoachingSem));
      if (state.coaching.stageFilter) qs.push('stage=' + encodeURIComponent(state.coaching.stageFilter));
      if (state.coaching.severityFilter) qs.push('severity=' + encodeURIComponent(state.coaching.severityFilter));
      const res = await api.request('/coaching/cases' + (qs.length ? '?' + qs.join('&') : ''));
      const allCases = res.cases || [];
      state.coaching.cases = allCases;

      const filteredCases = searchQ
        ? allCases.filter(function (c) {
            return (
              (c.student_name || '').toLowerCase().includes(searchQ) ||
              (c.nis || '').toLowerCase().includes(searchQ) ||
              (c.class_name || '').toLowerCase().includes(searchQ) ||
              (c.manual_criteria || '').toLowerCase().includes(searchQ)
            );
          })
        : allCases;

      const activeCases = allCases.filter((c) => c.current_stage !== 'SELESAI');
      const mapelWaliCount = allCases.filter(
        (c) => c.current_stage === 'GURU_MAPEL' || c.current_stage === 'WALI_KELAS'
      ).length;
      const bkKepmadCount = allCases.filter(
        (c) => c.current_stage === 'GURU_BK' || c.current_stage === 'KEPALA_MADRASAH'
      ).length;
      const doneCount = allCases.filter((c) => c.current_stage === 'SELESAI').length;

      const kpiStrip =
        '<div class="row g-3 mb-3">' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Kasus Aktif</div><div class="kpi-value font-mono">' + esc(activeCases.length) + '</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Tahap Mapel &amp; Wali</div><div class="kpi-value font-mono">' + esc(mapelWaliCount) + '</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Eskalasi BK &amp; Kepmad</div><div class="kpi-value font-mono text-danger">' + esc(bkKepmadCount) + '</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3"><div class="kpi-label">Pembinaan Tuntas</div><div class="kpi-value font-mono text-success">' + esc(doneCount) + '</div></div></div>' +
        '</div>';

      const cards = filteredCases.length
        ? filteredCases
            .map(function (c) {
              const sevColor =
                c.severity === 'BERAT'
                  ? 'text-danger fw-semibold'
                  : c.severity === 'SEDANG'
                  ? 'text-warning-emphasis fw-semibold'
                  : 'text-primary fw-semibold';
              const canHandleCurrent = !isAdmin && canHandleCoachingCase(c);
              let delegationNote = '';
              if (c.current_stage === 'WALI_KELAS') {
                if (c.delegated_from_mapel) {
                  const dm = c.mapel_delegation_minute;
                  delegationNote =
                    '<div class="small text-success mt-1"><i class="bi bi-check-circle me-1"></i>Pelimpahan resmi dari Guru Mapel tercatat' +
                    (dm && dm.document_number ? ' (' + esc(dm.document_number) + ' · ' + esc(dm.action_date) + ')' : '') +
                    ' — Wali Kelas dapat menangani.</div>';
                } else if (c.direct_to_walikelas) {
                  const srcLabel =
                    c.direct_walikelas_source === 'KEPALA_MADRASAH'
                      ? 'Pelimpahan otomatis dari pencatatan Kepala Madrasah'
                      : c.direct_walikelas_source === 'GURU_BK'
                      ? 'Pelimpahan otomatis dari pencatatan Guru BK'
                      : 'Pencatatan langsung oleh Wali Kelas pada siswa kelas perwaliannya';
                  delegationNote =
                    '<div class="small text-success mt-1"><i class="bi bi-check-circle me-1"></i>' +
                    esc(srcLabel) +
                    ' (' + esc(c.reporter_name || 'Petugas') + ') — langsung masuk penanganan Tahap 2 (Wali Kelas).</div>';
                } else {
                  delegationNote =
                    '<div class="small text-danger mt-1"><i class="bi bi-lock me-1"></i>Terkunci: Belum tercatat pelimpahan resmi dari Guru Mapel — Wali Kelas belum dapat menangani.</div>';
                }
              } else if (c.current_stage === 'GURU_BK') {
                if (c.delegated_from_walikelas) {
                  const dw = c.walikelas_delegation_minute;
                  delegationNote =
                    '<div class="small text-success mt-1"><i class="bi bi-check-circle me-1"></i>Pelimpahan resmi dari Wali Kelas tercatat' +
                    (dw && dw.document_number ? ' (' + esc(dw.document_number) + ' · ' + esc(dw.action_date) + ')' : '') +
                    '.</div>';
                } else {
                  delegationNote =
                    '<div class="small text-danger mt-1"><i class="bi bi-lock me-1"></i>Terkunci: Guru BK baru dapat menangani setelah tercatat pelimpahan resmi dari Wali Kelas.</div>';
                }
              } else if (c.current_stage === 'KEPALA_MADRASAH') {
                if (c.delegated_from_bk) {
                  const dbk = c.bk_delegation_minute;
                  delegationNote =
                    '<div class="small text-success mt-1"><i class="bi bi-check-circle me-1"></i>Pelimpahan resmi dari Guru BK tercatat' +
                    (dbk && dbk.document_number ? ' (' + esc(dbk.document_number) + ' · ' + esc(dbk.action_date) + ')' : '') +
                    '.</div>';
                } else {
                  delegationNote =
                    '<div class="small text-danger mt-1"><i class="bi bi-lock me-1"></i>Terkunci: Kepala Madrasah baru dapat menangani setelah tercatat pelimpahan resmi dari Guru BK.</div>';
                }
              } else if (c.current_stage === 'GURU_MAPEL') {
                const uidNow = state.user ? Number(state.user.id) : null;
                const ownerIdNow = c.stage1_owner_id ? Number(c.stage1_owner_id) : null;
                const activeExtra =
                  Number(c.student_mapel_active_count || 0) > Number(c.mapel_count || 0)
                    ? ' · Akumulasi pembinaan Anda pada siswa ini: <strong class="font-mono">' + esc(c.student_mapel_active_count) + '/3</strong>'
                    : '';
                const isMine = ownerIdNow !== null && uidNow !== null && ownerIdNow === uidNow;
                if (isMine) {
                  delegationNote =
                    '<div class="small text-success mt-1"><i class="bi bi-person-check me-1"></i>Pembinaan Tahap 1 Anda sendiri pada siswa ini (' +
                    esc(c.mapel_count || 0) +
                    '/3)' +
                    activeExtra +
                    ' — belum dilimpahkan ke Wali Kelas.</div>';
                } else {
                  const ownerPart = c.stage1_owner_name
                    ? ' oleh <strong>' + esc(c.stage1_owner_name) + '</strong>'
                    : '';
                  const mapelHint = hasRole('GURU_MAPEL')
                    ? ' · Guru Mapel lain tidak dapat ikut campur kecuali membuat catatan pembinaan Anda sendiri untuk siswa ini'
                    : ' — belum ada pelimpahan resmi ke Wali Kelas';
                  delegationNote =
                    '<div class="small text-secondary mt-1"><i class="bi bi-lock me-1"></i>Sedang dibina di Tahap 1 (Guru Mapel)' +
                    ownerPart +
                    mapelHint +
                    '.</div>';
                }
              }

              const isPureMapelNow = isPureGuruMapelClient();
              const canPrintBaForCase = !isPureMapelNow || isCaseHandledByCurrentUser(c);
              const minHtml = (c.minutes || [])
                .map(function (m) {
                  return (
                    '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 border rounded p-2 mb-1 bg-light small">' +
                    '  <div class="min-w-0">' +
                    '    <div class="fw-semibold">' + esc(m.document_number) + ' · ' + esc(STAGE_LABELS[m.stage] || m.stage) + ' (Ke-' + esc(m.handling_sequence) + ') · <span class="font-mono">' + esc(m.action_date) + '</span></div>' +
                    '    <div class="text-secondary">' + esc(m.summary) + (m.handler_name ? ' — Petugas: ' + esc(m.handler_name) : '') + '</div>' +
                    '  </div>' +
                    (canPrintBaForCase
                      ? '  <div class="d-flex flex-wrap gap-1 flex-shrink-0">' +
                        '    <button type="button" class="btn btn-sm btn-light border btn-preview-ba" data-cid="' + c.id + '" data-mid="' + m.id + '"><i class="bi bi-eye me-1"></i>Pratinjau</button>' +
                        '    <button type="button" class="btn btn-sm btn-light border btn-dl-ba" data-mid="' + m.id + '" data-fmt="docx" data-doc="' + esc(m.document_number) + '">Word</button>' +
                        '    <button type="button" class="btn btn-sm btn-light border btn-dl-ba" data-mid="' + m.id + '" data-fmt="pdf" data-doc="' + esc(m.document_number) + '">PDF</button>' +
                        '  </div>'
                      : '') +
                    '</div>'
                  );
                })
                .join('');

              const canPrintHistory = canPrintStudentCoachingHistoryForCase(c);
              const printHistoryBtn = canPrintHistory
                ? '<button type="button" class="btn btn-sm btn-light border btn-print-student-history text-nowrap" data-sid="' +
                  c.student_id +
                  '" title="Cetak Rekapitulasi Riwayat Pembinaan Berjenjang Siswa Ini"><i class="bi bi-printer me-1"></i>Cetak Riwayat Siswa</button>'
                : '';

              const canDeleteCurrent = canDeleteCoachingCase(c);
              const delCaseBtn = canDeleteCurrent
                ? '<button type="button" class="btn btn-sm btn-outline-danger btn-del-case text-nowrap" data-id="' +
                  c.id +
                  '" data-name="' +
                  esc(c.student_name) +
                  '" title="Hapus Riwayat Penanganan"><i class="bi bi-trash me-1"></i>Hapus Riwayat</button>'
                : '';

              const primaryAction =
                c.current_stage === 'SELESAI'
                  ? '<span class="small text-success fw-semibold">Pembinaan Tuntas</span>'
                  : canHandleCurrent
                  ? '<button type="button" class="btn btn-sm btn-emerald btn-open-handle text-nowrap" data-id="' + c.id + '">' +
                    (c.current_stage === 'KEPALA_MADRASAH' ? 'Putuskan &amp; Berita Acara' : 'Tangani &amp; Berita Acara') +
                    '</button>'
                  : isAdmin
                  ? '<span class="small text-secondary">Mode Rekap Admin</span>'
                  : '<span class="small text-secondary d-inline-block text-end" style="max-width:260px;">' + esc(getCoachingLockMessage(c)) + '</span>';

              const actionArea =
                '<div class="d-flex flex-wrap align-items-center justify-content-end gap-2">' +
                primaryAction +
                printHistoryBtn +
                delCaseBtn +
                '</div>';

              return (
                '<div class="surface-card p-3 p-md-4 mb-3">' +
                '  <div class="d-flex flex-wrap justify-content-between align-items-start gap-3">' +
                '    <div class="min-w-0">' +
                '      <div class="small mb-1 text-secondary">' +
                '        <span class="' + sevColor + '">Pelanggaran ' + esc(c.severity) + '</span>' +
                '        <span aria-hidden="true"> · </span>' +
                '        <span class="fw-medium text-slate-900">' + esc(STAGE_LABELS[c.current_stage] || c.current_stage) + '</span>' +
                '        <span aria-hidden="true"> · </span>' +
                '        <span class="font-mono">' + esc(c.occurred_on) + '</span>' +
                (c.final_decision && c.final_decision !== 'BELUM_ADA'
                  ? '<span aria-hidden="true"> · </span><span class="text-success fw-semibold">Keputusan: ' + esc(DECISION_LABELS[c.final_decision] || c.final_decision) + '</span>'
                  : '') +
                '      </div>' +
                '      <h3 class="h6 fw-bold mb-1">' + esc(c.student_name) + ' · Kelas ' + esc(c.class_name) + ' · <span class="font-mono fw-normal text-secondary">NIS ' + esc(c.nis) + '</span></h3>' +
                '      <div class="small text-secondary">' + esc(c.manual_criteria) + (c.description ? ' — ' + esc(c.description) : '') + '</div>' +
                delegationNote +
                '    </div>' +
                '    <div class="flex-shrink-0">' + actionArea + '</div>' +
                '  </div>' +
                renderStageStepper(c) +
                (minHtml ? '<div class="mt-3"><div class="small fw-semibold text-secondary mb-1">Berita Acara Penanganan (' + c.minutes.length + ')</div>' + minHtml + '</div>' : '') +
                '</div>'
              );
            })
            .join('')
        : '<div class="surface-card p-5 text-center text-secondary small">Belum ada kasus pelanggaran sesuai filter.</div>';

      bodyHtml =
        kpiStrip +
        '<div class="surface-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '  <div class="d-flex flex-wrap align-items-center gap-2">' +
        '    ' + coachingSemSelectHtml +
        '    <input type="text" id="cc-search" class="form-control form-control-sm" style="width:200px;" placeholder="Cari siswa / NIS / kasus..." value="' + esc(state.coaching.searchText) + '" />' +
        '    <select id="cc-stage" class="form-select form-select-sm" style="width:auto;">' +
        '      <option value="">Semua Tahap</option>' +
        '      <option value="GURU_MAPEL"' + (state.coaching.stageFilter === 'GURU_MAPEL' ? ' selected' : '') + '>Tahap 1 · Guru Mapel</option>' +
        '      <option value="WALI_KELAS"' + (state.coaching.stageFilter === 'WALI_KELAS' ? ' selected' : '') + '>Tahap 2 · Wali Kelas</option>' +
        '      <option value="GURU_BK"' + (state.coaching.stageFilter === 'GURU_BK' ? ' selected' : '') + '>Tahap 3 · Guru BK</option>' +
        '      <option value="KEPALA_MADRASAH"' + (state.coaching.stageFilter === 'KEPALA_MADRASAH' ? ' selected' : '') + '>Tahap 4 · Kepala Madrasah</option>' +
        '      <option value="SELESAI"' + (state.coaching.stageFilter === 'SELESAI' ? ' selected' : '') + '>Selesai</option>' +
        '    </select>' +
        '    <select id="cc-sev" class="form-select form-select-sm" style="width:auto;">' +
        '      <option value="">Semua Kategori</option>' +
        '      <option value="RINGAN"' + (state.coaching.severityFilter === 'RINGAN' ? ' selected' : '') + '>Ringan</option>' +
        '      <option value="SEDANG"' + (state.coaching.severityFilter === 'SEDANG' ? ' selected' : '') + '>Sedang</option>' +
        '      <option value="BERAT"' + (state.coaching.severityFilter === 'BERAT' ? ' selected' : '') + '>Berat</option>' +
        '    </select>' +
        '  </div>' +
        '  <div class="d-flex flex-wrap gap-1">' +
        (recapScope.allowed && !isAdmin
          ? '<button type="button" class="btn btn-sm btn-outline-success" id="btn-jump-student-recap"><i class="bi bi-file-earmark-person me-1"></i>Rekap Per Siswa</button>'
          : '') +
        '    <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="docx">Word</button>' +
        '    <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="xlsx">Excel</button>' +
        '    <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="pdf">PDF</button>' +
        '    <button type="button" class="btn btn-sm btn-light border" id="btn-cc-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
        (!isAdmin
          ? '<button type="button" id="btn-add-violation" class="btn btn-sm btn-emerald"><i class="bi bi-plus-lg me-1"></i>Catat Pelanggaran</button>'
          : '') +
        '  </div>' +
        '</div>' +
        cards;
    } else if (tab === 'positives') {
      const pQs = [];
      if (activeCoachingSem) pQs.push('semester=' + encodeURIComponent(activeCoachingSem));
      if (state.coaching.aspectFilter) pQs.push('aspect=' + encodeURIComponent(state.coaching.aspectFilter));
      const res = await api.request('/coaching/positives' + (pQs.length ? '?' + pQs.join('&') : ''));
      const allPos = res.positives || [];
      state.coaching.positives = allPos;
      const filteredPos = searchQ
        ? allPos.filter(function (p) {
            return (
              (p.student_name || '').toLowerCase().includes(searchQ) ||
              (p.nis || '').toLowerCase().includes(searchQ) ||
              (p.manual_criteria || '').toLowerCase().includes(searchQ)
            );
          })
        : allPos;

      const pRows = filteredPos.length
        ? filteredPos
            .map(
              (p) =>
                '<tr><td class="font-mono">' +
                esc(p.recorded_on) +
                '</td><td class="fw-semibold">' +
                esc(p.student_name) +
                ' <span class="text-secondary fw-normal">(' +
                esc(p.class_name) +
                ')</span></td><td class="fw-medium text-success">' +
                esc(p.aspect) +
                '</td><td>' +
                esc(p.manual_criteria) +
                (p.description ? '<div class="small text-secondary">' + esc(p.description) + '</div>' : '') +
                '</td><td class="small text-secondary">' +
                esc(p.recorder_name) +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada catatan positif sesuai filter.</td></tr>';

      bodyHtml =
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      ' + coachingSemSelectHtml +
        '      <input type="text" id="cc-search" class="form-control form-control-sm" style="width:200px;" placeholder="Cari siswa / kriteria..." value="' + esc(state.coaching.searchText) + '" />' +
        '      <select id="pos-aspect-filter" class="form-select form-select-sm" style="width:auto;">' +
        '        <option value="">Semua Aspek</option>' +
        '        <option value="SOSIAL"' + (state.coaching.aspectFilter === 'SOSIAL' ? ' selected' : '') + '>Sosial</option>' +
        '        <option value="ORGANISASI"' + (state.coaching.aspectFilter === 'ORGANISASI' ? ' selected' : '') + '>Organisasi</option>' +
        '        <option value="KERAJINAN"' + (state.coaching.aspectFilter === 'KERAJINAN' ? ' selected' : '') + '>Kerajinan</option>' +
        '        <option value="KETERTIBAN"' + (state.coaching.aspectFilter === 'KETERTIBAN' ? ' selected' : '') + '>Ketertiban</option>' +
        '      </select>' +
        '    </div>' +
        '    <div class="d-flex flex-wrap gap-1">' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="docx">Word</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="xlsx">Excel</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="pdf">PDF</button>' +
        '      <button type="button" class="btn btn-sm btn-light border" id="btn-cc-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
        (!isAdmin
          ? '<button type="button" id="btn-add-positive" class="btn btn-sm btn-emerald"><i class="bi bi-plus-lg me-1"></i>Tambah Catatan Positif</button>'
          : '') +
        '    </div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Aspek</th><th>Kriteria Manual</th><th>Pencatat</th></tr></thead><tbody>' + pRows + '</tbody></table></div>' +
        '</div>';
    } else if (tab === 'achievements') {
      const aQs = [];
      if (activeCoachingSem) aQs.push('semester=' + encodeURIComponent(activeCoachingSem));
      if (state.coaching.levelFilter) aQs.push('level=' + encodeURIComponent(state.coaching.levelFilter));
      const res = await api.request('/coaching/achievements' + (aQs.length ? '?' + aQs.join('&') : ''));
      const allAch = res.achievements || [];
      state.coaching.achievements = allAch;
      const filteredAch = searchQ
        ? allAch.filter(function (a) {
            return (
              (a.student_name || '').toLowerCase().includes(searchQ) ||
              (a.nis || '').toLowerCase().includes(searchQ) ||
              (a.title || '').toLowerCase().includes(searchQ)
            );
          })
        : allAch;

      const isWali = !isAdmin && hasRole('WALI_KELAS');
      const aRows = filteredAch.length
        ? filteredAch
            .map(
              (a) =>
                '<tr><td class="font-mono">' +
                esc(a.achieved_on) +
                '</td><td class="fw-semibold">' +
                esc(a.student_name) +
                ' <span class="text-secondary fw-normal">(' +
                esc(a.class_name) +
                ')</span></td><td class="fw-medium text-primary">' +
                esc(a.level) +
                '</td><td>' +
                esc(a.title) +
                ' — <strong>' +
                esc(a.rank_result) +
                '</strong>' +
                (a.organizer ? '<div class="small text-secondary">Penyelenggara: ' + esc(a.organizer) + '</div>' : '') +
                '</td><td class="small text-secondary">' +
                esc(a.recorder_name) +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada catatan prestasi siswa sesuai filter.</td></tr>';

      bodyHtml =
        '<div class="surface-card overflow-hidden">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      ' + coachingSemSelectHtml +
        '      <input type="text" id="cc-search" class="form-control form-control-sm" style="width:200px;" placeholder="Cari siswa / kejuaraan..." value="' + esc(state.coaching.searchText) + '" />' +
        '      <select id="ach-level-filter" class="form-select form-select-sm" style="width:auto;">' +
        '        <option value="">Semua Tingkat</option>' +
        '        <option value="SEKOLAH"' + (state.coaching.levelFilter === 'SEKOLAH' ? ' selected' : '') + '>Sekolah</option>' +
        '        <option value="KECAMATAN"' + (state.coaching.levelFilter === 'KECAMATAN' ? ' selected' : '') + '>Kecamatan</option>' +
        '        <option value="KABUPATEN"' + (state.coaching.levelFilter === 'KABUPATEN' ? ' selected' : '') + '>Kabupaten</option>' +
        '        <option value="PROVINSI"' + (state.coaching.levelFilter === 'PROVINSI' ? ' selected' : '') + '>Provinsi</option>' +
        '        <option value="NASIONAL"' + (state.coaching.levelFilter === 'NASIONAL' ? ' selected' : '') + '>Nasional</option>' +
        '        <option value="INTERNASIONAL"' + (state.coaching.levelFilter === 'INTERNASIONAL' ? ' selected' : '') + '>Internasional</option>' +
        '      </select>' +
        '    </div>' +
        '    <div class="d-flex flex-wrap align-items-center gap-1">' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="docx">Word</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="xlsx">Excel</button>' +
        '      <button type="button" class="btn btn-sm btn-light border btn-cc-exp" data-fmt="pdf">PDF</button>' +
        '      <button type="button" class="btn btn-sm btn-light border" id="btn-cc-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
        (isWali
          ? '<button type="button" id="btn-add-achievement" class="btn btn-sm btn-emerald"><i class="bi bi-plus-lg me-1"></i>Catat Prestasi</button>'
          : '<span class="small text-secondary ms-2">' + (isAdmin ? 'Mode Rekap &amp; Cetak Admin' : 'Input Khusus Wali Kelas') + '</span>') +
        '    </div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Tingkat</th><th>Kejuaraan &amp; Capaian</th><th>Wali Kelas</th></tr></thead><tbody>' + aRows + '</tbody></table></div>' +
        '</div>';
    } else if (tab === 'student_recap') {
      const handledStudentIds = new Set();
      if (!recapScope.all && recapScope.isMapel) {
        const mapelCasesRes = await api.request('/coaching/cases');
        (mapelCasesRes.cases || []).forEach(function (c) {
          if (isCaseHandledByCurrentUser(c)) {
            const sid = Number(c.student_id);
            if (Number.isInteger(sid) && sid > 0) handledStudentIds.add(sid);
          }
        });
      }

      const fullAccessClassIds = new Set();
      if (!recapScope.all) {
        (recapScope.homeroomClassIds || new Set()).forEach((cid) => fullAccessClassIds.add(cid));
        (recapScope.bkClassIds || new Set()).forEach((cid) => fullAccessClassIds.add(cid));
      }

      const handledClassIds = new Set();
      if (handledStudentIds.size > 0) {
        state.students.forEach(function (st) {
          if (handledStudentIds.has(Number(st.id))) {
            const cid = Number(st.class_id);
            if (Number.isInteger(cid) && cid > 0) handledClassIds.add(cid);
          }
        });
      }

      const allowedClasses = recapScope.all
        ? state.classes.slice()
        : state.classes.filter(function (c) {
            const cid = Number(c.id);
            return fullAccessClassIds.has(cid) || handledClassIds.has(cid);
          });

      if (allowedClasses.length === 0) {
        state.coaching.recapData = null;
        bodyHtml =
          '<div class="surface-card p-5 text-center">' +
          '  <div class="mb-2 text-warning-emphasis fs-3"><i class="bi bi-exclamation-triangle"></i></div>' +
          '  <h3 class="h6 fw-bold mb-1">' +
          (recapScope.isMapelOnly ? 'Belum Ada Siswa yang Anda Tangani' : 'Belum Ada Kelas Penugasan') +
          '</h3>' +
          '  <p class="small text-secondary mb-0">' +
          esc(
            recapScope.isMapelOnly
              ? 'Riwayat pembinaan berjenjang per siswa hanya tersedia untuk siswa yang pernah Anda tangani (baik penanganan selesai maupun penanganan yang dilimpahkan ke atas).'
              : recapScope.label || 'Hubungi Administrator untuk menetapkan kelas perwalian atau kelas/jenjang tugas BK Anda.'
          ) +
          '</p>' +
          '</div>';
      } else {
        let selectedClassId = Number(state.coaching.recapClassId || 0);
        if (!allowedClasses.some((c) => Number(c.id) === selectedClassId)) {
          selectedClassId = Number(allowedClasses[0].id);
          state.coaching.recapClassId = String(selectedClassId);
        }

        const canViewAllInSelectedClass = recapScope.all || fullAccessClassIds.has(selectedClassId);
        const classStudents = state.students
          .filter(function (st) {
            if (Number(st.class_id) !== selectedClassId) return false;
            if (canViewAllInSelectedClass) return st.status === 'AKTIF';
            return handledStudentIds.has(Number(st.id));
          })
          .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || '')));

        let selectedStudentId = Number(state.coaching.recapStudentId || 0);
        if (!classStudents.some((st) => Number(st.id) === selectedStudentId)) {
          selectedStudentId = classStudents.length ? Number(classStudents[0].id) : 0;
          state.coaching.recapStudentId = selectedStudentId ? String(selectedStudentId) : '';
        }

        const recapSem = state.coaching.recapSemester || '';
        let report = null;
        if (selectedStudentId) {
          const hQs = recapSem ? '?semester=' + encodeURIComponent(recapSem) : '';
          const hRes = await api.request('/coaching/student-history/' + selectedStudentId + hQs);
          report = hRes.report || null;
        }
        state.coaching.recapData = report;

        const classOptionsHtml = allowedClasses
          .map(function (c) {
            return (
              '<option value="' +
              c.id +
              '"' +
              (Number(c.id) === selectedClassId ? ' selected' : '') +
              '>' +
              esc(c.name) +
              (c.grade_level ? ' (Kelas ' + esc(c.grade_level) + ')' : '') +
              '</option>'
            );
          })
          .join('');

        const studentOptionsHtml = classStudents.length
          ? classStudents
              .map(function (st) {
                return (
                  '<option value="' +
                  st.id +
                  '"' +
                  (Number(st.id) === selectedStudentId ? ' selected' : '') +
                  '>' +
                  esc(st.full_name) +
                  ' (NIS ' +
                  esc(st.nis) +
                  ')</option>'
                );
              })
              .join('')
          : '<option value="">Tidak ada siswa aktif di kelas ini</option>';

        let reportContentHtml = '';
        if (!report) {
          reportContentHtml =
            '<div class="surface-card p-5 text-center text-secondary small">Belum ada siswa aktif pada kelas terpilih.</div>';
        } else {
          const st = report.student || {};
          const cls = report.classInfo || {};
          const sum = report.summary || {};
          const cases = report.cases || [];
          const positives = report.positives || [];
          const achievements = report.achievements || [];

          const caseDetailCards = cases.length
            ? cases
                .map(function (c, idx) {
                  const sevCls =
                    c.severity === 'BERAT'
                      ? 'text-danger fw-semibold'
                      : c.severity === 'SEDANG'
                      ? 'text-warning-emphasis fw-semibold'
                      : 'text-primary fw-semibold';
                  const mins = Array.isArray(c.minutes) ? c.minutes : [];
                  const minsHtml = mins.length
                    ? '<div class="table-responsive mt-2"><table class="table table-sm table-bordered mb-0 small">' +
                      '<thead class="table-light"><tr><th>No. BA &amp; Tanggal</th><th>Tahap &amp; Petugas</th><th>Uraian Pembinaan &amp; Tindak Lanjut</th><th>Kehadiran Ortu</th><th>Status</th></tr></thead>' +
                      '<tbody>' +
                      mins
                        .map(function (m) {
                          return (
                            '<tr>' +
                            '<td class="font-mono text-nowrap">' + esc(m.document_number || '-') + '<div class="text-secondary">' + esc(m.action_date || '-') + '</div></td>' +
                            '<td><div class="fw-semibold">' + esc(STAGE_LABELS[m.stage] || m.stage) + ' (Ke-' + esc(m.handling_sequence || 1) + ')</div><div class="text-secondary">' + esc(m.handler_name || '-') + '</div></td>' +
                            '<td>' + esc(m.summary || '-') +
                            (m.follow_up_plan ? '<div class="text-secondary mt-1"><strong>Tindak Lanjut:</strong> ' + esc(m.follow_up_plan) + '</div>' : '') +
                            (m.student_commitment ? '<div class="text-secondary"><strong>Komitmen:</strong> ' + esc(m.student_commitment) + '</div>' : '') +
                            '</td>' +
                            '<td class="text-nowrap">' + (m.parent_present ? '<span class="text-success fw-semibold">Hadir</span>' : '<span class="text-secondary">Tidak Hadir</span>') + '</td>' +
                            '<td>' + esc(m.escalated_to || '-') + '</td>' +
                            '</tr>'
                          );
                        })
                        .join('') +
                      '</tbody></table></div>'
                    : '<div class="small text-secondary fst-italic mt-2">Belum ada Berita Acara penanganan tercatat untuk kasus ini.</div>';

                  return (
                    '<div class="border rounded p-3 mb-2 bg-white">' +
                    '  <div class="d-flex flex-wrap justify-content-between align-items-start gap-2">' +
                    '    <div>' +
                    '      <div class="small text-secondary"><span class="' + sevCls + '">Pelanggaran ' + esc(c.severity) + '</span> · <span class="font-mono">' + esc(c.occurred_on || '-') + '</span> · <strong>' + esc(STAGE_LABELS[c.current_stage] || c.current_stage) + '</strong></div>' +
                    '      <div class="fw-semibold mt-1">' + (idx + 1) + '. ' + esc(c.manual_criteria || '-') + '</div>' +
                    (c.description ? '<div class="small text-secondary">' + esc(c.description) + '</div>' : '') +
                    '    </div>' +
                    '    <div class="small text-end font-mono text-secondary">' +
                    '      Eskalasi (M/W/BK): ' + esc((c.mapel_count || 0) + '/3 · ' + (c.walikelas_count || 0) + '/3 · ' + (c.bk_count || 0) + '/3') +
                    (c.final_decision && c.final_decision !== 'BELUM_ADA'
                      ? '<div class="text-success fw-semibold font-sans">Keputusan: ' + esc(DECISION_LABELS[c.final_decision] || c.final_decision) + '</div>'
                      : '') +
                    '    </div>' +
                    '  </div>' +
                    minsHtml +
                    '</div>'
                  );
                })
                .join('')
            : '<div class="text-secondary small fst-italic py-2">Tidak terdapat catatan kasus pelanggaran pada periode rekap ini.</div>';

          const posListHtml = positives.length
            ? '<div class="table-responsive"><table class="table table-sigap mb-0"><thead><tr><th>Tanggal</th><th>Aspek</th><th>Kriteria &amp; Uraian</th><th>Pencatat</th></tr></thead><tbody>' +
              positives
                .map(
                  (p) =>
                    '<tr><td class="font-mono text-nowrap">' + esc(p.recorded_on) + '</td><td class="fw-medium text-success">' + esc(p.aspect) + '</td><td>' + esc(p.manual_criteria) + (p.description ? '<div class="small text-secondary">' + esc(p.description) + '</div>' : '') + '</td><td class="small text-secondary">' + esc(p.recorder_name) + '</td></tr>'
                )
                .join('') +
              '</tbody></table></div>'
            : '<div class="text-secondary small fst-italic py-2">Belum ada catatan perilaku positif pada periode rekap ini.</div>';

          const achListHtml = achievements.length
            ? '<div class="table-responsive"><table class="table table-sigap mb-0"><thead><tr><th>Tanggal</th><th>Tingkat</th><th>Kejuaraan &amp; Capaian</th><th>Wali Kelas</th></tr></thead><tbody>' +
              achievements
                .map(
                  (a) =>
                    '<tr><td class="font-mono text-nowrap">' + esc(a.achieved_on) + '</td><td class="fw-medium text-primary">' + esc(a.level) + '</td><td>' + esc(a.title) + ' — <strong>' + esc(a.rank_result) + '</strong>' + (a.organizer ? '<div class="small text-secondary">' + esc(a.organizer) + '</div>' : '') + '</td><td class="small text-secondary">' + esc(a.recorder_name) + '</td></tr>'
                )
                .join('') +
              '</tbody></table></div>'
            : '<div class="text-secondary small fst-italic py-2">Belum ada catatan prestasi siswa pada periode rekap ini.</div>';

          reportContentHtml =
            '<div class="surface-card p-3 p-md-4 mb-3">' +
            '  <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">' +
            '    <div>' +
            '      <div class="small text-secondary">Identitas Peserta Didik</div>' +
            '      <h3 class="h5 fw-bold mb-1">' + esc(st.full_name) + '</h3>' +
            '      <div class="small text-secondary">NIS <span class="font-mono fw-semibold text-slate-900">' + esc(st.nis) + '</span> · Kelas <strong>' + esc(st.class_name) + '</strong> · Wali Kelas: ' + esc(cls.homeroom_teacher_name || '-') + '</div>' +
            '      <div class="small text-secondary">Orang Tua/Wali: ' + esc(st.parent_name || '-') + (st.parent_phone ? ' (' + esc(st.parent_phone) + ')' : '') + '</div>' +
            '    </div>' +
            '    <div class="d-flex flex-wrap gap-1">' +
            '      <button type="button" class="btn btn-sm btn-emerald" id="btn-sr-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
            '      <button type="button" class="btn btn-sm btn-light border btn-sr-exp" data-fmt="pdf"><i class="bi bi-file-earmark-pdf me-1"></i>PDF</button>' +
            '      <button type="button" class="btn btn-sm btn-light border btn-sr-exp" data-fmt="docx"><i class="bi bi-file-earmark-word me-1"></i>Word</button>' +
            '      <button type="button" class="btn btn-sm btn-light border btn-sr-exp" data-fmt="xlsx"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>' +
            '    </div>' +
            '  </div>' +
            '  <div class="row g-2">' +
            '    <div class="col-6 col-md-3"><div class="surface-muted p-2 px-3"><div class="kpi-label">Kasus Pelanggaran</div><div class="fw-bold fs-5 font-mono">' + esc(sum.totalCases || 0) + '</div><div class="small text-secondary">Aktif: ' + esc(sum.activeCases || 0) + ' · Tuntas: ' + esc(sum.resolvedCases || 0) + '</div></div></div>' +
            '    <div class="col-6 col-md-3"><div class="surface-muted p-2 px-3"><div class="kpi-label">Berita Acara</div><div class="fw-bold fs-5 font-mono">' + esc(sum.totalMinutes || 0) + '</div><div class="small text-secondary">M:' + esc(sum.stageMapelMinutes || 0) + ' · W:' + esc(sum.stageWaliMinutes || 0) + ' · BK:' + esc(sum.stageBkMinutes || 0) + ' · KM:' + esc(sum.stageKepmadMinutes || 0) + '</div></div></div>' +
            '    <div class="col-6 col-md-3"><div class="surface-muted p-2 px-3"><div class="kpi-label">Catatan Positif</div><div class="fw-bold fs-5 font-mono text-success">' + esc(sum.totalPositives || 0) + '</div><div class="small text-secondary">Perilaku baik tercatat</div></div></div>' +
            '    <div class="col-6 col-md-3"><div class="surface-muted p-2 px-3"><div class="kpi-label">Prestasi Siswa</div><div class="fw-bold fs-5 font-mono text-primary">' + esc(sum.totalAchievements || 0) + '</div><div class="small text-secondary">Capaian kejuaraan</div></div></div>' +
            '  </div>' +
            '</div>' +
            '<div class="surface-card p-3 p-md-4 mb-3">' +
            '  <h4 class="h6 fw-bold mb-2"><i class="bi bi-diagram-3 me-2 text-success"></i>Riwayat Kasus Pelanggaran &amp; Penanganan Berjenjang (' + esc(cases.length) + ')</h4>' +
            caseDetailCards +
            '</div>' +
            '<div class="row g-3">' +
            '  <div class="col-lg-6"><div class="surface-card p-3 p-md-4 h-100"><h4 class="h6 fw-bold mb-2"><i class="bi bi-hand-thumbs-up me-2 text-success"></i>Catatan Perilaku Positif (' + esc(positives.length) + ')</h4>' + posListHtml + '</div></div>' +
            '  <div class="col-lg-6"><div class="surface-card p-3 p-md-4 h-100"><h4 class="h6 fw-bold mb-2"><i class="bi bi-trophy me-2 text-primary"></i>Prestasi Peserta Didik (' + esc(achievements.length) + ')</h4>' + achListHtml + '</div></div>' +
            '</div>';
        }

        bodyHtml =
          '<div class="surface-card p-3 mb-3">' +
          '  <div class="row g-2 align-items-end">' +
          '    <div class="col-12 col-sm-6 col-md-3">' +
          '      <label class="form-label small fw-semibold mb-1" for="sr-semester">Periode Semester</label>' +
          '      <select id="sr-semester" class="form-select form-select-sm">' +
          '        <option value=""' + (!recapSem ? ' selected' : '') + '>Semua Semester</option>' +
          '        <option value="GANJIL"' + (recapSem === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option>' +
          '        <option value="GENAP"' + (recapSem === 'GENAP' ? ' selected' : '') + '>Semester Genap</option>' +
          '      </select>' +
          '    </div>' +
          '    <div class="col-12 col-sm-6 col-md-4">' +
          '      <label class="form-label small fw-semibold mb-1" for="sr-class">Kelas (' + esc(recapScope.roleNote) + ')</label>' +
          '      <select id="sr-class" class="form-select form-select-sm">' + classOptionsHtml + '</select>' +
          '    </div>' +
          '    <div class="col-12 col-md-5">' +
          '      <label class="form-label small fw-semibold mb-1" for="sr-student">Pilih Peserta Didik</label>' +
          '      <select id="sr-student" class="form-select form-select-sm">' + studentOptionsHtml + '</select>' +
          '    </div>' +
          '  </div>' +
          '</div>' +
          reportContentHtml;
      }
    }

    const scopeInfo = getCoachingScopeInfo();
    const coachingScopeBanner = !isAdmin
      ? tab === 'student_recap'
        ? '<div class="surface-muted px-3 py-2 mb-3 small d-flex flex-wrap align-items-center justify-content-between gap-2">' +
          '  <div><i class="bi bi-file-earmark-person text-success me-1"></i><strong>Cakupan Cetak Rekap Pembinaan Per Siswa (' + esc(recapScope.roleNote) + '):</strong> ' +
          esc(recapScope.label) +
          '</div>' +
          '</div>'
        : '<div class="surface-muted px-3 py-2 mb-3 small d-flex flex-wrap align-items-center justify-content-between gap-2">' +
          '  <div><i class="bi bi-shield-check text-success me-1"></i><strong>Cakupan Daftar Pembinaan:</strong> ' +
          esc(scopeInfo.label) +
          (tab === 'cases' || tab === 'positives'
            ? ' <span class="text-secondary">· Pencatatan Pelanggaran &amp; Catatan Positif terbuka untuk seluruh siswa.</span>'
            : '') +
          '</div>' +
          (!scopeInfo.all && scopeInfo.classIds && scopeInfo.classIds.size === 0
            ? '<span class="text-warning-emphasis fw-medium">Hubungi Administrator untuk penetapan kelas/jenjang penugasan Anda.</span>'
            : '') +
          '</div>'
      : '';

    const adminCoachingTabBar = isAdmin
      ? '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
        '  <div class="segmented-bar">' +
        '    <button type="button" class="segmented-btn ' + (tab === 'cases' ? 'active' : '') + '" data-ctab="cases">Pelanggaran &amp; Eskalasi 4 Tahap</button>' +
        '    <button type="button" class="segmented-btn ' + (tab === 'positives' ? 'active' : '') + '" data-ctab="positives">Catatan Positif</button>' +
        '    <button type="button" class="segmented-btn ' + (tab === 'achievements' ? 'active' : '') + '" data-ctab="achievements">Prestasi (Wali Kelas)</button>' +
        '    <button type="button" class="segmented-btn ' + (tab === 'student_recap' ? 'active' : '') + '" data-ctab="student_recap">Rekap Per Siswa</button>' +
        '  </div>' +
        '</div>'
      : '';

    container.innerHTML = adminCoachingTabBar + coachingScopeBanner + bodyHtml;

    syncAdminSidebarHighlight();

    container.querySelectorAll('[data-ctab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.coaching.tab = btn.getAttribute('data-ctab');
        state.coaching.searchText = '';
        renderCoaching(container);
      });
    });

    const ccSemSelect = document.getElementById('cc-semester');
    if (ccSemSelect) {
      ccSemSelect.addEventListener('change', function (e) {
        state.coaching.semester = e.target.value;
        renderCoaching(container);
      });
    }

    const searchInput = document.getElementById('cc-search');
    if (searchInput) {
      searchInput.addEventListener('change', function (e) {
        state.coaching.searchText = e.target.value;
        renderCoaching(container);
      });
    }

    container.querySelectorAll('.btn-cc-exp').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const fmt = btn.getAttribute('data-fmt');
        const qs = ['tab=' + encodeURIComponent(tab)];
        if (activeCoachingSem) qs.push('semester=' + encodeURIComponent(activeCoachingSem));
        if (tab === 'cases') {
          if (state.coaching.stageFilter) qs.push('stage=' + encodeURIComponent(state.coaching.stageFilter));
          if (state.coaching.severityFilter) qs.push('severity=' + encodeURIComponent(state.coaching.severityFilter));
        } else if (tab === 'positives' && state.coaching.aspectFilter) {
          qs.push('aspect=' + encodeURIComponent(state.coaching.aspectFilter));
        } else if (tab === 'achievements' && state.coaching.levelFilter) {
          qs.push('level=' + encodeURIComponent(state.coaching.levelFilter));
        }
        downloadWithAuth('/coaching/export/' + fmt + '?' + qs.join('&'), 'rekap-' + tab + '-mansageka.' + fmt);
      });
    });

    const printBtn = document.getElementById('btn-cc-print');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        if (tab === 'positives') {
          openPrintPreview(
            'REKAP CATATAN PERILAKU POSITIF SISWA',
            '<table class="table table-bordered table-sm" style="font-size:11px;"><thead><tr><th>No</th><th>Tanggal</th><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th>Aspek</th><th>Kriteria</th><th>Pencatat</th></tr></thead><tbody>' +
              state.coaching.positives
                .map(
                  (p, i) =>
                    '<tr><td class="text-end">' + (i + 1) + '</td><td>' + esc(p.recorded_on) + '</td><td>' + esc(p.nis) + '</td><td>' + esc(p.student_name) + '</td><td>' + esc(p.class_name) + '</td><td>' + esc(p.aspect) + '</td><td>' + esc(p.manual_criteria) + '</td><td>' + esc(p.recorder_name) + '</td></tr>'
                )
                .join('') +
              '</tbody></table>'
          );
        } else if (tab === 'achievements') {
          openPrintPreview(
            'REKAP PRESTASI PESERTA DIDIK',
            '<table class="table table-bordered table-sm" style="font-size:11px;"><thead><tr><th>No</th><th>Tanggal</th><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th>Tingkat</th><th>Prestasi</th><th>Capaian</th><th>Wali Kelas</th></tr></thead><tbody>' +
              state.coaching.achievements
                .map(
                  (a, i) =>
                    '<tr><td class="text-end">' + (i + 1) + '</td><td>' + esc(a.achieved_on) + '</td><td>' + esc(a.nis) + '</td><td>' + esc(a.student_name) + '</td><td>' + esc(a.class_name) + '</td><td>' + esc(a.level) + '</td><td>' + esc(a.title) + '</td><td>' + esc(a.rank_result) + '</td><td>' + esc(a.recorder_name) + '</td></tr>'
                )
                .join('') +
              '</tbody></table>'
          );
        } else {
          const printableCases = isPureGuruMapelClient()
            ? state.coaching.cases.filter(isCaseHandledByCurrentUser)
            : state.coaching.cases;
          if (isPureGuruMapelClient() && printableCases.length === 0) {
            showToast(
              'Belum ada riwayat pembinaan siswa yang Anda tangani untuk dicetak.',
              'warning'
            );
            return;
          }
          openPrintPreview(
            'REKAP KASUS PELANGGARAN & PEMBINAAN BERJENJANG',
            '<table class="table table-bordered table-sm" style="font-size:11px;"><thead><tr><th>No</th><th>Tanggal</th><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th>Kategori</th><th>Kriteria</th><th>Tahap</th><th>Eskalasi (M/W/BK)</th><th>Keputusan</th></tr></thead><tbody>' +
              printableCases
                .map(
                  (c, i) =>
                    '<tr><td class="text-end">' + (i + 1) + '</td><td>' + esc(c.occurred_on) + '</td><td>' + esc(c.nis) + '</td><td>' + esc(c.student_name) + '</td><td>' + esc(c.class_name) + '</td><td>' + esc(c.severity) + '</td><td>' + esc(c.manual_criteria) + '</td><td>' + esc(STAGE_LABELS[c.current_stage] || c.current_stage) + '</td><td>' + esc(c.mapel_count + '/3 · ' + c.walikelas_count + '/3 · ' + c.bk_count + '/3') + '</td><td>' + esc(c.final_decision && c.final_decision !== 'BELUM_ADA' ? DECISION_LABELS[c.final_decision] || c.final_decision : '-') + '</td></tr>'
                )
                .join('') +
              '</tbody></table>'
          );
        }
      });
    }

    if (tab === 'cases') {
      const jumpRecapBtn = document.getElementById('btn-jump-student-recap');
      if (jumpRecapBtn) {
        jumpRecapBtn.addEventListener('click', function () {
          state.coaching.tab = 'student_recap';
          document.getElementById('topbar-title').textContent = getUserViewBreadcrumbTitle('coaching');
          renderCoaching(container);
        });
      }
      document.getElementById('cc-stage').addEventListener('change', function (e) {
        state.coaching.stageFilter = e.target.value;
        renderCoaching(container);
      });
      document.getElementById('cc-sev').addEventListener('change', function (e) {
        state.coaching.severityFilter = e.target.value;
        renderCoaching(container);
      });
      const addViolBtn = document.getElementById('btn-add-violation');
      if (addViolBtn) addViolBtn.addEventListener('click', openNewViolationModal);
      container.querySelectorAll('.btn-print-student-history').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const sid = Number(btn.getAttribute('data-sid'));
          if (sid) openStudentCoachingHistoryPrintPreview(sid, activeCoachingSem);
        });
      });
      container.querySelectorAll('.btn-open-handle').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cid = Number(btn.getAttribute('data-id'));
          const item = state.coaching.cases.find((x) => x.id === cid);
          if (item) openHandleCaseModal(item);
        });
      });
      container.querySelectorAll('.btn-del-case').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cid = Number(btn.getAttribute('data-id'));
          const sname = btn.getAttribute('data-name') || 'siswa ini';
          showConfirm(
            'Hapus Riwayat Penanganan Siswa',
            'Hapus permanen riwayat penanganan pelanggaran untuk "' + sname + '" beserta seluruh Berita Acara yang terkait?',
            async function () {
              try {
                await api.request('/coaching/cases/' + cid, { method: 'DELETE' });
                showToast('Riwayat penanganan siswa berhasil dihapus.', 'success');
                await renderCoaching(container);
              } catch (err) {
                showToast(err.message, 'danger');
              }
            }
          );
        });
      });
      container.querySelectorAll('.btn-preview-ba').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cid = Number(btn.getAttribute('data-cid'));
          const mid = Number(btn.getAttribute('data-mid'));
          const c = state.coaching.cases.find((x) => x.id === cid);
          const m = c && c.minutes ? c.minutes.find((x) => x.id === mid) : null;
          if (c && m) openBeritaAcaraPreview(c, m);
        });
      });
      container.querySelectorAll('.btn-dl-ba').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const mid = btn.getAttribute('data-mid');
          const fmt = btn.getAttribute('data-fmt');
          const doc = btn.getAttribute('data-doc').replace(/[^a-zA-Z0-9_-]/g, '_');
          downloadWithAuth('/coaching/minutes/' + mid + '/export/' + fmt, 'berita-acara-' + doc + '.' + fmt);
        });
      });
    } else if (tab === 'positives') {
      document.getElementById('pos-aspect-filter').addEventListener('change', function (e) {
        state.coaching.aspectFilter = e.target.value;
        renderCoaching(container);
      });
      const addPosBtn = document.getElementById('btn-add-positive');
      if (addPosBtn) addPosBtn.addEventListener('click', openPositiveModal);
    } else if (tab === 'achievements') {
      document.getElementById('ach-level-filter').addEventListener('change', function (e) {
        state.coaching.levelFilter = e.target.value;
        renderCoaching(container);
      });
      const achBtn = document.getElementById('btn-add-achievement');
      if (achBtn) achBtn.addEventListener('click', openAchievementModal);
    } else if (tab === 'student_recap') {
      const srSem = document.getElementById('sr-semester');
      if (srSem) {
        srSem.addEventListener('change', function (e) {
          state.coaching.recapSemester = e.target.value;
          renderCoaching(container);
        });
      }
      const srCls = document.getElementById('sr-class');
      if (srCls) {
        srCls.addEventListener('change', function (e) {
          state.coaching.recapClassId = e.target.value;
          state.coaching.recapStudentId = '';
          renderCoaching(container);
        });
      }
      const srSt = document.getElementById('sr-student');
      if (srSt) {
        srSt.addEventListener('change', function (e) {
          state.coaching.recapStudentId = e.target.value;
          renderCoaching(container);
        });
      }
      const srPrintBtn = document.getElementById('btn-sr-print');
      if (srPrintBtn) {
        srPrintBtn.addEventListener('click', function () {
          if (!state.coaching.recapData) {
            showToast('Pilih siswa terlebih dahulu untuk mencetak rekapitulasi.', 'warning');
            return;
          }
          openPrintPreview(
            'REKAPITULASI RIWAYAT PEMBINAAN BERJENJANG PESERTA DIDIK',
            buildStudentCoachingHistoryPrintHtml(state.coaching.recapData),
            { dualSignature: state.coaching.recapData.dualSignature }
          );
        });
      }
      container.querySelectorAll('.btn-sr-exp').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const rpt = state.coaching.recapData;
          if (!rpt || !rpt.student || !rpt.student.id) {
            showToast('Pilih siswa terlebih dahulu untuk mengunduh rekapitulasi.', 'warning');
            return;
          }
          const fmt = btn.getAttribute('data-fmt');
          const semQs = state.coaching.recapSemester
            ? '?semester=' + encodeURIComponent(state.coaching.recapSemester)
            : '';
          const safeName = String(rpt.student.full_name || 'siswa')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40);
          downloadWithAuth(
            '/coaching/student-history/' + rpt.student.id + '/export/' + fmt + semQs,
            'rekap-pembinaan-' + (rpt.student.nis || rpt.student.id) + '-' + (safeName || 'siswa') + '.' + fmt
          );
        });
      });
    }
  }

  // ===========================================================================
  // VIEW 4B: JURNAL HARIAN GURU (GURU MAPEL, GURU BK & KEPALA MADRASAH)
  // ===========================================================================
  async function renderJournal(container) {
    const isAdmin = hasRole('ADMIN');
    const canFillJournal = !isAdmin && hasAnyRole(['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH']);
    if (!isAdmin && !canFillJournal) {
      container.innerHTML =
        '<div class="alert alert-danger small">Akses ditolak: Jurnal Harian khusus untuk Guru Mapel, Guru BK, Kepala Madrasah, dan rekap Administrator.</div>';
      return;
    }

    if (!state.journal.date) state.journal.date = getDefaultWorkdayDate();
    if (!state.journal.month) state.journal.month = state.journal.date.slice(0, 7);
    if (isAdmin) {
      state.journal.tab = 'recap';
    } else if (!state.journal.semester) {
      state.journal.semester = state.settings.active_semester || 'GANJIL';
    }
    const activeJournalSem = state.journal.semester || '';
    const journalSemLabel =
      activeJournalSem === 'GENAP' ? 'Semester Genap' : activeJournalSem === 'GANJIL' ? 'Semester Ganjil' : 'Semua Semester';

    const tab = isAdmin ? 'recap' : state.journal.tab || 'daily';
    const categoryOptions = getJournalCategoryOptions();
    const categoryMap = getJournalCategoryMap();
    const categoryTeachingMap = getJournalCategoryTeachingMap();

    const tabsHtml = isAdmin
      ? '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">' +
        '  <div class="segmented-bar">' +
        '    <button type="button" class="segmented-btn active" data-jtab="recap"><i class="bi bi-file-earmark-bar-graph me-1"></i>Rekapitulasi Jurnal Harian Guru &amp; Kepala Madrasah</button>' +
        '  </div>' +
        '  <button type="button" class="btn btn-sm btn-outline-success" id="btn-jrn-manage-cats"><i class="bi bi-list-check me-1"></i>Kelola Jenis Kegiatan Jurnal</button>' +
        '</div>'
      : '';

    syncAdminSidebarHighlight();

    if (tab === 'daily') {
      const targetDate = state.journal.date;
      const targetMonth = targetDate.slice(0, 7);
      const dailySem = activeJournalSem || state.settings.active_semester || 'GANJIL';
      const [dayRes, monthRes] = await Promise.all([
        api.request('/journals/day?date=' + encodeURIComponent(targetDate)),
        api.request('/journals?month=' + encodeURIComponent(targetMonth) + '&semester=' + encodeURIComponent(dailySem)),
      ]);

      state.journal.isWorkday = Boolean(dayRes.isWorkday);
      state.journal.dayName = dayRes.dayName || getClientDayName(targetDate);
      state.journal.reason = dayRes.reason || '';
      const jData = dayRes.journal || {};
      state.journal.currentJournalId = jData.id || null;
      state.journal.summaryNote = jData.summary_note || '';
      state.journal.slots = Array.isArray(jData.slots) ? jData.slots : [];
      state.journal.monthJournals = monthRes.journals || [];

      const filledBadges = state.journal.monthJournals.length
        ? state.journal.monthJournals
            .map(function (mj) {
              const isCur = mj.journal_date === targetDate;
              const activeCnt = (mj.slots || []).filter(function (s) {
                return s.activity_category || s.activity_detail;
              }).length;
              return (
                '<button type="button" class="btn btn-sm ' +
                (isCur ? 'btn-emerald' : 'btn-light border') +
                ' font-mono btn-jrn-jump" data-date="' +
                esc(mj.journal_date) +
                '">' +
                esc(mj.journal_date.slice(8, 10)) +
                '/' +
                esc(mj.journal_date.slice(5, 7)) +
                ' (' +
                esc(String(mj.day_name || '').slice(0, 3)) +
                ' · ' +
                esc(activeCnt) +
                ' slot)</button>'
              );
            })
            .join('')
        : '<span class="small text-secondary">Belum ada jurnal tersimpan pada bulan ' + esc(monthRes.monthLabel || targetMonth) + '.</span>';

      const slotCatOptionsHtml = function (selectedVal) {
        const hasMatch = !selectedVal || categoryOptions.some((c) => c.value === selectedVal);
        const list = hasMatch
          ? categoryOptions
          : categoryOptions.concat([{ value: selectedVal, label: selectedVal }]);
        return list
          .map(function (cat) {
            return (
              '<option value="' +
              esc(cat.value) +
              '"' +
              (cat.value === (selectedVal || '') ? ' selected' : '') +
              '>' +
              esc(cat.label) +
              '</option>'
            );
          })
          .join('');
      };

      const renderSlotRows = function (startSlot, endSlot) {
        let out = '';
        for (let i = startSlot; i <= endSlot; i++) {
          const meta = getJournalSlotMeta(i);
          const existing = state.journal.slots.find((s) => Number(s.slot_number) === i) || {};
          const disabledAttr = state.journal.isWorkday ? '' : ' disabled';
          out +=
            '<tr data-slot-row="' +
            i +
            '">' +
            '  <td class="align-middle">' +
            '    <div class="fw-semibold small text-nowrap">' +
            esc(meta.shortLabel) +
            '</div>' +
            '    <span class="badge ' +
            (meta.group === 'JP' ? 'text-bg-success-subtle text-success-emphasis' : 'text-bg-warning-subtle text-warning-emphasis') +
            ' border font-mono" style="font-size:0.68rem;">' +
            esc(meta.groupBadge) +
            '</span>' +
            '  </td>' +
            '  <td class="align-middle">' +
            '    <select class="form-select form-select-sm jrn-slot-cat" data-slot="' +
            i +
            '"' +
            disabledAttr +
            '>' +
            slotCatOptionsHtml(existing.activity_category || '') +
            '    </select>' +
            '  </td>' +
            '  <td class="align-middle">' +
            '    <input type="text" class="form-control form-control-sm jrn-slot-detail" data-slot="' +
            i +
            '" value="' +
            esc(existing.activity_detail || '') +
            '" placeholder="' +
            (meta.group === 'JP'
              ? 'Contoh: Mengajar Bab Aljabar / Penyusunan RPP / Rapat Kerja...'
              : 'Contoh: Pembinaan OSIM / Ekstrakurikuler / Koordinasi...') +
            '"' +
            disabledAttr +
            ' />' +
            '  </td>' +
            '  <td class="align-middle">' +
            '    <input type="text" class="form-control form-control-sm jrn-slot-target" data-slot="' +
            i +
            '" value="' +
            esc(existing.target_info || '') +
            '" placeholder="Kelas / Lokasi / Sasaran"' +
            disabledAttr +
            ' />' +
            '  </td>' +
            '  <td class="align-middle text-center">' +
            '    <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-jrn-clear-slot" data-slot="' +
            i +
            '" title="Kosongkan baris ini"' +
            disabledAttr +
            '><i class="bi bi-eraser"></i></button>' +
            '  </td>' +
            '</tr>';
        }
        return out;
      };

      const bulkSlotOpts = function (selectedVal) {
        let s = '';
        for (let i = 1; i <= 12; i++) {
          const m = getJournalSlotMeta(i);
          s += '<option value="' + i + '"' + (String(i) === String(selectedVal) ? ' selected' : '') + '>' + esc(m.shortLabel) + '</option>';
        }
        return s;
      };

      const sigNoteText = hasRole('KEPALA_MADRASAH')
        ? 'Rekap bulanan ditandatangani oleh Kepala Madrasah dan Kepala Kantor Kementerian Agama (Kakemenag).'
        : 'Rekap bulanan ditandatangani oleh Guru yang Bersangkutan dan Kepala Madrasah.';

      container.innerHTML =
        tabsHtml +
        '<div class="surface-card p-3 mb-3">' +
        '  <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      <select id="jrn-semester" class="form-select form-select-sm" style="width:auto;" title="Pilih Semester">' +
        '        <option value="GANJIL"' + (dailySem === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option>' +
        '        <option value="GENAP"' + (dailySem === 'GENAP' ? ' selected' : '') + '>Semester Genap</option>' +
        '      </select>' +
        '      <label for="jrn-date" class="small fw-semibold mb-0">Tanggal Kerja (Senin–Jumat):</label>' +
        '      <input type="date" id="jrn-date" class="form-control form-control-sm font-mono" style="width:auto;" value="' +
        esc(targetDate) +
        '" />' +
        '      <span class="status-mark ' +
        (state.journal.isWorkday ? 'mark-success' : 'mark-danger') +
        ' font-mono">' +
        esc(state.journal.dayName || '-') +
        (state.journal.isWorkday ? ' · Hari Kerja' : ' · Akhir Pekan') +
        '</span>' +
        (state.journal.currentJournalId
          ? '<span class="status-mark mark-info"><i class="bi bi-check-circle me-1"></i>Tersimpan</span>'
          : '<span class="status-mark mark-neutral">Belum Diisi</span>') +
        '    </div>' +
        '    <div class="d-flex flex-wrap gap-2">' +
        (state.journal.currentJournalId
          ? '<button type="button" class="btn btn-sm btn-outline-danger" id="btn-jrn-delete-day"><i class="bi bi-trash me-1"></i>Hapus Hari Ini</button>'
          : '') +
        '      <button type="button" class="btn btn-sm btn-emerald" id="btn-jrn-save"' +
        (state.journal.isWorkday ? '' : ' disabled') +
        '><i class="bi bi-save me-1"></i>Simpan Jurnal Harian</button>' +
        '    </div>' +
        '  </div>' +
        (!state.journal.isWorkday
          ? '<div class="alert alert-warning small mt-3 mb-0 py-2"><i class="bi bi-exclamation-triangle me-1"></i>' +
            esc(state.journal.reason || 'Hari Sabtu dan Minggu bukan hari kerja. Silakan pilih tanggal Senin s.d. Jumat.') +
            '</div>'
          : '') +
        '  <div class="mt-3 pt-2 border-top d-flex flex-wrap align-items-center gap-2">' +
        '    <span class="small fw-semibold text-secondary me-1">Tanggal terisi bulan ini:</span>' +
        filledBadges +
        '  </div>' +
        '</div>' +
        (state.journal.isWorkday
          ? '<div class="surface-card p-3 mb-3">' +
            '  <div class="small fw-bold mb-2"><i class="bi bi-lightning-charge me-1 text-success"></i>Isi Cepat Rentang Jam (Untuk Kegiatan Berkelanjutan Beberapa JP)</div>' +
            '  <div class="row g-2 align-items-end">' +
            '    <div class="col-6 col-md-2"><label class="form-label small mb-1">Dari Jam</label><select id="jrn-bulk-start" class="form-select form-select-sm">' +
            bulkSlotOpts(state.journal.bulkStart) +
            '</select></div>' +
            '    <div class="col-6 col-md-2"><label class="form-label small mb-1">Sampai Jam</label><select id="jrn-bulk-end" class="form-select form-select-sm">' +
            bulkSlotOpts(state.journal.bulkEnd) +
            '</select></div>' +
            '    <div class="col-md-3"><label class="form-label small mb-1">Jenis Kegiatan</label><select id="jrn-bulk-cat" class="form-select form-select-sm">' +
            categoryOptions.filter((c) => c.value).map(function (c) {
              return '<option value="' + esc(c.value) + '"' + (c.value === state.journal.bulkCategory ? ' selected' : '') + '>' + esc(c.label) + '</option>';
            }).join('') +
            '</select></div>' +
            '    <div class="col-md-3"><label class="form-label small mb-1">Uraian Aktivitas</label><input type="text" id="jrn-bulk-detail" class="form-control form-control-sm" value="' +
            esc(state.journal.bulkDetail) +
            '" placeholder="Uraian kegiatan..." /></div>' +
            '    <div class="col-md-2 d-flex gap-1"><input type="text" id="jrn-bulk-target" class="form-control form-control-sm" value="' +
            esc(state.journal.bulkTarget) +
            '" placeholder="Kelas/Lokasi" /><button type="button" id="btn-jrn-apply-bulk" class="btn btn-sm btn-outline-success text-nowrap">Terapkan</button></div>' +
            '  </div>' +
            '</div>'
          : '') +
        '<div class="surface-card overflow-hidden mb-3">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div>' +
        '      <h3 class="h6 fw-bold mb-0">Rincian Aktivitas Harian (Jam Pelajaran 1–10 &amp; 2 Jam Tambahan)</h3>' +
        '      <div class="small text-secondary">Mencakup aktivitas mengajar maupun non-mengajar (dinas luar, persiapan mengajar, pembinaan siswa, ekstrakurikuler, rapat kerja, kepanitiaan, koordinasi, dan pengembangan diri).</div>' +
        '    </div>' +
        '    <span class="small font-mono text-secondary">' +
        esc(state.user ? state.user.full_name : '') +
        (state.user && state.user.nip ? ' · NIP ' + esc(state.user.nip) : '') +
        '</span>' +
        '  </div>' +
        '  <div class="table-responsive">' +
        '    <table class="table table-hover mb-0 align-middle" id="jrn-slots-table">' +
        '      <thead class="table-light small">' +
        '        <tr>' +
        '          <th style="width:130px;">Jam / Slot</th>' +
        '          <th style="width:240px;">Jenis Kegiatan</th>' +
        '          <th>Uraian Aktivitas / Materi / Hasil</th>' +
        '          <th style="width:190px;">Kelas / Sasaran / Lokasi</th>' +
        '          <th style="width:52px;" class="text-center">Hapus</th>' +
        '        </tr>' +
        '      </thead>' +
        '      <tbody>' +
        '        <tr class="table-secondary"><td colspan="5" class="small fw-bold py-1 px-3">A. JAM PELAJARAN REGULER (JAM KE-1 S.D. KE-10 · @ 1 JP)</td></tr>' +
        renderSlotRows(1, 10) +
        '        <tr class="table-secondary"><td colspan="5" class="small fw-bold py-1 px-3">B. JAM TAMBAHAN DI LUAR JAM PELAJARAN (2 JAM TAMBAHAN)</td></tr>' +
        renderSlotRows(11, 12) +
        '      </tbody>' +
        '    </table>' +
        '  </div>' +
        '  <div class="p-3 border-top surface-muted">' +
        '    <label for="jrn-summary-note" class="form-label small fw-semibold">Catatan / Refleksi Harian (Opsional)</label>' +
        '    <textarea id="jrn-summary-note" class="form-control form-control-sm mb-2" rows="2" placeholder="Catatan kendala, tindak lanjut, atau ringkasan kegiatan hari ini..."' +
        (state.journal.isWorkday ? '' : ' disabled') +
        '>' +
        esc(state.journal.summaryNote || '') +
        '</textarea>' +
        '    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '      <div class="small text-secondary"><i class="bi bi-pen me-1"></i>' +
        esc(sigNoteText) +
        '</div>' +
        '      <button type="button" class="btn btn-sm btn-emerald" id="btn-jrn-save-bottom"' +
        (state.journal.isWorkday ? '' : ' disabled') +
        '><i class="bi bi-save me-1"></i>Simpan Jurnal Harian</button>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      const jrnSemEl = document.getElementById('jrn-semester');
      if (jrnSemEl) {
        jrnSemEl.addEventListener('change', function () {
          state.journal.semester = this.value;
          renderJournal(container);
        });
      }

      document.getElementById('jrn-date').addEventListener('change', function () {
        if (this.value) {
          state.journal.date = this.value;
          state.journal.month = this.value.slice(0, 7);
          renderJournal(container);
        }
      });

      container.querySelectorAll('.btn-jrn-jump').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.journal.date = btn.getAttribute('data-date');
          state.journal.month = state.journal.date.slice(0, 7);
          renderJournal(container);
        });
      });

      container.querySelectorAll('.btn-jrn-clear-slot').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const sNum = btn.getAttribute('data-slot');
          const row = container.querySelector('tr[data-slot-row="' + sNum + '"]');
          if (!row) return;
          row.querySelector('.jrn-slot-cat').value = '';
          row.querySelector('.jrn-slot-detail').value = '';
          row.querySelector('.jrn-slot-target').value = '';
        });
      });

      const bulkBtn = document.getElementById('btn-jrn-apply-bulk');
      if (bulkBtn) {
        bulkBtn.addEventListener('click', function () {
          const sIdx = Number(document.getElementById('jrn-bulk-start').value);
          const eIdx = Number(document.getElementById('jrn-bulk-end').value);
          const cat = document.getElementById('jrn-bulk-cat').value;
          const det = document.getElementById('jrn-bulk-detail').value.trim();
          const tgt = document.getElementById('jrn-bulk-target').value.trim();
          state.journal.bulkStart = String(sIdx);
          state.journal.bulkEnd = String(eIdx);
          state.journal.bulkCategory = cat;
          state.journal.bulkDetail = det;
          state.journal.bulkTarget = tgt;

          if (sIdx > eIdx) {
            showToast('Jam awal tidak boleh lebih besar dari jam akhir.', 'warning');
            return;
          }
          if (!det) {
            showToast('Tuliskan uraian aktivitas sebelum menerapkan ke rentang jam.', 'warning');
            return;
          }
          for (let i = sIdx; i <= eIdx; i++) {
            const row = container.querySelector('tr[data-slot-row="' + i + '"]');
            if (row) {
              row.querySelector('.jrn-slot-cat').value = cat;
              row.querySelector('.jrn-slot-detail').value = det;
              row.querySelector('.jrn-slot-target').value = tgt;
            }
          }
          showToast('Berhasil diterapkan ke ' + (eIdx - sIdx + 1) + ' slot jam.', 'success');
        });
      }

      const handleSaveJournal = async function () {
        if (!state.journal.isWorkday) {
          showToast('Jurnal hanya dapat disimpan pada hari kerja (Senin s.d. Jumat).', 'warning');
          return;
        }
        const slotsPayload = [];
        for (let i = 1; i <= 12; i++) {
          const row = container.querySelector('tr[data-slot-row="' + i + '"]');
          if (!row) continue;
          slotsPayload.push({
            slot_number: i,
            activity_category: row.querySelector('.jrn-slot-cat').value,
            activity_detail: row.querySelector('.jrn-slot-detail').value.trim(),
            target_info: row.querySelector('.jrn-slot-target').value.trim(),
          });
        }
        try {
          await api.request('/journals/day', {
            method: 'PUT',
            body: {
              journal_date: state.journal.date,
              semester: state.journal.semester || state.settings.active_semester || 'GANJIL',
              summary_note: document.getElementById('jrn-summary-note').value.trim(),
              slots: slotsPayload,
            },
          });
          showToast('Jurnal harian tanggal ' + state.journal.date + ' berhasil disimpan.', 'success');
          renderJournal(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      };

      document.getElementById('btn-jrn-save').addEventListener('click', handleSaveJournal);
      document.getElementById('btn-jrn-save-bottom').addEventListener('click', handleSaveJournal);

      const delBtn = document.getElementById('btn-jrn-delete-day');
      if (delBtn && state.journal.currentJournalId) {
        delBtn.addEventListener('click', function () {
          showConfirm(
            'Hapus Jurnal Harian',
            'Hapus seluruh catatan jurnal tanggal ' + state.journal.date + '?',
            async function () {
              try {
                await api.request('/journals/' + state.journal.currentJournalId, { method: 'DELETE' });
                showToast('Catatan jurnal berhasil dihapus.', 'success');
                renderJournal(container);
              } catch (err) {
                showToast(err.message, 'danger');
              }
            }
          );
        });
      }
    } else {
      const month = state.journal.month || getDefaultWorkdayDate().slice(0, 7);
      const selectedUid = isAdmin ? state.journal.adminUserId || 'ALL' : '';
      const isShowingAll = isAdmin && selectedUid === 'ALL';
      const reqUrl =
        '/journals?month=' +
        encodeURIComponent(month) +
        (activeJournalSem ? '&semester=' + encodeURIComponent(activeJournalSem) : '') +
        (isAdmin ? '&userId=' + encodeURIComponent(selectedUid) : '');
      const data = await api.request(reqUrl);
      state.journal.recapData = data;
      const journals = data.journals || [];
      const stats = data.stats || {};
      const sig = data.dualSignature || {};

      const eligibleGtkUsers = isAdmin
        ? (state.users || []).filter(function (u) {
            return Array.isArray(u.roles) && u.roles.some((r) => ['GURU_MAPEL', 'GURU_BK', 'KEPALA_MADRASAH'].includes(r));
          })
        : [];
      const adminUserSelectHtml = isAdmin
        ? '<select id="jrn-recap-user" class="form-select form-select-sm" style="width:auto;max-width:280px;">' +
          '  <option value="ALL"' + (selectedUid === 'ALL' ? ' selected' : '') + '>Semua Guru &amp; Kepala Madrasah</option>' +
          eligibleGtkUsers
            .map(function (u) {
              const roleBadge = u.roles && u.roles.includes('KEPALA_MADRASAH') ? ' (Kepala Madrasah)' : '';
              return (
                '<option value="' +
                u.id +
                '"' +
                (String(u.id) === String(selectedUid) ? ' selected' : '') +
                '>' +
                esc(u.full_name) +
                esc(roleBadge) +
                '</option>'
              );
            })
            .join('') +
          '</select>'
        : '';

      const flatRows = [];
      journals.forEach(function (j) {
        const activeSlots = (j.slots || []).filter(function (s) {
          return s.activity_category || s.activity_detail;
        });
        const isKepmadAuthor = Array.isArray(j.teacher_roles) && j.teacher_roles.includes('KEPALA_MADRASAH');
        activeSlots.forEach(function (s, idx) {
          flatRows.push({
            journalId: j.id,
            teacherName: (j.teacher_name || '-') + (isKepmadAuthor ? ' (Kepala Madrasah)' : ''),
            date: j.journal_date,
            dayName: j.day_name || getClientDayName(j.journal_date),
            isFirstOfDay: idx === 0,
            slotMeta: getJournalSlotMeta(s.slot_number),
            categoryCode: s.activity_category,
            categoryLabel: categoryMap[s.activity_category] || s.activity_category || '-',
            detail: s.activity_detail || '-',
            target: s.target_info || '-',
            summaryNote: j.summary_note || '',
          });
        });
      });

      const catChips = Object.keys(stats.categoryCounts || {}).length
        ? Object.keys(stats.categoryCounts)
            .map(function (k) {
              return (
                '<span class="status-mark mark-neutral">' +
                esc(categoryMap[k] || k) +
                ': <strong class="font-mono">' +
                esc(stats.categoryCounts[k]) +
                '</strong></span>'
              );
            })
            .join(' ')
        : '<span class="small text-secondary">Belum ada aktivitas tercatat pada bulan ini.</span>';

      const emptyColSpan = (isShowingAll ? 1 : 0) + (canFillJournal ? 6 : 5);
      const tableRowsHtml = flatRows.length
        ? flatRows
            .map(function (r) {
              const isTeach =
                Boolean(categoryTeachingMap[r.categoryCode]) || r.categoryCode === 'MENGAJAR';
              const catCls = isTeach ? 'mark-success' : 'mark-info';
              return (
                '<tr>' +
                (isShowingAll ? '<td class="small fw-semibold">' + esc(r.teacherName) + '</td>' : '') +
                '  <td class="font-mono small text-nowrap">' +
                esc(r.date) +
                '<div class="text-secondary" style="font-size:0.72rem;">' +
                esc(r.dayName) +
                '</div></td>' +
                '  <td class="small text-nowrap"><span class="fw-semibold">' +
                esc(r.slotMeta.shortLabel) +
                '</span><div class="text-secondary" style="font-size:0.7rem;">' +
                esc(r.slotMeta.groupBadge) +
                '</div></td>' +
                '  <td><span class="status-mark ' +
                catCls +
                '">' +
                esc(r.categoryLabel) +
                '</span></td>' +
                '  <td class="small">' +
                esc(r.detail) +
                '</td>' +
                '  <td class="small text-secondary">' +
                esc(r.target) +
                '</td>' +
                (canFillJournal
                  ? '<td class="text-end text-nowrap">' +
                    (r.isFirstOfDay
                      ? '<button type="button" class="btn btn-sm btn-light border py-0 px-2 me-1 btn-jrn-edit-day" data-date="' +
                        esc(r.date) +
                        '" title="Edit Jurnal Tanggal Ini"><i class="bi bi-pencil"></i></button>' +
                        '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-jrn-del-recap" data-id="' +
                        esc(r.journalId) +
                        '" data-date="' +
                        esc(r.date) +
                        '" title="Hapus"><i class="bi bi-trash"></i></button>'
                      : '') +
                    '</td>'
                  : '') +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="' + emptyColSpan + '" class="text-center text-secondary py-4 small">Belum ada entri jurnal harian untuk periode ' +
          esc(data.monthLabel || month) +
          '.</td></tr>';

      container.innerHTML =
        tabsHtml +
        '<div class="surface-card p-3 mb-3">' +
        '  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        adminUserSelectHtml +
        '      <select id="jrn-recap-semester" class="form-select form-select-sm" style="width:auto;" title="Pilih Semester">' +
        (isAdmin ? '        <option value=""' + (!activeJournalSem ? ' selected' : '') + '>Semua Semester</option>' : '') +
        '        <option value="GANJIL"' + (activeJournalSem === 'GANJIL' ? ' selected' : '') + '>Semester Ganjil</option>' +
        '        <option value="GENAP"' + (activeJournalSem === 'GENAP' ? ' selected' : '') + '>Semester Genap</option>' +
        '      </select>' +
        '      <label for="jrn-recap-month" class="small fw-semibold mb-0">Periode Bulan:</label>' +
        '      <input type="month" id="jrn-recap-month" class="form-control form-control-sm font-mono" style="width:auto;" value="' +
        esc(month) +
        '" />' +
        '      <span class="small text-secondary ms-1">' +
        esc(data.monthLabel || month) +
        (activeJournalSem ? ' · ' + esc(journalSemLabel) : '') +
        '</span>' +
        '    </div>' +
        '    <div class="d-flex flex-wrap gap-2">' +
        '      <button type="button" class="btn btn-sm btn-light border jrn-export" data-fmt="docx"><i class="bi bi-file-earmark-word me-1 text-primary"></i>Word (.docx)</button>' +
        '      <button type="button" class="btn btn-sm btn-light border jrn-export" data-fmt="xlsx"><i class="bi bi-file-earmark-excel me-1 text-success"></i>Excel (.xlsx)</button>' +
        '      <button type="button" class="btn btn-sm btn-light border jrn-export" data-fmt="pdf"><i class="bi bi-file-earmark-pdf me-1 text-danger"></i>PDF</button>' +
        '      <button type="button" class="btn btn-sm btn-emerald" id="btn-jrn-print"><i class="bi bi-printer me-1"></i>Pratinjau &amp; Cetak</button>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="row g-3 mb-3">' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3 h-100"><div class="kpi-label">Hari Kerja Terisi</div><div class="kpi-value tabular-nums">' +
        esc(stats.daysFilled || 0) +
        '</div><div class="small text-secondary mt-1">Senin s.d. Jumat</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3 h-100"><div class="kpi-label">Jam Pelajaran (1–10)</div><div class="kpi-value tabular-nums">' +
        esc(stats.jpSlots || 0) +
        '</div><div class="small text-secondary mt-1">Total slot JP terisi</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3 h-100"><div class="kpi-label">Jam Tambahan (Luar JP)</div><div class="kpi-value tabular-nums">' +
        esc(stats.extraSlots || 0) +
        '</div><div class="small text-secondary mt-1">Total slot tambahan terisi</div></div></div>' +
        '  <div class="col-6 col-xl-3"><div class="surface-card p-3 h-100"><div class="kpi-label">Mengajar / Non-Mengajar</div><div class="kpi-value tabular-nums">' +
        esc(stats.teachingSlots || 0) +
        ' / ' +
        esc(stats.nonTeachingSlots || 0) +
        '</div><div class="small text-secondary mt-1">Distribusi jenis kegiatan</div></div></div>' +
        '</div>' +
        '<div class="surface-card p-3 mb-3">' +
        '  <div class="small fw-semibold mb-2">Rekap Kategori Kegiatan Bulan ' +
        esc(data.monthLabel || month) +
        '</div>' +
        '  <div class="d-flex flex-wrap gap-2">' +
        catChips +
        '  </div>' +
        '</div>' +
        '<div class="surface-card overflow-hidden mb-3">' +
        '  <div class="p-3 border-bottom d-flex justify-content-between align-items-center">' +
        '    <h3 class="h6 fw-bold mb-0">Daftar Aktivitas Jurnal Bulanan</h3>' +
        '    <span class="small text-secondary font-mono">' +
        esc(flatRows.length) +
        ' entri kegiatan</span>' +
        '  </div>' +
        '  <div class="table-responsive">' +
        '    <table class="table table-hover mb-0 align-middle">' +
        '      <thead class="table-light small">' +
        '        <tr>' +
        (isShowingAll ? '<th>Nama GTK / Jabatan</th>' : '') +
        '<th>Tanggal</th><th>Jam / Slot</th><th>Jenis Kegiatan</th><th>Uraian Aktivitas / Materi</th><th>Kelas / Sasaran</th>' +
        (canFillJournal ? '<th class="text-end">Aksi</th>' : '') +
        '</tr>' +
        '      </thead>' +
        '      <tbody>' +
        tableRowsHtml +
        '      </tbody>' +
        '    </table>' +
        '  </div>' +
        '</div>' +
        '<div class="surface-card p-3">' +
        '  <div class="small fw-bold mb-2"><i class="bi bi-pen-fill me-1 text-success"></i>Konfigurasi Pengesahan / Tanda Tangan Laporan Bulanan</div>' +
        '  <div class="row g-3 small">' +
        '    <div class="col-md-6"><div class="surface-muted p-3 rounded">' +
        '      <div class="text-secondary">' + esc(sig.leftTop || 'Mengetahui,') + ' ' + esc(sig.leftTitle || '') + '</div>' +
        '      <div class="fw-bold mt-1">' + esc(sig.leftName || '-') + '</div>' +
        '      <div class="font-mono text-secondary">' + esc(sig.leftNip || '') + '</div>' +
        '    </div></div>' +
        '    <div class="col-md-6"><div class="surface-muted p-3 rounded">' +
        '      <div class="text-secondary">' + esc(sig.rightTop || '') + ' · ' + esc(sig.rightTitle || '') + '</div>' +
        '      <div class="fw-bold mt-1">' + esc(sig.rightName || '-') + '</div>' +
        '      <div class="font-mono text-secondary">' + esc(sig.rightNip || '') + '</div>' +
        '    </div></div>' +
        '  </div>' +
        '</div>';

      const manageCatsBtn = document.getElementById('btn-jrn-manage-cats');
      if (manageCatsBtn) {
        manageCatsBtn.addEventListener('click', function () {
          state.master.tab = 'journal-categories';
          switchView('master');
        });
      }

      const recapUserEl = document.getElementById('jrn-recap-user');
      if (recapUserEl) {
        recapUserEl.addEventListener('change', function () {
          state.journal.adminUserId = this.value || 'ALL';
          renderJournal(container);
        });
      }

      const recapSemEl = document.getElementById('jrn-recap-semester');
      if (recapSemEl) {
        recapSemEl.addEventListener('change', function () {
          state.journal.semester = this.value;
          renderJournal(container);
        });
      }

      document.getElementById('jrn-recap-month').addEventListener('change', function () {
        if (this.value) {
          state.journal.month = this.value;
          renderJournal(container);
        }
      });

      container.querySelectorAll('.btn-jrn-edit-day').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.journal.date = btn.getAttribute('data-date');
          state.journal.tab = 'daily';
          renderJournal(container);
        });
      });

      container.querySelectorAll('.btn-jrn-del-recap').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const jid = btn.getAttribute('data-id');
          const jDate = btn.getAttribute('data-date');
          showConfirm('Hapus Jurnal Harian', 'Hapus catatan jurnal tanggal ' + jDate + '?', async function () {
            try {
              await api.request('/journals/' + jid, { method: 'DELETE' });
              showToast('Catatan jurnal tanggal ' + jDate + ' dihapus.', 'success');
              renderJournal(container);
            } catch (err) {
              showToast(err.message, 'danger');
            }
          });
        });
      });

      container.querySelectorAll('.jrn-export').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const fmt = btn.getAttribute('data-fmt');
          const expQs =
            'month=' +
            encodeURIComponent(month) +
            (activeJournalSem ? '&semester=' + encodeURIComponent(activeJournalSem) : '') +
            (isAdmin ? '&userId=' + encodeURIComponent(selectedUid) : '');
          downloadWithAuth('/journals/export/' + fmt + '?' + expQs, 'jurnal-harian-' + month + '.' + fmt);
        });
      });

      document.getElementById('btn-jrn-print').addEventListener('click', function () {
        const printColCount = isShowingAll ? 8 : 7;
        const previewRowsHtml = flatRows.length
          ? flatRows
              .map(function (r, idx) {
                return (
                  '<tr>' +
                  '<td class="text-end">' + (idx + 1) + '</td>' +
                  (isShowingAll ? '<td>' + esc(r.teacherName) + '</td>' : '') +
                  '<td class="font-mono">' + esc(r.date) + '</td>' +
                  '<td>' + esc(r.dayName) + '</td>' +
                  '<td>' + esc(r.slotMeta.fullLabel) + '</td>' +
                  '<td>' + esc(r.categoryLabel) + '</td>' +
                  '<td>' + esc(r.detail) + '</td>' +
                  '<td>' + esc(r.target) + '</td>' +
                  '</tr>'
                );
              })
              .join('')
          : '<tr><td colspan="' + printColCount + '" class="text-center">Belum ada data jurnal harian pada bulan ini.</td></tr>';

        const notesPreview = journals
          .filter(function (j) {
            return Boolean(j.summary_note);
          })
          .map(function (j) {
            const pfx = isShowingAll ? (j.teacher_name || '-') + ' · ' : '';
            return '<li><strong>' + esc(pfx + j.journal_date) + ':</strong> ' + esc(j.summary_note) + '</li>';
          })
          .join('');

        const metaSubject = data.targetUser || (!isAdmin ? state.user : null);
        const periodeText = (data.monthLabel || month) + (activeJournalSem ? ' (' + journalSemLabel + ')' : '');
        const metaHtml = metaSubject
          ? '<table class="table table-borderless table-sm mb-2" style="font-size:11.5px;">' +
            '  <tbody>' +
            '    <tr><td style="width:140px;">Nama GTK</td><td style="width:12px;">:</td><td><strong>' + esc(metaSubject.full_name || '-') + '</strong></td>' +
            '        <td style="width:120px;">Periode</td><td style="width:12px;">:</td><td><strong>' + esc(periodeText) + '</strong></td></tr>' +
            '    <tr><td>NIP</td><td>:</td><td class="font-mono">' + esc(metaSubject.nip || '-') + '</td>' +
            '        <td>Peran / Jabatan</td><td>:</td><td>' + esc(formatRoles(metaSubject.roles || [])) + '</td></tr>' +
            '  </tbody>' +
            '</table>'
          : '<table class="table table-borderless table-sm mb-2" style="font-size:11.5px;">' +
            '  <tbody>' +
            '    <tr><td style="width:140px;">Cakupan</td><td style="width:12px;">:</td><td><strong>Seluruh Guru &amp; Kepala Madrasah</strong></td>' +
            '        <td style="width:120px;">Periode</td><td style="width:12px;">:</td><td><strong>' + esc(periodeText) + '</strong></td></tr>' +
            '  </tbody>' +
            '</table>';

        const summaryHtml =
          '<div class="mt-2" style="font-size:11px;">' +
          '  <strong>Ringkasan:</strong> Hari Kerja Terisi: ' + esc(stats.daysFilled || 0) + ' hari · ' +
          '  Jam Pelajaran (1–10): ' + esc(stats.jpSlots || 0) + ' slot · ' +
          '  Jam Tambahan: ' + esc(stats.extraSlots || 0) + ' slot · ' +
          '  Mengajar: ' + esc(stats.teachingSlots || 0) + ' · Non-Mengajar: ' + esc(stats.nonTeachingSlots || 0) +
          (notesPreview ? '<ul class="mt-1 mb-0 ps-3">' + notesPreview + '</ul>' : '') +
          '</div>';

        const printTitlePrefix =
          metaSubject && Array.isArray(metaSubject.roles) && metaSubject.roles.includes('KEPALA_MADRASAH')
            ? 'REKAPITULASI JURNAL HARIAN KEPALA MADRASAH'
            : 'REKAPITULASI JURNAL HARIAN KEGIATAN';

        openPrintPreview(
          printTitlePrefix + ' (' + String(data.monthLabel || month).toUpperCase() + ')',
          metaHtml +
            '<table class="table table-bordered table-sm" style="font-size:11px;">' +
            '  <thead><tr><th>No</th>' +
            (isShowingAll ? '<th>Nama GTK</th>' : '') +
            '<th>Tanggal</th><th>Hari</th><th>Jam / Slot</th><th>Jenis Kegiatan</th><th>Uraian Aktivitas / Materi</th><th>Kelas / Sasaran</th></tr></thead>' +
            '  <tbody>' +
            previewRowsHtml +
            '  </tbody>' +
            '</table>' +
            summaryHtml,
          { dualSignature: sig }
        );
      });
    }

    container.querySelectorAll('[data-jtab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.journal.tab = btn.getAttribute('data-jtab');
        renderJournal(container);
      });
    });
  }

  // ===========================================================================
  // VIEW 5: PANEL ADMINISTRASI (KHUSUS ADMINISTRATOR)
  // ===========================================================================
  function buildExcelImportCard(cfg) {
    return (
      '<div class="surface-card p-3">' +
      '  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">' +
      '    <h3 class="h6 fw-bold mb-0">' + esc(cfg.title) + '</h3>' +
      '    <button type="button" class="btn btn-sm btn-light border btn-dl-excel-tpl text-nowrap" data-type="' + esc(cfg.type) + '">' +
      '      <i class="bi bi-file-earmark-excel me-1 text-success"></i>Unduh Template (.xlsx)' +
      '    </button>' +
      '  </div>' +
      '  <p class="small text-secondary mb-2">' + esc(cfg.desc) + '</p>' +
      '  <div class="d-flex flex-wrap gap-2 align-items-center">' +
      '    <input type="file" id="' + esc(cfg.inputId) + '" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="form-control form-control-sm flex-grow-1" style="min-width:190px;" />' +
      '    <button type="button" id="' + esc(cfg.btnId) + '" class="btn btn-sm btn-emerald text-nowrap btn-run-excel-import" data-type="' + esc(cfg.type) + '" data-input="' + esc(cfg.inputId) + '" data-out="' + esc(cfg.outId) + '">' +
      '      <i class="bi bi-upload me-1"></i>Impor Excel' +
      '    </button>' +
      '  </div>' +
      '  <div id="' + esc(cfg.outId) + '" class="small mt-2 d-none"></div>' +
      '</div>'
    );
  }

  async function renderMaster(container) {
    if (!hasRole('ADMIN')) {
      container.innerHTML =
        '<div class="alert alert-danger small">Akses ditolak: Panel Administrasi hanya dapat dilihat oleh Administrator.</div>';
      return;
    }

    const tab = state.master.tab;
    const isAdmin = true;
    let html = '';

    if (tab === 'students') {
      const stuClassFilter = state.master.studentClassId || 'ALL';
      const stuQuery = (state.master.studentSearch || '').trim().toLowerCase();
      const filtered = state.students.filter(function (s) {
        if (s.status !== state.master.studentStatus) return false;
        if (stuClassFilter !== 'ALL' && Number(s.class_id) !== Number(stuClassFilter)) return false;
        if (stuQuery) {
          const matchName = String(s.full_name || '').toLowerCase().includes(stuQuery);
          const matchNis = String(s.nis || '').toLowerCase().includes(stuQuery);
          const matchParent = String(s.parent_name || '').toLowerCase().includes(stuQuery);
          if (!matchName && !matchNis && !matchParent) return false;
        }
        return true;
      });
      const stuClsOpts =
        '<option value="ALL"' + (stuClassFilter === 'ALL' ? ' selected' : '') + '>Semua Kelas</option>' +
        state.classes
          .map(
            (c) =>
              '<option value="' +
              c.id +
              '"' +
              (Number(stuClassFilter) === Number(c.id) ? ' selected' : '') +
              '>Kelas ' +
              esc(c.name) +
              '</option>'
          )
          .join('');
      const buildStudentRowsHtml = function (list) {
        if (!list.length) {
          return '<tr><td colspan="6" class="text-center py-4 text-secondary small">Belum ada data siswa yang sesuai dengan filter atau pencarian.</td></tr>';
        }
        return list
          .map(function (s) {
            return (
              '<tr>' +
              '<td class="font-mono">' + esc(s.nis) + '</td>' +
              '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
              '<td>' + esc(s.class_name) + '</td>' +
              '<td><span class="status-mark mark-neutral">' + esc(s.status) + (s.graduation_year ? ' ' + s.graduation_year : '') + '</span></td>' +
              '<td class="small text-secondary">' + esc(s.parent_name || '-') + '</td>' +
              '<td class="text-end text-nowrap">' +
              '<button type="button" class="btn btn-sm btn-light border btn-edit-stu" data-id="' + s.id + '">Edit</button>' +
              ' <button type="button" class="btn btn-sm btn-outline-danger btn-del-stu" data-id="' + s.id + '" data-name="' + esc(s.full_name) + '"><i class="bi bi-trash"></i></button>' +
              '</td></tr>'
            );
          })
          .join('');
      };
      const rows = buildStudentRowsHtml(filtered);

      html =
        '<div class="surface-card overflow-hidden mb-3">' +
        '  <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      <select id="ms-status" class="form-select form-select-sm" style="width:auto;"><option value="AKTIF"' + (state.master.studentStatus === 'AKTIF' ? ' selected' : '') + '>Siswa Aktif</option><option value="ALUMNI"' + (state.master.studentStatus === 'ALUMNI' ? ' selected' : '') + '>Alumni</option><option value="PINDAH"' + (state.master.studentStatus === 'PINDAH' ? ' selected' : '') + '>Pindah</option></select>' +
        '      <select id="ms-class" class="form-select form-select-sm" style="width:auto;" aria-label="Filter Siswa Berdasarkan Kelas">' + stuClsOpts + '</select>' +
        '      <span id="ms-count" class="small text-secondary font-mono">' + filtered.length + ' data</span>' +
        '    </div>' +
        '    <div class="d-flex flex-wrap align-items-center gap-2">' +
        '      <div class="input-group input-group-sm" style="width:270px;max-width:100%;">' +
        '        <span class="input-group-text bg-light border-end-0 text-secondary"><i class="bi bi-search"></i></span>' +
        '        <input type="search" id="ms-search" class="form-control border-start-0" placeholder="Cari nama, NIS, orang tua..." value="' + esc(state.master.studentSearch || '') + '" aria-label="Cari Siswa" />' +
        '      </div>' +
        '      <button type="button" id="btn-ms-add-stu" class="btn btn-sm btn-emerald text-nowrap">+ Tambah Siswa</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>NIS</th><th>Nama Siswa</th><th>Kelas</th><th>Status</th><th>Orang Tua</th><th class="text-end">Aksi</th></tr></thead><tbody id="ms-tbody">' + rows + '</tbody></table></div>' +
        '</div>' +
        '<div class="row g-3">' +
        '  <div class="col-lg-12">' +
        buildExcelImportCard({
          type: 'students',
          title: 'Impor Data Siswa dari Excel (.xlsx)',
          desc: 'Kolom: nis, nisn, full_name, gender (L/P), class_name (mis. X-A), parent_name, parent_phone, address, entry_year.',
          inputId: 'imp-students-file',
          btnId: 'btn-imp-students',
          outId: 'imp-students-out',
        }) +
        '  </div>' +
        '</div>';
    } else if (tab === 'promotions') {
      const promFilter = state.master.promClassFilter || 'ALL';
      const promQuery = (state.master.promSearch || '').trim().toLowerCase();
      const matchesPromSearch = function (s) {
        if (!promQuery) return true;
        return (
          String(s.full_name || '').toLowerCase().includes(promQuery) ||
          String(s.nis || '').toLowerCase().includes(promQuery)
        );
      };
      const activeStudents = state.students.filter(function (s) {
        if (s.status !== 'AKTIF') return false;
        if (promFilter !== 'ALL' && Number(s.class_id) !== Number(promFilter)) return false;
        return matchesPromSearch(s);
      });
      const alumniAndMoved = state.students.filter(function (s) {
        if (s.status !== 'ALUMNI' && s.status !== 'PINDAH') return false;
        return matchesPromSearch(s);
      });
      const clsFilterOpts =
        '<option value="ALL"' + (promFilter === 'ALL' ? ' selected' : '') + '>Semua Kelas (' + state.students.filter((s) => s.status === 'AKTIF').length + ' aktif)</option>' +
        state.classes
          .map(
            (c) =>
              '<option value="' +
              c.id +
              '"' +
              (Number(promFilter) === Number(c.id) ? ' selected' : '') +
              '>' +
              esc(c.name) +
              '</option>'
          )
          .join('');
      const clsOpts = state.classes.map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>').join('');

      const promRows = activeStudents.length
        ? activeStudents
            .map(function (s) {
              const checked = state.master.selectedPromotions.has(s.id) ? ' checked' : '';
              return (
                '<tr>' +
                '<td><input type="checkbox" class="form-check-input stu-prom-cb" value="' + s.id + '"' + checked + ' /></td>' +
                '<td class="font-mono">' + esc(s.nis) + '</td>' +
                '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
                '<td>' + esc(s.class_name) + '</td>' +
                '<td class="font-mono small">' + esc(s.entry_year || '-') + '</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada siswa aktif sesuai filter atau pencarian ini.</td></tr>';

      const alumniRows = alumniAndMoved.length
        ? alumniAndMoved
            .map(function (s) {
              return (
                '<tr>' +
                '<td class="font-mono">' + esc(s.nis) + '</td>' +
                '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
                '<td>' + esc(s.class_name) + '</td>' +
                '<td><span class="status-mark ' + (s.status === 'ALUMNI' ? 'mark-success' : 'mark-warning') + '">' + esc(s.status) + (s.graduation_year ? ' · ' + esc(s.graduation_year) : '') + '</span></td>' +
                '<td class="small text-secondary">' + esc(s.parent_name || '-') + '</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-secondary small">Belum ada data Alumni atau Siswa Pindah sesuai pencarian.</td></tr>';

      const hRes = await api.request('/students-history');
      const hList = hRes.history || [];
      const hRows = hList.length
        ? hList
            .slice(0, 20)
            .map(
              (h) =>
                '<tr><td class="font-mono">' +
                esc(h.nis) +
                '</td><td class="fw-semibold">' +
                esc(h.student_name) +
                '</td><td><span class="status-mark mark-info">' +
                esc(h.movement_type) +
                '</span></td><td>' +
                esc(h.from_class_name) +
                ' → ' +
                esc(h.to_class_name || h.movement_type) +
                '</td><td class="small text-secondary">' +
                esc(h.notes || '-') +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="5" class="text-center py-3 text-secondary small">Belum ada riwayat kenaikan/mutasi kelas.</td></tr>';

      html =
        '<div class="row g-3 mb-3">' +
        '  <div class="col-lg-7">' +
        '    <div class="surface-card overflow-hidden h-100">' +
        '      <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '        <div class="d-flex flex-wrap align-items-center gap-2">' +
        '          <span class="fw-semibold">Pilih Siswa untuk Kenaikan / Kelulusan</span>' +
        '          <select id="prom-class-filter" class="form-select form-select-sm" style="width:auto;">' + clsFilterOpts + '</select>' +
        '        </div>' +
        '        <div class="d-flex flex-wrap align-items-center gap-2">' +
        '          <div class="input-group input-group-sm" style="width:220px;max-width:100%;">' +
        '            <span class="input-group-text bg-light border-end-0 text-secondary"><i class="bi bi-search"></i></span>' +
        '            <input type="search" id="prom-search" class="form-control border-start-0" placeholder="Cari nama / NIS..." value="' + esc(state.master.promSearch || '') + '" aria-label="Cari Siswa Kenaikan dan Alumni" />' +
        '          </div>' +
        '          <div class="d-flex gap-1">' +
        '            <button type="button" id="btn-prom-select-all" class="btn btn-sm btn-light border">Pilih Semua</button>' +
        '            <button type="button" id="btn-prom-clear" class="btn btn-sm btn-light border">Kosongkan</button>' +
        '          </div>' +
        '        </div>' +
        '      </div>' +
        '      <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Pilih</th><th>NIS</th><th>Nama Siswa</th><th>Kelas Asal</th><th>Tahun Masuk</th></tr></thead><tbody id="prom-tbody">' + promRows + '</tbody></table></div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="col-lg-5">' +
        '    <div class="surface-card p-3 mb-3">' +
        '      <h3 class="h6 fw-bold mb-2">Proses Kenaikan Kelas, Mutasi &amp; Alumni</h3>' +
        '      <p class="small text-secondary mb-3">Centang siswa pada daftar di sebelah kiri lalu pilih tindakan perpindahan rombel, kelulusan alumni, atau mutasi keluar.</p>' +
        '      <div class="mb-2">' +
        '        <label class="form-label small fw-semibold mb-1" for="prom-type">Jenis Proses</label>' +
        '        <select id="prom-type" class="form-select form-select-sm"><option value="NAIK_KELAS">Naik Kelas</option><option value="PINDAH_KELAS">Pindah Kelas</option><option value="LULUS_ALUMNI">Lulus / Alumni</option><option value="PINDAH_KELUAR">Mutasi Keluar</option></select>' +
        '      </div>' +
        '      <div class="mb-2" id="prom-class-wrap">' +
        '        <label class="form-label small fw-semibold mb-1" for="prom-class" id="prom-class-label">Kelas Tujuan</label>' +
        '        <select id="prom-class" class="form-select form-select-sm">' + clsOpts + '</select>' +
        '      </div>' +
        '      <div class="mb-2 d-none" id="prom-reason-wrap">' +
        '        <label class="form-label small fw-semibold mb-1" for="prom-reason">Alasan Mutasi Keluar <span class="text-danger">*</span></label>' +
        '        <input type="text" id="prom-reason" class="form-control form-control-sm" placeholder="Contoh: Pindah domisili orang tua / Pindah ke sekolah lain" />' +
        '      </div>' +
        '      <div id="prom-hint" class="small text-secondary mb-2"></div>' +
        '      <div class="mb-3">' +
        '        <label class="form-label small fw-semibold mb-1" for="prom-note" id="prom-note-label">Catatan SK / Tahun Lulus (Opsional)</label>' +
        '        <input type="text" id="prom-note" class="form-control form-control-sm" placeholder="Contoh: Kenaikan TA 2027/2028 atau Lulus 2027" />' +
        '      </div>' +
        '      <button type="button" id="btn-run-prom" class="btn btn-sm btn-emerald w-100">Proses Siswa Terpilih</button>' +
        '    </div>' +
        '    <div class="surface-card overflow-hidden">' +
        '      <div class="p-3 border-bottom fw-semibold">Daftar Alumni &amp; Siswa Pindah (<span id="prom-alumni-count" class="font-mono">' + alumniAndMoved.length + '</span>)</div>' +
        '      <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>NIS</th><th>Nama</th><th>Kelas Terakhir</th><th>Status</th><th>Orang Tua</th></tr></thead><tbody id="prom-alumni-tbody">' + alumniRows + '</tbody></table></div>' +
        '    </div>' +
        '  </div>' +
        '</div>' +
        '<div class="surface-card overflow-hidden"><div class="p-3 border-bottom fw-semibold">Riwayat Kenaikan Kelas, Pindah Kelas &amp; Kelulusan Alumni</div><div class="table-responsive"><table class="table table-sigap"><thead><tr><th>NIS</th><th>Nama Siswa</th><th>Jenis</th><th>Perpindahan</th><th>Catatan</th></tr></thead><tbody>' +
        hRows +
        '</tbody></table></div></div>';
    } else if (tab === 'users') {
      const [uRes, subjRes] = await Promise.all([api.request('/users'), api.request('/subjects')]);
      state.users = uRes.users || [];
      state.subjects = subjRes.subjects || state.subjects || [];
      const userQuery = (state.master.userSearch || '').trim().toLowerCase();
      const allGtkUsers = state.users.filter(function (u) {
        return !Array.isArray(u.roles) || !u.roles.includes('ADMIN');
      });
      const gtkUsers = userQuery
        ? allGtkUsers.filter(function (u) {
            return String(u.full_name || '').toLowerCase().includes(userQuery);
          })
        : allGtkUsers;
      const classNameMap = {};
      state.classes.forEach(function (c) {
        classNameMap[Number(c.id)] = c.name;
      });
      const subjectNameMap = {};
      state.subjects.forEach(function (s) {
        subjectNameMap[Number(s.id)] = s.name;
      });
      const buildUserRowsHtml = function (list) {
        if (!list.length) {
          return '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada akun GTK yang sesuai dengan pencarian.</td></tr>';
        }
        return list
          .map(function (u) {
            const isSelf = state.user && Number(u.id) === Number(state.user.id);
            const isKepmad = Array.isArray(u.roles) && u.roles.includes('KEPALA_MADRASAH');
            const isMapel = Array.isArray(u.roles) && u.roles.includes('GURU_MAPEL');
            const assignedNames =
              !isKepmad && Array.isArray(u.assigned_class_ids)
                ? u.assigned_class_ids.map((cid) => classNameMap[Number(cid)]).filter(Boolean)
                : [];
            const assignedSubjectNames =
              isMapel && Array.isArray(u.assigned_subject_ids)
                ? u.assigned_subject_ids.map((sid) => subjectNameMap[Number(sid)]).filter(Boolean)
                : [];
            const classMeta = assignedNames.length
              ? '<div class="text-secondary mt-1" style="font-size:0.74rem;">Kelas ampu: ' + esc(assignedNames.join(', ')) + '</div>'
              : '';
            const subjectMeta = assignedSubjectNames.length
              ? '<div class="text-secondary mt-1" style="font-size:0.74rem;">Mapel ampu: ' + esc(assignedSubjectNames.join(', ')) + '</div>'
              : '';
            const delBtn = isSelf
              ? ''
              : ' <button type="button" class="btn btn-sm btn-outline-danger btn-del-usr" data-id="' +
                u.id +
                '" data-name="' +
                esc(u.full_name) +
                '" title="Hapus Pengguna"><i class="bi bi-trash"></i></button>';
            return (
              '<tr><td class="font-mono">' +
              esc(u.username) +
              '</td><td class="fw-semibold">' +
              esc(u.full_name) +
              '</td><td class="small">' +
              esc(formatRoles(u.roles)) +
              classMeta +
              subjectMeta +
              '</td><td><span class="status-mark ' +
              (u.is_active ? 'mark-success' : 'mark-neutral') +
              '">' +
              (u.is_active ? 'Aktif' : 'Nonaktif') +
              '</span></td>' +
              '<td class="text-end text-nowrap"><button type="button" class="btn btn-sm btn-light border btn-edit-usr" data-id="' +
              u.id +
              '">Edit Peran</button> ' +
              '<button type="button" class="btn btn-sm btn-light border btn-reset-pw" data-id="' +
              u.id +
              '"><i class="bi bi-key me-1"></i>Reset Sandi</button>' +
              delBtn +
              '</td></tr>'
            );
          })
          .join('');
      };
      const uRows = buildUserRowsHtml(gtkUsers);

      const roleCheckboxes = Object.keys(GTK_ROLE_LABELS)
        .map(
          (code) =>
            '<div class="col-6"><div class="form-check"><input class="form-check-input nu-role-cb" type="checkbox" value="' +
            code +
            '" id="nu-r-' +
            code +
            '"><label class="form-check-label" for="nu-r-' +
            code +
            '">' +
            esc(GTK_ROLE_LABELS[code]) +
            '</label></div></div>'
        )
        .join('');

      const nuClassCheckboxes = state.classes.length
        ? state.classes
            .map(
              (c) =>
                '<div class="col-4"><div class="form-check"><input class="form-check-input nu-class-cb" type="checkbox" value="' +
                c.id +
                '" data-grade="' +
                esc(c.grade_level || '') +
                '" id="nu-c-' +
                c.id +
                '"><label class="form-check-label" for="nu-c-' +
                c.id +
                '">' +
                esc(c.name) +
                '</label></div></div>'
            )
            .join('')
        : '<div class="col-12 text-secondary">Belum ada kelas terdaftar.</div>';

      const nuSubjectCheckboxes = state.subjects.length
        ? state.subjects
            .map(
              (s) =>
                '<div class="col-6"><div class="form-check"><input class="form-check-input nu-subject-cb" type="checkbox" value="' +
                s.id +
                '" id="nu-s-' +
                s.id +
                '"><label class="form-check-label" for="nu-s-' +
                s.id +
                '">' +
                esc(s.name) +
                ' <span class="text-secondary font-mono">(' +
                esc(s.code) +
                ')</span></label></div></div>'
            )
            .join('')
        : '<div class="col-12 text-secondary">Belum ada mata pelajaran terdaftar pada menu Mapel &amp; Jadwal.</div>';

      html =
        '<div class="surface-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '  <div class="small text-secondary">' +
        '    Pengelolaan peran <strong>Administrator</strong> dipisahkan secara independen pada menu sidebar <strong>Profil Administrator</strong>.' +
        '  </div>' +
        '  <button type="button" id="btn-goto-admin-profile" class="btn btn-sm btn-light border text-nowrap">' +
        '    <i class="bi bi-person-badge me-1"></i>Buka Profil Administrator' +
        '  </button>' +
        '</div>' +
        '<div class="row g-3">' +
        '  <div class="col-lg-7"><div class="surface-card overflow-hidden">' +
        '    <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '      <div class="fw-semibold">Daftar Pengguna GTK (<span id="mu-count" class="font-mono">' + gtkUsers.length + '</span>)</div>' +
        '      <div class="input-group input-group-sm" style="width:240px;max-width:100%;">' +
        '        <span class="input-group-text bg-light border-end-0 text-secondary"><i class="bi bi-search"></i></span>' +
        '        <input type="search" id="mu-search" class="form-control border-start-0" placeholder="Cari nama pengguna..." value="' + esc(state.master.userSearch || '') + '" aria-label="Cari Pengguna GTK" />' +
        '      </div>' +
        '    </div>' +
        '    <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Username</th><th>Nama</th><th>Peran &amp; Ampuan</th><th>Status</th><th class="text-end">Aksi</th></tr></thead><tbody id="mu-tbody">' + uRows + '</tbody></table></div>' +
        '  </div></div>' +
        '  <div class="col-lg-5">' +
        '    <div class="surface-card p-3 mb-3"><h3 class="h6 fw-bold mb-3">Tambah Pengguna GTK Baru</h3><form id="form-new-user">' +
        '      <div class="row g-2 mb-2"><div class="col-6"><input type="text" id="nu-user" class="form-control form-control-sm" placeholder="Username/NIP" required minlength="3"/></div><div class="col-6"><input type="text" id="nu-name" class="form-control form-control-sm" placeholder="Nama Lengkap" required minlength="3"/></div></div>' +
        '      <div class="mb-2"><input type="password" id="nu-pass" class="form-control form-control-sm" placeholder="Kata Sandi (Min. 8 karakter)" required minlength="8"/></div>' +
        '      <div class="small fw-semibold mb-1">Pilih Peran GTK (Bisa Lebih dari Satu)</div><div class="row g-1 small mb-2">' + roleCheckboxes + '</div>' +
        '      <div id="nu-classes-wrap" class="border rounded p-2 bg-light mb-2 d-none">' +
        '        <div class="d-flex flex-wrap justify-content-between align-items-center gap-1 mb-1">' +
        '          <div class="small fw-semibold">Kelas / Jenjang Tugas (Guru Mapel &amp; Guru BK)</div>' +
        '          <div class="d-flex flex-wrap gap-1">' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-nu-cls-grade" data-grade="X">Jenjang X</button>' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-nu-cls-grade" data-grade="XI">Jenjang XI</button>' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-nu-cls-grade" data-grade="XII">Jenjang XII</button>' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-nu-cls-all">Semua</button>' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-nu-cls-none">Kosongkan</button>' +
        '          </div>' +
        '        </div>' +
        '        <div class="row g-1 small">' + nuClassCheckboxes + '</div>' +
        '      </div>' +
        '      <div id="nu-subjects-wrap" class="border rounded p-2 bg-light mb-3 d-none">' +
        '        <div class="d-flex justify-content-between align-items-center gap-2 mb-1">' +
        '          <div class="small fw-semibold">Daftar Mata Pelajaran (Khusus Guru Mapel)</div>' +
        '          <div class="d-flex gap-1">' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-nu-subj-all">Semua</button>' +
        '            <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-nu-subj-none">Kosongkan</button>' +
        '          </div>' +
        '        </div>' +
        '        <div class="row g-1 small">' + nuSubjectCheckboxes + '</div>' +
        '        <div class="text-secondary mt-1" style="font-size:0.72rem;">Sesuai daftar mata pelajaran dari menu Mapel &amp; Jadwal.</div>' +
        '      </div>' +
        '      <button type="submit" class="btn btn-sm btn-emerald w-100">Simpan Pengguna GTK</button></form></div>' +
        buildExcelImportCard({
          type: 'users',
          title: 'Impor Pengguna GTK dari Excel (.xlsx)',
          desc: 'Kolom: username, full_name, nip, email, phone, roles (dipisah koma; Administrator dikelola terpisah), password (min. 8 karakter).',
          inputId: 'imp-users-file',
          btnId: 'btn-imp-users',
          outId: 'imp-users-out',
        }) +
        '  </div>' +
        '</div>';
    } else if (tab === 'classes') {
      const uRes = await api.request('/users');
      const users = filterEligibleWaliKelasUsers(uRes.users);
      const waliOpts = function (selectedId) {
        const emptyLabel = users.length
          ? '-- Belum Ditugaskan --'
          : '-- Belum ada user berperan Wali Kelas --';
        return (
          '<option value="">' + emptyLabel + '</option>' +
          users
            .map(
              (u) =>
                '<option value="' +
                u.id +
                '"' +
                (Number(selectedId) === u.id ? ' selected' : '') +
                '>' +
                esc(u.full_name) +
                '</option>'
            )
            .join('')
        );
      };
      const gFilter = state.master.classGradeFilter || 'ALL';
      const countX = state.classes.filter((c) => c.grade_level === 'X').length;
      const countXI = state.classes.filter((c) => c.grade_level === 'XI').length;
      const countXII = state.classes.filter((c) => c.grade_level === 'XII').length;
      const filteredClasses = gFilter === 'ALL'
        ? state.classes
        : state.classes.filter((c) => c.grade_level === gFilter);

      const cRows = filteredClasses.length
        ? filteredClasses
            .map(function (c) {
              const fase = c.curriculum_phase || getKurikulumPhaseLabel(c.grade_level);
              const stuCount = Number(c.student_count || 0);
              return (
                '<tr>' +
                '<td class="fw-bold font-mono">' + esc(c.name) + '</td>' +
                '<td><div class="fw-medium">Kelas ' + esc(c.grade_level) + '</div><div class="small text-success font-mono">' + esc(fase) + '</div></td>' +
                '<td class="small">' + esc(c.major_program || getDefaultProgramForGrade(c.grade_level)) + '</td>' +
                '<td class="font-mono small">' + esc(c.academic_year || (state.settings.active_academic_year || '2026/2027')) + '</td>' +
                '<td><select class="form-select form-select-sm cls-wali-select" data-id="' + c.id + '">' + waliOpts(c.homeroom_teacher_id) + '</select></td>' +
                '<td class="font-mono text-nowrap">' + esc(stuCount) + ' siswa</td>' +
                '<td class="text-end text-nowrap">' +
                '  <button type="button" class="btn btn-sm btn-light border btn-edit-cls" data-id="' + c.id + '">Edit</button>' +
                '  <button type="button" class="btn btn-sm btn-outline-danger btn-del-cls" data-id="' + c.id + '" data-name="' + esc(c.name) + '" title="' + (stuCount > 0 ? 'Pindahkan siswa terlebih dahulu sebelum menghapus' : 'Hapus Kelas') + '"><i class="bi bi-trash"></i></button>' +
                '</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="7" class="text-center py-4 text-secondary small">Belum ada rombongan kelas pada tingkat ini.</td></tr>';

      const presetOpts = KURIKULUM_MERDEKA_PRESETS.map(function (p) {
        return '<option value="' + esc(p) + '">' + esc(p) + '</option>';
      }).join('') + '<option value="__CUSTOM__">Kustom / Tulis Manual...</option>';

      html =
        '<div class="surface-card p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '  <div>' +
        '    <div class="fw-semibold">Rombongan Belajar · Model Kurikulum Merdeka</div>' +
        '    <div class="small text-secondary">Kelas X menggunakan Fase E (Umum), sedangkan Kelas XI &amp; XII menggunakan Fase F (Mata Pelajaran Pilihan). Total aktif: <strong class="font-mono">' + state.classes.length + '</strong> rombel.</div>' +
        '  </div>' +
        '  <div class="btn-group btn-group-sm" role="group" aria-label="Filter Tingkat Kelas">' +
        '    <button type="button" class="btn ' + (gFilter === 'ALL' ? 'btn-emerald' : 'btn-light border') + ' btn-cls-filter" data-grade="ALL">Semua (' + state.classes.length + ')</button>' +
        '    <button type="button" class="btn ' + (gFilter === 'X' ? 'btn-emerald' : 'btn-light border') + ' btn-cls-filter" data-grade="X">Kelas X · Fase E (' + countX + ')</button>' +
        '    <button type="button" class="btn ' + (gFilter === 'XI' ? 'btn-emerald' : 'btn-light border') + ' btn-cls-filter" data-grade="XI">Kelas XI · Fase F (' + countXI + ')</button>' +
        '    <button type="button" class="btn ' + (gFilter === 'XII' ? 'btn-emerald' : 'btn-light border') + ' btn-cls-filter" data-grade="XII">Kelas XII · Fase F (' + countXII + ')</button>' +
        '  </div>' +
        '</div>' +
        '<div class="row g-3">' +
        '  <div class="col-lg-8"><div class="surface-card overflow-hidden"><div class="p-3 border-bottom fw-semibold">Daftar Rombel &amp; Penugasan Wali Kelas</div><div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Kelas</th><th>Tingkat &amp; Fase</th><th>Program Kurikulum Merdeka</th><th>TA</th><th>Wali Kelas</th><th>Siswa</th><th class="text-end">Aksi</th></tr></thead><tbody>' + cRows + '</tbody></table></div></div></div>' +
        '  <div class="col-lg-4"><div class="surface-card p-3"><h3 class="h6 fw-bold mb-3">Tambah Rombongan Kelas</h3><form id="form-new-class">' +
        '    <div class="row g-2 mb-2">' +
        '      <div class="col-6"><label class="form-label small fw-semibold mb-1">Nama Rombel</label><input type="text" id="nc-name" class="form-control form-control-sm" placeholder="Contoh: X-G" required maxlength="32"/></div>' +
        '      <div class="col-6"><label class="form-label small fw-semibold mb-1">Tingkat &amp; Fase</label><select id="nc-lvl" class="form-select form-select-sm"><option value="X">X (Fase E)</option><option value="XI">XI (Fase F)</option><option value="XII">XII (Fase F)</option></select></div>' +
        '    </div>' +
        '    <div class="mb-2"><label class="form-label small fw-semibold mb-1">Program Kurikulum Merdeka</label><select id="nc-prog-preset" class="form-select form-select-sm mb-2">' + presetOpts + '</select><input type="text" id="nc-prog" class="form-control form-control-sm" value="Fase E · Umum (Kurikulum Merdeka)" required/></div>' +
        '    <div class="row g-2 mb-3">' +
        '      <div class="col-5"><label class="form-label small fw-semibold mb-1">Tahun Ajaran</label><select id="nc-year" class="form-select form-select-sm font-mono" required>' + buildAcademicYearOptionsHtml(state.settings.active_academic_year) + '</select></div>' +
        '      <div class="col-7"><label class="form-label small fw-semibold mb-1">Wali Kelas</label><select id="nc-wali" class="form-select form-select-sm">' + waliOpts(null) + '</select></div>' +
        '    </div>' +
        '    <button type="submit" class="btn btn-sm btn-emerald w-100">Simpan Rombel Baru</button></form></div></div>' +
        '</div>';
    } else if (tab === 'schedules') {
      const uRes = await api.request('/users');
      const users = (uRes.users || []).filter(function (u) {
        return !Array.isArray(u.roles) || !u.roles.includes('ADMIN');
      });
      const uOpts = users.length
        ? users.map((u) => '<option value="' + u.id + '">' + esc(u.full_name) + '</option>').join('')
        : '<option value="">Belum ada guru non-Administrator</option>';
      const sOpts = state.subjects.length
        ? state.subjects.map((s) => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('')
        : '<option value="">-- Belum ada mapel (tambahkan manual) --</option>';
      const naClassCheckboxes = state.classes.length
        ? state.classes
            .map(
              (c) =>
                '<div class="col-4"><div class="form-check">' +
                '<input class="form-check-input na-class-cb" type="checkbox" value="' +
                c.id +
                '" data-grade="' +
                esc(c.grade_level) +
                '" id="na-cls-' +
                c.id +
                '" />' +
                '<label class="form-check-label" for="na-cls-' +
                c.id +
                '">' +
                esc(c.name) +
                '</label></div></div>'
            )
            .join('')
        : '<div class="col-12 text-secondary small">Belum ada kelas terdaftar.</div>';

      const assignQuery = (state.master.assignSearch || '').trim().toLowerCase();
      const filteredAssignments = assignQuery
        ? state.assignments.filter(function (a) {
            return (
              String(a.teacher_name || '').toLowerCase().includes(assignQuery) ||
              String(a.subject_name || '').toLowerCase().includes(assignQuery)
            );
          })
        : state.assignments;

      const aRows = filteredAssignments.length
        ? filteredAssignments
            .map(
              (a) =>
                '<tr><td class="fw-semibold">' +
                esc(a.subject_name) +
                '</td><td>' +
                esc(a.class_name) +
                '</td><td>' +
                esc(a.teacher_name) +
                '</td><td>' +
                esc(a.day_of_week) +
                (a.start_time ? ' ' + esc(a.start_time.slice(0, 5)) : '') +
                '</td><td class="font-mono">' +
                esc(a.session_count || 0) +
                ' pertemuan</td>' +
                '<td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger btn-del-assign" data-id="' + a.id + '"><i class="bi bi-trash"></i></button></td></tr>'
            )
            .join('')
        : '<tr><td colspan="6" class="text-center py-3 text-secondary small">Belum ada penugasan jadwal mengajar yang sesuai.</td></tr>';

      const subjQuery = (state.master.subjectSearch || '').trim().toLowerCase();
      const filteredSubjects = subjQuery
        ? state.subjects.filter(function (s) {
            return (
              String(s.name || '').toLowerCase().includes(subjQuery) ||
              String(s.code || '').toLowerCase().includes(subjQuery) ||
              String(s.subject_group || '').toLowerCase().includes(subjQuery)
            );
          })
        : state.subjects;

      const subjRows = filteredSubjects.length
        ? filteredSubjects
            .map(
              (s) =>
                '<tr><td class="font-mono fw-semibold">' +
                esc(s.code) +
                '</td><td>' +
                esc(s.name) +
                '</td><td class="small text-secondary">' +
                esc(s.subject_group || 'Umum') +
                '</td><td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger btn-del-subj" data-id="' +
                s.id +
                '" data-name="' +
                esc(s.name) +
                '" title="Hapus Mata Pelajaran"><i class="bi bi-trash"></i></button></td></tr>'
            )
            .join('')
        : '<tr><td colspan="4" class="text-center py-3 text-secondary small">Belum ada mata pelajaran yang sesuai dengan pencarian.</td></tr>';

      html =
        '<div class="row g-3">' +
        '  <div class="col-lg-8">' +
        '    <div class="surface-card overflow-hidden mb-3">' +
        '      <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '        <div class="fw-semibold">Daftar Mata Pelajaran (<span id="ms-subj-count" class="font-mono">' + filteredSubjects.length + '</span>)</div>' +
        '        <div class="input-group input-group-sm" style="width:240px;max-width:100%;">' +
        '          <span class="input-group-text bg-light border-end-0 text-secondary"><i class="bi bi-search"></i></span>' +
        '          <input type="search" id="ms-subj-search" class="form-control border-start-0" placeholder="Cari mata pelajaran..." value="' + esc(state.master.subjectSearch || '') + '" aria-label="Cari Mata Pelajaran" />' +
        '        </div>' +
        '      </div>' +
        '      <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Kode</th><th>Nama Mata Pelajaran</th><th>Kelompok</th><th class="text-end">Aksi</th></tr></thead><tbody id="ms-subj-tbody">' + subjRows + '</tbody></table></div>' +
        '    </div>' +
        '    <div class="surface-card overflow-hidden">' +
        '      <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '        <div class="fw-semibold">Penugasan Mapel &amp; Jadwal Fleksibel (<span id="ms-assign-count" class="font-mono">' + filteredAssignments.length + '</span>)</div>' +
        '        <div class="input-group input-group-sm" style="width:260px;max-width:100%;">' +
        '          <span class="input-group-text bg-light border-end-0 text-secondary"><i class="bi bi-search"></i></span>' +
        '          <input type="search" id="ms-assign-search" class="form-control border-start-0" placeholder="Cari guru pengampu / mapel..." value="' + esc(state.master.assignSearch || '') + '" aria-label="Cari Penugasan Mapel" />' +
        '        </div>' +
        '      </div>' +
        '      <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Mapel</th><th>Kelas</th><th>Guru Pengampu</th><th>Jadwal</th><th>Pertemuan</th><th></th></tr></thead><tbody id="ms-assign-tbody">' + aRows + '</tbody></table></div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="col-lg-4"><div class="surface-card p-3 mb-3"><h3 class="h6 fw-bold mb-2">Tambah Jadwal Mengajar</h3><form id="form-new-assign">' +
        '    <div class="mb-2"><label class="form-label small fw-semibold mb-1" for="na-teacher">Guru Pengampu</label><select id="na-teacher" class="form-select form-select-sm">' + uOpts + '</select></div>' +
        '    <div class="mb-2"><label class="form-label small fw-semibold mb-1" for="na-subj">Mata Pelajaran</label><select id="na-subj" class="form-select form-select-sm">' + sOpts + '</select></div>' +
        '    <div class="mb-2 border rounded p-2 bg-light" id="na-classes-wrap">' +
        '      <div class="d-flex flex-wrap justify-content-between align-items-center gap-1 mb-1">' +
        '        <span class="small fw-semibold">Checklist Kelas</span>' +
        '        <div class="d-flex flex-wrap gap-1">' +
        '          <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-na-cls-all">Semua</button>' +
        '          <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-na-cls-grade" data-grade="X">X</button>' +
        '          <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-na-cls-grade" data-grade="XI">XI</button>' +
        '          <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-na-cls-grade" data-grade="XII">XII</button>' +
        '          <button type="button" class="btn btn-sm btn-light border py-0 px-2" id="btn-na-cls-none">Kosongkan</button>' +
        '        </div>' +
        '      </div>' +
        '      <div class="row g-1 small" style="max-height:170px;overflow-y:auto;">' + naClassCheckboxes + '</div>' +
        '    </div>' +
        '    <div class="mb-3"><label class="form-label small fw-semibold mb-1" for="na-day">Hari Jadwal</label><select id="na-day" class="form-select form-select-sm"><option value="FLEKSIBEL">Fleksibel (Kapan Saja)</option><option value="SENIN">Senin</option><option value="SELASA">Selasa</option><option value="RABU">Rabu</option><option value="KAMIS">Kamis</option><option value="JUMAT">Jumat</option><option value="SABTU">Sabtu</option></select></div>' +
        '    <button type="submit" class="btn btn-sm btn-emerald w-100">Simpan Penugasan Mapel</button></form></div>' +
        '    <div class="surface-card p-3"><h3 class="h6 fw-bold mb-2">Tambah Mata Pelajaran</h3><form id="form-new-subj"><div class="mb-2"><input type="text" id="ns-code" class="form-control form-control-sm" placeholder="Kode (misal: SEJ)" required maxlength="24"/></div><div class="mb-2"><input type="text" id="ns-name" class="form-control form-control-sm" placeholder="Nama Mata Pelajaran" required maxlength="120"/></div><div class="mb-2"><select id="ns-group" class="form-select form-select-sm"><option value="Umum">Kelompok: Umum</option><option value="PAI">Kelompok: PAI</option><option value="Bahasa">Kelompok: Bahasa</option><option value="IPA">Kelompok: IPA</option><option value="IPS">Kelompok: IPS</option><option value="Keagamaan">Kelompok: Keagamaan</option><option value="Pilihan">Kelompok: Mapel Pilihan</option></select></div><button type="submit" class="btn btn-sm btn-emerald w-100">Tambah Mapel</button></form></div></div>' +
        '</div>' +
        '<div class="row g-3 mt-1">' +
        '  <div class="col-lg-6">' +
        buildExcelImportCard({
          type: 'subjects',
          title: 'Impor Mata Pelajaran dari Excel (.xlsx)',
          desc: 'Kolom: code (kode unik), name (nama mata pelajaran), subject_group (PAI/Umum/IPA/IPS/Keagamaan).',
          inputId: 'imp-subjects-file',
          btnId: 'btn-imp-subjects',
          outId: 'imp-subjects-out',
        }) +
        '  </div>' +
        '  <div class="col-lg-6">' +
        buildExcelImportCard({
          type: 'schedules',
          title: 'Impor Jadwal Mengajar dari Excel (.xlsx)',
          desc: 'Kolom: teacher_username (username/NIP), subject_code, class_name, day_of_week, start_time, end_time, academic_year, semester.',
          inputId: 'imp-schedules-file',
          btnId: 'btn-imp-schedules',
          outId: 'imp-schedules-out',
        }) +
        '  </div>' +
        '</div>';
    } else if (tab === 'bk') {
      const bRows = state.bkCatalog
        .map(
          (b) =>
            '<tr><td class="font-mono">' +
            esc(b.code) +
            '</td><td>' +
            esc(b.category) +
            '</td><td>' +
            esc(b.category === 'POSITIF' && b.aspect ? b.severity + ' (' + b.aspect + ')' : b.severity) +
            '</td><td>' +
            esc(b.title) +
            '</td><td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger btn-del-bk" data-id="' +
            b.id +
            '" data-title="' +
            esc(b.title) +
            '" title="Hapus Item Katalog"><i class="bi bi-trash"></i></button></td></tr>'
        )
        .join('');
      html =
        '<div class="row g-3">' +
        '  <div class="col-lg-8"><div class="surface-card overflow-hidden"><div class="p-3 border-bottom fw-semibold">Katalog Master BK &amp; Pelanggaran</div><div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Kode</th><th>Kategori</th><th>Tingkat / Aspek</th><th>Uraian</th><th class="text-end">Aksi</th></tr></thead><tbody>' + bRows + '</tbody></table></div></div></div>' +
        '  <div class="col-lg-4"><div class="surface-card p-3"><h3 class="h6 fw-bold mb-2">Tambah Katalog BK</h3><form id="form-new-bk"><div class="mb-2"><input type="text" id="nb-code" class="form-control form-control-sm" placeholder="Kode (BK-R09)" required/></div><div class="mb-2"><select id="nb-cat" class="form-select form-select-sm"><option value="PELANGGARAN">Pelanggaran</option><option value="POSITIF">Catatan Positif</option></select></div><div class="mb-2" id="nb-sev-wrap"><select id="nb-sev" class="form-select form-select-sm"><option value="RINGAN">Ringan</option><option value="SEDANG">Sedang</option><option value="BERAT">Berat</option></select></div><div class="mb-2 d-none" id="nb-aspect-wrap"><select id="nb-aspect" class="form-select form-select-sm"><option value="SOSIAL">Aspek: Sosial</option><option value="ORGANISASI">Aspek: Organisasi</option><option value="KERAJINAN">Aspek: Kerajinan</option><option value="KETERTIBAN">Aspek: Ketertiban</option></select></div><div class="mb-3"><input type="text" id="nb-title" class="form-control form-control-sm" placeholder="Uraian kriteria" required/></div><button type="submit" class="btn btn-sm btn-emerald w-100">Simpan Katalog</button></form></div></div>' +
        '</div>';
    } else if (tab === 'journal-categories') {
      const jcList = state.journalCategories || [];
      const jcRows = jcList.length
        ? jcList
            .map(function (c, idx) {
              const isEditing = String(state.master.editingJournalCatId) === String(c.id);
              if (isEditing) {
                return (
                  '<tr data-jcat-row="' + c.id + '">' +
                  '<td class="font-mono small">' + (idx + 1) + '</td>' +
                  '<td class="font-mono small">' + esc(c.code) + '</td>' +
                  '<td><input type="text" class="form-control form-control-sm jcat-edit-label" maxlength="120" value="' + esc(c.label) + '" /></td>' +
                  '<td><label class="form-check-label small d-flex align-items-center gap-1"><input type="checkbox" class="form-check-input jcat-edit-teach"' + (Number(c.is_teaching) ? ' checked' : '') + ' /> Mengajar</label></td>' +
                  '<td class="text-end text-nowrap">' +
                  '  <button type="button" class="btn btn-sm btn-emerald py-0 px-2 me-1 btn-save-jcat" data-id="' + c.id + '"><i class="bi bi-check-lg me-1"></i>Simpan</button>' +
                  '  <button type="button" class="btn btn-sm btn-light border py-0 px-2 btn-cancel-jcat">Batal</button>' +
                  '</td>' +
                  '</tr>'
                );
              }
              return (
                '<tr data-jcat-row="' + c.id + '">' +
                '<td class="font-mono small">' + (idx + 1) + '</td>' +
                '<td class="font-mono small text-secondary">' + esc(c.code) + '</td>' +
                '<td class="fw-semibold">' + esc(c.label) + '</td>' +
                '<td><span class="status-mark ' + (Number(c.is_teaching) ? 'mark-success' : 'mark-info') + '">' + (Number(c.is_teaching) ? 'Mengajar' : 'Non-Mengajar') + '</span></td>' +
                '<td class="text-end text-nowrap">' +
                '  <button type="button" class="btn btn-sm btn-light border py-0 px-2 me-1 btn-edit-jcat" data-id="' + c.id + '" title="Ubah / Rename"><i class="bi bi-pencil me-1"></i>Ubah</button>' +
                '  <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-del-jcat" data-id="' + c.id + '" data-label="' + esc(c.label) + '" title="Hapus"><i class="bi bi-trash"></i></button>' +
                '</td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada jenis kegiatan jurnal terdaftar.</td></tr>';

      html =
        '<div class="row g-3">' +
        '  <div class="col-lg-8">' +
        '    <div class="surface-card overflow-hidden">' +
        '      <div class="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '        <div>' +
        '          <div class="fw-semibold">Daftar Jenis Kegiatan Jurnal Harian Guru &amp; Kepala Madrasah</div>' +
        '          <div class="small text-secondary">Perubahan nama atau penambahan jenis kegiatan langsung berlaku pada pengisian dan rekap jurnal harian.</div>' +
        '        </div>' +
        '      </div>' +
        '      <div class="table-responsive">' +
        '        <table class="table table-sigap align-middle">' +
        '          <thead><tr><th style="width:48px;">No</th><th>Kode</th><th>Nama Jenis Kegiatan</th><th>Sifat Aktivitas</th><th class="text-end">Aksi</th></tr></thead>' +
        '          <tbody>' + jcRows + '</tbody>' +
        '        </table>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="col-lg-4">' +
        '    <div class="surface-card p-3">' +
        '      <h3 class="h6 fw-bold mb-2">Tambah Jenis Kegiatan Jurnal</h3>' +
        '      <form id="form-new-jcat">' +
        '        <div class="mb-2">' +
        '          <label class="form-label small fw-semibold mb-1" for="njc-label">Nama Jenis Kegiatan</label>' +
        '          <input type="text" id="njc-label" maxlength="120" class="form-control form-control-sm" placeholder="Contoh: Bimbingan Olimpiade" required />' +
        '        </div>' +
        '        <div class="mb-2">' +
        '          <label class="form-label small fw-semibold mb-1" for="njc-code">Kode (Opsional)</label>' +
        '          <input type="text" id="njc-code" maxlength="56" class="form-control form-control-sm font-mono" placeholder="Otomatis jika dikosongkan" />' +
        '        </div>' +
        '        <div class="form-check mb-3">' +
        '          <input class="form-check-input" type="checkbox" id="njc-teach" />' +
        '          <label class="form-check-label small" for="njc-teach">Hitung sebagai aktivitas mengajar di kelas</label>' +
        '        </div>' +
        '        <button type="submit" class="btn btn-sm btn-emerald w-100"><i class="bi bi-plus-lg me-1"></i>Tambah Jenis Kegiatan</button>' +
        '      </form>' +
        '    </div>' +
        '  </div>' +
        '</div>';
    }

    container.innerHTML = html;
    syncAdminSidebarHighlight();

    // Handler umum untuk unduh template & impor Excel di tab siswa/pengguna/mapel/jadwal
    container.querySelectorAll('.btn-dl-excel-tpl').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const type = btn.getAttribute('data-type');
        downloadWithAuth('/admin/import/template/' + type, 'template-impor-' + type + '.xlsx');
      });
    });

    container.querySelectorAll('.btn-run-excel-import').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const type = btn.getAttribute('data-type');
        const inputEl = document.getElementById(btn.getAttribute('data-input'));
        const outEl = document.getElementById(btn.getAttribute('data-out'));
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) {
          showToast('Pilih file Excel (.xlsx) terlebih dahulu.', 'warning');
          return;
        }
        btn.disabled = true;
        try {
          const base64 = await fileToBase64(file);
          const res = await api.request('/admin/import/' + type, {
            method: 'POST',
            body: { fileBase64: base64 },
          });
          showToast('Impor Excel selesai: ' + res.imported + ' berhasil, ' + res.skipped + ' dilewati.', res.imported > 0 ? 'success' : 'warning');
          await loadReferenceData();
          await renderMaster(container);
          const freshOut = document.getElementById(btn.getAttribute('data-out'));
          if (freshOut) {
            freshOut.classList.remove('d-none');
            const errList = Array.isArray(res.errors) && res.errors.length
              ? '<ul class="mb-0 mt-1 ps-3 text-danger">' + res.errors.slice(0, 8).map((er) => '<li>' + esc(er) + '</li>').join('') + '</ul>'
              : '';
            freshOut.innerHTML =
              '<div class="alert alert-' + (res.imported > 0 ? 'success' : 'warning') + ' py-2 px-3 mb-0">' +
              'Berhasil mengimpor <strong>' + esc(res.imported) + '</strong> dari ' + esc(res.totalRows) + ' baris' +
              (res.skipped > 0 ? ' (' + esc(res.skipped) + ' dilewati)' : '') +
              '.' + errList + '</div>';
          }
        } catch (err) {
          if (outEl) {
            outEl.classList.remove('d-none');
            outEl.innerHTML = '<div class="alert alert-danger py-2 px-3 mb-0">' + esc(err.message) + '</div>';
          }
          showToast(err.message, 'danger');
        } finally {
          btn.disabled = false;
        }
      });
    });

    if (tab === 'students') {
      function bindStudentRowActions() {
        container.querySelectorAll('.btn-edit-stu').forEach(function (b) {
          b.addEventListener('click', function () {
            const st = state.students.find((x) => x.id === Number(b.getAttribute('data-id')));
            if (st) openStudentModal(st);
          });
        });
        container.querySelectorAll('.btn-del-stu').forEach(function (b) {
          b.addEventListener('click', function () {
            const id = b.getAttribute('data-id');
            showConfirm('Hapus Siswa', 'Hapus permanen "' + b.getAttribute('data-name') + '"?', async function () {
              await api.request('/students/' + id, { method: 'DELETE' });
              showToast('Siswa dihapus.', 'success');
              await loadReferenceData();
              renderMaster(container);
            });
          });
        });
      }

      function refreshStudentRowsLive() {
        const stuClassFilter = state.master.studentClassId || 'ALL';
        const q = (state.master.studentSearch || '').trim().toLowerCase();
        const list = state.students.filter(function (s) {
          if (s.status !== state.master.studentStatus) return false;
          if (stuClassFilter !== 'ALL' && Number(s.class_id) !== Number(stuClassFilter)) return false;
          if (q) {
            const matchName = String(s.full_name || '').toLowerCase().includes(q);
            const matchNis = String(s.nis || '').toLowerCase().includes(q);
            const matchParent = String(s.parent_name || '').toLowerCase().includes(q);
            if (!matchName && !matchNis && !matchParent) return false;
          }
          return true;
        });
        const countEl = document.getElementById('ms-count');
        if (countEl) countEl.textContent = list.length + ' data';
        const tbodyEl = document.getElementById('ms-tbody');
        if (tbodyEl) {
          tbodyEl.innerHTML = list.length
            ? list
                .map(function (s) {
                  return (
                    '<tr>' +
                    '<td class="font-mono">' + esc(s.nis) + '</td>' +
                    '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
                    '<td>' + esc(s.class_name) + '</td>' +
                    '<td><span class="status-mark mark-neutral">' + esc(s.status) + (s.graduation_year ? ' ' + s.graduation_year : '') + '</span></td>' +
                    '<td class="small text-secondary">' + esc(s.parent_name || '-') + '</td>' +
                    '<td class="text-end text-nowrap">' +
                    '<button type="button" class="btn btn-sm btn-light border btn-edit-stu" data-id="' + s.id + '">Edit</button>' +
                    ' <button type="button" class="btn btn-sm btn-outline-danger btn-del-stu" data-id="' + s.id + '" data-name="' + esc(s.full_name) + '"><i class="bi bi-trash"></i></button>' +
                    '</td></tr>'
                  );
                })
                .join('')
            : '<tr><td colspan="6" class="text-center py-4 text-secondary small">Belum ada data siswa yang sesuai dengan filter atau pencarian.</td></tr>';
          bindStudentRowActions();
        }
      }

      document.getElementById('ms-status').addEventListener('change', function (e) {
        state.master.studentStatus = e.target.value;
        renderMaster(container);
      });
      const msClassEl = document.getElementById('ms-class');
      if (msClassEl) {
        msClassEl.addEventListener('change', function (e) {
          state.master.studentClassId = e.target.value || 'ALL';
          renderMaster(container);
        });
      }
      const msSearchEl = document.getElementById('ms-search');
      if (msSearchEl) {
        msSearchEl.addEventListener('input', function (e) {
          state.master.studentSearch = e.target.value || '';
          refreshStudentRowsLive();
        });
      }
      const addStuBtn = document.getElementById('btn-ms-add-stu');
      if (addStuBtn) {
        addStuBtn.addEventListener('click', function () {
          openStudentModal(null);
        });
      }
      bindStudentRowActions();
    } else if (tab === 'promotions') {
      const classById = new Map(state.classes.map((c) => [Number(c.id), c]));

      function getSelectedPromStudents() {
        return Array.from(state.master.selectedPromotions)
          .map((sid) => state.students.find((x) => x.id === Number(sid)))
          .filter(Boolean);
      }

      function syncPromotionsFormUI() {
        const promTypeEl = document.getElementById('prom-type');
        const classWrapEl = document.getElementById('prom-class-wrap');
        const classSelectEl = document.getElementById('prom-class');
        const classLabelEl = document.getElementById('prom-class-label');
        const reasonWrapEl = document.getElementById('prom-reason-wrap');
        const hintEl = document.getElementById('prom-hint');
        const noteLabelEl = document.getElementById('prom-note-label');
        if (!promTypeEl || !classWrapEl || !classSelectEl || !reasonWrapEl) return;

        const promType = promTypeEl.value;
        const selectedList = getSelectedPromStudents();
        const selectedGrades = Array.from(
          new Set(
            selectedList
              .map((s) => {
                const c = classById.get(Number(s.class_id));
                return c ? c.grade_level : null;
              })
              .filter(Boolean)
          )
        );
        const filterClassObj =
          state.master.promClassFilter !== 'ALL'
            ? classById.get(Number(state.master.promClassFilter))
            : null;
        const effectiveGrades =
          selectedGrades.length > 0
            ? selectedGrades
            : filterClassObj && filterClassObj.grade_level
            ? [filterClassObj.grade_level]
            : [];

        if (promType === 'LULUS_ALUMNI') {
          classWrapEl.classList.add('d-none');
          reasonWrapEl.classList.add('d-none');
          if (noteLabelEl) noteLabelEl.textContent = 'Catatan SK / Tahun Lulus (Opsional)';
          const nonXii = selectedList.filter((s) => {
            const c = classById.get(Number(s.class_id));
            return !c || c.grade_level !== 'XII';
          });
          if (hintEl) {
            if (nonXii.length > 0) {
              hintEl.className = 'small text-danger mb-2';
              hintEl.textContent =
                'Lulus / Alumni hanya berlaku untuk siswa Kelas XII (' +
                nonXii.length +
                ' siswa terpilih bukan dari Kelas XII).';
            } else {
              hintEl.className = 'small text-secondary mb-2';
              hintEl.textContent = 'Khusus untuk siswa Kelas XII yang dinyatakan lulus menjadi Alumni.';
            }
          }
          return;
        }

        if (promType === 'PINDAH_KELUAR') {
          classWrapEl.classList.add('d-none');
          reasonWrapEl.classList.remove('d-none');
          if (noteLabelEl) noteLabelEl.textContent = 'Catatan / Nomor Surat Pindah (Opsional)';
          if (hintEl) {
            hintEl.className = 'small text-secondary mb-2';
            hintEl.textContent = 'Siswa yang dimutasi keluar akan berstatus PINDAH dan dicatat alasannya pada riwayat.';
          }
          return;
        }

        classWrapEl.classList.remove('d-none');
        reasonWrapEl.classList.add('d-none');
        if (noteLabelEl) noteLabelEl.textContent = 'Catatan SK / Tahun Ajaran (Opsional)';

        const prevVal = classSelectEl.value;
        let allowedClasses = [];
        let hintText = '';
        let hintCls = 'small text-secondary mb-2';

        if (promType === 'NAIK_KELAS') {
          if (classLabelEl) classLabelEl.textContent = 'Kelas Tujuan (Naik 1 Tingkat)';
          if (effectiveGrades.length > 1) {
            allowedClasses = [];
            hintText =
              'Siswa terpilih berasal dari beberapa jenjang (' +
              effectiveGrades.join(', ') +
              '). Proses Naik Kelas hanya dapat diproses per jenjang karena setiap jenjang naik 1 tingkat.';
            hintCls = 'small text-danger mb-2';
          } else if (effectiveGrades.length === 1) {
            const srcGrade = effectiveGrades[0];
            const srcRank = GRADE_RANK[srcGrade] || 0;
            if (srcRank >= 3) {
              allowedClasses = [];
              hintText = 'Siswa Kelas XII tidak dapat naik kelas lagi. Gunakan Lulus / Alumni atau Pindah Kelas.';
              hintCls = 'small text-danger mb-2';
            } else {
              const exactTargetRank = srcRank + 1;
              allowedClasses = state.classes.filter((c) => (GRADE_RANK[c.grade_level] || 0) === exactTargetRank);
              hintText =
                srcGrade === 'X'
                  ? 'Siswa Kelas X hanya dapat naik 1 jenjang ke Kelas XI.'
                  : 'Siswa Kelas XI hanya dapat naik 1 jenjang ke Kelas XII.';
            }
          } else {
            allowedClasses = state.classes.filter((c) => (GRADE_RANK[c.grade_level] || 0) >= 2);
            hintText = 'Pilih siswa atau filter kelas asal terlebih dahulu (Kelas X → XI, Kelas XI → XII).';
          }
        } else {
          if (classLabelEl) classLabelEl.textContent = 'Kelas Tujuan (Jenjang yang Sama)';
          if (effectiveGrades.length > 1) {
            allowedClasses = [];
            hintText =
              'Siswa terpilih berasal dari beberapa jenjang (' +
              effectiveGrades.join(', ') +
              '). Pindah Kelas hanya bisa untuk jenjang yang sama.';
            hintCls = 'small text-danger mb-2';
          } else if (effectiveGrades.length === 1) {
            allowedClasses = state.classes.filter((c) => c.grade_level === effectiveGrades[0]);
            hintText = 'Hanya menampilkan kelas pada jenjang yang sama (Kelas ' + effectiveGrades[0] + ').';
          } else {
            allowedClasses = state.classes.slice();
            hintText = 'Pilih siswa atau filter kelas terlebih dahulu untuk menyaring kelas jenjang yang sama.';
          }
        }

        if (allowedClasses.length > 0) {
          classSelectEl.innerHTML = allowedClasses
            .map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>')
            .join('');
          if (allowedClasses.some((c) => String(c.id) === String(prevVal))) {
            classSelectEl.value = prevVal;
          }
          classSelectEl.disabled = false;
        } else {
          classSelectEl.innerHTML = '<option value="">-- Tidak ada kelas tujuan yang memenuhi syarat --</option>';
          classSelectEl.disabled = true;
        }
        if (hintEl) {
          hintEl.className = hintCls;
          hintEl.textContent = hintText;
        }
      }

      function bindPromCheckboxes() {
        container.querySelectorAll('.stu-prom-cb').forEach(function (cb) {
          cb.addEventListener('change', function () {
            const id = Number(cb.value);
            if (cb.checked) state.master.selectedPromotions.add(id);
            else state.master.selectedPromotions.delete(id);
            syncPromotionsFormUI();
          });
        });
      }

      function refreshPromotionRowsLive() {
        const pf = state.master.promClassFilter || 'ALL';
        const pq = (state.master.promSearch || '').trim().toLowerCase();
        const matchFn = function (s) {
          if (!pq) return true;
          return (
            String(s.full_name || '').toLowerCase().includes(pq) ||
            String(s.nis || '').toLowerCase().includes(pq)
          );
        };
        const activeList = state.students.filter(function (s) {
          if (s.status !== 'AKTIF') return false;
          if (pf !== 'ALL' && Number(s.class_id) !== Number(pf)) return false;
          return matchFn(s);
        });
        const alumniList = state.students.filter(function (s) {
          if (s.status !== 'ALUMNI' && s.status !== 'PINDAH') return false;
          return matchFn(s);
        });
        const promTbody = document.getElementById('prom-tbody');
        if (promTbody) {
          promTbody.innerHTML = activeList.length
            ? activeList
                .map(function (s) {
                  const checked = state.master.selectedPromotions.has(s.id) ? ' checked' : '';
                  return (
                    '<tr>' +
                    '<td><input type="checkbox" class="form-check-input stu-prom-cb" value="' + s.id + '"' + checked + ' /></td>' +
                    '<td class="font-mono">' + esc(s.nis) + '</td>' +
                    '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
                    '<td>' + esc(s.class_name) + '</td>' +
                    '<td class="font-mono small">' + esc(s.entry_year || '-') + '</td>' +
                    '</tr>'
                  );
                })
                .join('')
            : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada siswa aktif sesuai filter atau pencarian ini.</td></tr>';
          bindPromCheckboxes();
        }
        const alumniCountEl = document.getElementById('prom-alumni-count');
        if (alumniCountEl) alumniCountEl.textContent = String(alumniList.length);
        const alumniTbody = document.getElementById('prom-alumni-tbody');
        if (alumniTbody) {
          alumniTbody.innerHTML = alumniList.length
            ? alumniList
                .map(function (s) {
                  return (
                    '<tr>' +
                    '<td class="font-mono">' + esc(s.nis) + '</td>' +
                    '<td class="fw-semibold">' + esc(s.full_name) + '</td>' +
                    '<td>' + esc(s.class_name) + '</td>' +
                    '<td><span class="status-mark ' + (s.status === 'ALUMNI' ? 'mark-success' : 'mark-warning') + '">' + esc(s.status) + (s.graduation_year ? ' · ' + esc(s.graduation_year) : '') + '</span></td>' +
                    '<td class="small text-secondary">' + esc(s.parent_name || '-') + '</td>' +
                    '</tr>'
                  );
                })
                .join('')
            : '<tr><td colspan="5" class="text-center py-3 text-secondary small">Belum ada data Alumni atau Siswa Pindah sesuai pencarian.</td></tr>';
        }
      }

      const promFilterEl = document.getElementById('prom-class-filter');
      if (promFilterEl) {
        promFilterEl.addEventListener('change', function (e) {
          state.master.promClassFilter = e.target.value || 'ALL';
          state.master.selectedPromotions.clear();
          renderMaster(container);
        });
      }
      const promSearchEl = document.getElementById('prom-search');
      if (promSearchEl) {
        promSearchEl.addEventListener('input', function (e) {
          state.master.promSearch = e.target.value || '';
          refreshPromotionRowsLive();
        });
      }
      const promTypeEl = document.getElementById('prom-type');
      if (promTypeEl) {
        promTypeEl.addEventListener('change', syncPromotionsFormUI);
      }
      const btnSelectAll = document.getElementById('btn-prom-select-all');
      if (btnSelectAll) {
        btnSelectAll.addEventListener('click', function () {
          container.querySelectorAll('.stu-prom-cb').forEach(function (cb) {
            cb.checked = true;
            state.master.selectedPromotions.add(Number(cb.value));
          });
          syncPromotionsFormUI();
        });
      }
      const btnClear = document.getElementById('btn-prom-clear');
      if (btnClear) {
        btnClear.addEventListener('click', function () {
          container.querySelectorAll('.stu-prom-cb').forEach(function (cb) {
            cb.checked = false;
          });
          state.master.selectedPromotions.clear();
          syncPromotionsFormUI();
        });
      }
      bindPromCheckboxes();

      syncPromotionsFormUI();

      const promBtn = document.getElementById('btn-run-prom');
      if (promBtn) {
        promBtn.addEventListener('click', async function () {
          const ids = Array.from(state.master.selectedPromotions);
          if (!ids.length) return showToast('Centang siswa yang akan diproses terlebih dahulu.', 'warning');
          const movementType = document.getElementById('prom-type').value;
          const selectedList = getSelectedPromStudents();
          const reasonVal = document.getElementById('prom-reason') ? document.getElementById('prom-reason').value.trim() : '';
          const noteVal = document.getElementById('prom-note').value.trim();

          let toClassId = null;
          if (movementType === 'NAIK_KELAS' || movementType === 'PINDAH_KELAS') {
            const clsVal = document.getElementById('prom-class').value;
            toClassId = clsVal ? Number(clsVal) : null;
            if (!toClassId) {
              return showToast('Kelas tujuan yang sesuai syarat wajib dipilih.', 'warning');
            }
            const toCls = classById.get(toClassId);
            const toRank = toCls ? GRADE_RANK[toCls.grade_level] || 0 : 0;
            for (const st of selectedList) {
              const fromCls = classById.get(Number(st.class_id));
              const fromRank = fromCls ? GRADE_RANK[fromCls.grade_level] || 0 : 0;
              if (movementType === 'NAIK_KELAS') {
                if (fromRank > 0 && toRank !== fromRank + 1) {
                  const targetHint = fromRank === 1 ? 'Kelas XI' : fromRank === 2 ? 'Kelas XII' : '';
                  return showToast(
                    targetHint
                      ? st.full_name + ' (' + fromCls.name + ') hanya dapat naik 1 jenjang ke ' + targetHint + '.'
                      : st.full_name + ' (' + fromCls.name + ') tidak dapat naik kelas lagi.',
                    'warning'
                  );
                }
              } else if (movementType === 'PINDAH_KELAS') {
                if (!fromCls || !toCls || fromCls.grade_level !== toCls.grade_level) {
                  return showToast(
                    'Pindah Kelas untuk ' + st.full_name + ' hanya diizinkan pada jenjang yang sama.',
                    'warning'
                  );
                }
              }
            }
          } else if (movementType === 'LULUS_ALUMNI') {
            const invalidStu = selectedList.find((st) => {
              const c = classById.get(Number(st.class_id));
              return !c || c.grade_level !== 'XII';
            });
            if (invalidStu) {
              return showToast('Proses Lulus / Alumni hanya dapat dilakukan untuk siswa Kelas XII.', 'warning');
            }
          } else if (movementType === 'PINDAH_KELUAR') {
            if (reasonVal.length < 3) {
              document.getElementById('prom-reason').focus();
              return showToast('Alasan mutasi keluar wajib diisi (minimal 3 karakter).', 'warning');
            }
          }

          try {
            const res = await api.request('/students/promotions', {
              method: 'POST',
              body: {
                student_ids: ids,
                movement_type: movementType,
                to_class_id: toClassId,
                reason: movementType === 'PINDAH_KELUAR' ? reasonVal : undefined,
                notes: noteVal,
              },
            });
            state.master.selectedPromotions.clear();
            showToast('Berhasil memproses ' + res.processed + ' siswa.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
    } else if (tab === 'users') {
      function syncNuRoleAndClassVisibility(changedCode) {
        const adminCb = container.querySelector('#nu-r-ADMIN');
        const kepmadCb = container.querySelector('#nu-r-KEPALA_MADRASAH');
        const mapelCb = container.querySelector('#nu-r-GURU_MAPEL');
        const bkCb = container.querySelector('#nu-r-GURU_BK');
        const classesWrap = container.querySelector('#nu-classes-wrap');
        const subjectsWrap = container.querySelector('#nu-subjects-wrap');

        if (changedCode === 'ADMIN' && adminCb && adminCb.checked) {
          container.querySelectorAll('.nu-role-cb').forEach(function (cb) {
            if (cb.value !== 'ADMIN') cb.checked = false;
          });
        } else if (changedCode && changedCode !== 'ADMIN' && adminCb) {
          const changedEl = container.querySelector('#nu-r-' + changedCode);
          if (changedEl && changedEl.checked) adminCb.checked = false;
        }

        const isAdminRole = Boolean(adminCb && adminCb.checked);
        const isKepmad = Boolean(kepmadCb && kepmadCb.checked);
        const hasMapel = Boolean(mapelCb && mapelCb.checked);
        const hasMapelOrBk = Boolean(hasMapel || (bkCb && bkCb.checked));
        if (classesWrap) {
          classesWrap.classList.toggle('d-none', !(hasMapelOrBk && !isKepmad && !isAdminRole));
        }
        if (subjectsWrap) {
          subjectsWrap.classList.toggle('d-none', !(hasMapel && !isAdminRole));
        }
      }

      container.querySelectorAll('.nu-role-cb').forEach(function (cb) {
        cb.addEventListener('change', function () {
          syncNuRoleAndClassVisibility(cb.value);
        });
      });

      container.querySelectorAll('.btn-nu-cls-grade').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const gr = btn.getAttribute('data-grade');
          const cbs = Array.from(container.querySelectorAll('.nu-class-cb[data-grade="' + gr + '"]'));
          const allChecked = cbs.length > 0 && cbs.every((cb) => cb.checked);
          cbs.forEach((cb) => {
            cb.checked = !allChecked;
          });
        });
      });
      const btnNuClsAll = document.getElementById('btn-nu-cls-all');
      if (btnNuClsAll) {
        btnNuClsAll.addEventListener('click', function () {
          container.querySelectorAll('.nu-class-cb').forEach(function (cb) {
            cb.checked = true;
          });
        });
      }
      const btnNuClsNone = document.getElementById('btn-nu-cls-none');
      if (btnNuClsNone) {
        btnNuClsNone.addEventListener('click', function () {
          container.querySelectorAll('.nu-class-cb').forEach(function (cb) {
            cb.checked = false;
          });
        });
      }

      const btnNuSubjAll = document.getElementById('btn-nu-subj-all');
      if (btnNuSubjAll) {
        btnNuSubjAll.addEventListener('click', function () {
          container.querySelectorAll('.nu-subject-cb').forEach(function (cb) {
            cb.checked = true;
          });
        });
      }
      const btnNuSubjNone = document.getElementById('btn-nu-subj-none');
      if (btnNuSubjNone) {
        btnNuSubjNone.addEventListener('click', function () {
          container.querySelectorAll('.nu-subject-cb').forEach(function (cb) {
            cb.checked = false;
          });
        });
      }

      const f = document.getElementById('form-new-user');
      if (f) {
        f.addEventListener('submit', async function (e) {
          e.preventDefault();
          const roles = [];
          container.querySelectorAll('.nu-role-cb:checked').forEach((cb) => roles.push(cb.value));
          const classesWrap = container.querySelector('#nu-classes-wrap');
          const assignedClassIds = [];
          if (classesWrap && !classesWrap.classList.contains('d-none')) {
            container.querySelectorAll('.nu-class-cb:checked').forEach(function (cb) {
              assignedClassIds.push(Number(cb.value));
            });
          }
          const subjectsWrap = container.querySelector('#nu-subjects-wrap');
          const assignedSubjectIds = [];
          if (subjectsWrap && !subjectsWrap.classList.contains('d-none')) {
            container.querySelectorAll('.nu-subject-cb:checked').forEach(function (cb) {
              assignedSubjectIds.push(Number(cb.value));
            });
          }
          try {
            await api.request('/users', {
              method: 'POST',
              body: {
                username: document.getElementById('nu-user').value.trim(),
                full_name: document.getElementById('nu-name').value.trim(),
                password: document.getElementById('nu-pass').value,
                roles,
                assigned_class_ids: assignedClassIds,
                assigned_subject_ids: assignedSubjectIds,
              },
            });
            showToast('Pengguna GTK baru berhasil dibuat.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
      function bindUserRowActions() {
        container.querySelectorAll('.btn-edit-usr').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const u = state.users.find((x) => x.id === Number(btn.getAttribute('data-id')));
            if (u) openUserEditModal(u);
          });
        });
        container.querySelectorAll('.btn-reset-pw').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const u = state.users.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
            if (u) openResetPasswordModal(u);
          });
        });
        container.querySelectorAll('.btn-del-usr').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const uid = btn.getAttribute('data-id');
            const uname = btn.getAttribute('data-name') || 'pengguna ini';
            showConfirm('Hapus Pengguna GTK', 'Hapus permanen akun "' + uname + '" dari sistem?', async function () {
              try {
                await api.request('/users/' + uid, { method: 'DELETE' });
                showToast('Pengguna GTK berhasil dihapus.', 'success');
                await loadReferenceData();
                renderMaster(container);
              } catch (err) {
                showToast(err.message, 'danger');
              }
            });
          });
        });
      }

      const muSearchEl = document.getElementById('mu-search');
      if (muSearchEl) {
        const clsMap = {};
        state.classes.forEach(function (c) { clsMap[Number(c.id)] = c.name; });
        const subjMap = {};
        state.subjects.forEach(function (s) { subjMap[Number(s.id)] = s.name; });
        muSearchEl.addEventListener('input', function (e) {
          state.master.userSearch = e.target.value || '';
          const q = state.master.userSearch.trim().toLowerCase();
          const list = state.users.filter(function (u) {
            if (Array.isArray(u.roles) && u.roles.includes('ADMIN')) return false;
            if (!q) return true;
            return String(u.full_name || '').toLowerCase().includes(q);
          });
          const countEl = document.getElementById('mu-count');
          if (countEl) countEl.textContent = String(list.length);
          const tbodyEl = document.getElementById('mu-tbody');
          if (tbodyEl) {
            tbodyEl.innerHTML = list.length
              ? list
                  .map(function (u) {
                    const isSelf = state.user && Number(u.id) === Number(state.user.id);
                    const isKepmad = Array.isArray(u.roles) && u.roles.includes('KEPALA_MADRASAH');
                    const isMapel = Array.isArray(u.roles) && u.roles.includes('GURU_MAPEL');
                    const assignedNames =
                      !isKepmad && Array.isArray(u.assigned_class_ids)
                        ? u.assigned_class_ids.map((cid) => clsMap[Number(cid)]).filter(Boolean)
                        : [];
                    const assignedSubjectNames =
                      isMapel && Array.isArray(u.assigned_subject_ids)
                        ? u.assigned_subject_ids.map((sid) => subjMap[Number(sid)]).filter(Boolean)
                        : [];
                    const classMeta = assignedNames.length
                      ? '<div class="text-secondary mt-1" style="font-size:0.74rem;">Kelas ampu: ' + esc(assignedNames.join(', ')) + '</div>'
                      : '';
                    const subjectMeta = assignedSubjectNames.length
                      ? '<div class="text-secondary mt-1" style="font-size:0.74rem;">Mapel ampu: ' + esc(assignedSubjectNames.join(', ')) + '</div>'
                      : '';
                    const delBtn = isSelf
                      ? ''
                      : ' <button type="button" class="btn btn-sm btn-outline-danger btn-del-usr" data-id="' +
                        u.id +
                        '" data-name="' +
                        esc(u.full_name) +
                        '" title="Hapus Pengguna"><i class="bi bi-trash"></i></button>';
                    return (
                      '<tr><td class="font-mono">' +
                      esc(u.username) +
                      '</td><td class="fw-semibold">' +
                      esc(u.full_name) +
                      '</td><td class="small">' +
                      esc(formatRoles(u.roles)) +
                      classMeta +
                      subjectMeta +
                      '</td><td><span class="status-mark ' +
                      (u.is_active ? 'mark-success' : 'mark-neutral') +
                      '">' +
                      (u.is_active ? 'Aktif' : 'Nonaktif') +
                      '</span></td>' +
                      '<td class="text-end text-nowrap"><button type="button" class="btn btn-sm btn-light border btn-edit-usr" data-id="' +
                      u.id +
                      '">Edit Peran</button> ' +
                      '<button type="button" class="btn btn-sm btn-light border btn-reset-pw" data-id="' +
                      u.id +
                      '"><i class="bi bi-key me-1"></i>Reset Sandi</button>' +
                      delBtn +
                      '</td></tr>'
                    );
                  })
                  .join('')
              : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada akun GTK yang sesuai dengan pencarian.</td></tr>';
            bindUserRowActions();
          }
        });
      }

      const gotoAdminBtn = document.getElementById('btn-goto-admin-profile');
      if (gotoAdminBtn) {
        gotoAdminBtn.addEventListener('click', function () {
          switchView('admin-profile');
        });
      }
      bindUserRowActions();
    } else if (tab === 'classes') {
      const ncLvl = document.getElementById('nc-lvl');
      const ncPreset = document.getElementById('nc-prog-preset');
      const ncProg = document.getElementById('nc-prog');
      if (ncLvl && ncPreset && ncProg) {
        ncLvl.addEventListener('change', function () {
          const def = getDefaultProgramForGrade(ncLvl.value);
          ncProg.value = def;
          ncPreset.value = def;
        });
        ncPreset.addEventListener('change', function () {
          if (ncPreset.value !== '__CUSTOM__') {
            ncProg.value = ncPreset.value;
          } else {
            ncProg.focus();
          }
        });
        ncProg.addEventListener('input', function () {
          const val = ncProg.value.trim();
          ncPreset.value = KURIKULUM_MERDEKA_PRESETS.includes(val) ? val : '__CUSTOM__';
        });
      }

      container.querySelectorAll('.btn-cls-filter').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.master.classGradeFilter = btn.getAttribute('data-grade') || 'ALL';
          renderMaster(container);
        });
      });

      const f = document.getElementById('form-new-class');
      if (f) {
        f.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            const waliVal = document.getElementById('nc-wali').value;
            await api.request('/classes', {
              method: 'POST',
              body: {
                name: document.getElementById('nc-name').value.trim(),
                grade_level: document.getElementById('nc-lvl').value,
                major_program: document.getElementById('nc-prog').value.trim(),
                academic_year: document.getElementById('nc-year').value.trim(),
                homeroom_teacher_id: waliVal ? Number(waliVal) : null,
              },
            });
            showToast('Rombongan kelas baru berhasil ditambahkan.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
      container.querySelectorAll('.cls-wali-select').forEach(function (sel) {
        sel.addEventListener('change', async function () {
          const cid = sel.getAttribute('data-id');
          try {
            await api.request('/classes/' + cid, {
              method: 'PATCH',
              body: { homeroom_teacher_id: sel.value ? Number(sel.value) : null },
            });
            showToast('Wali kelas berhasil diperbarui.', 'success');
            await loadReferenceData();
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });
      const nonAdminWaliList = filterEligibleWaliKelasUsers((await api.request('/users')).users);
      container.querySelectorAll('.btn-edit-cls').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cls = state.classes.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
          if (cls) openClassEditModal(cls, nonAdminWaliList);
        });
      });
      container.querySelectorAll('.btn-del-cls').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const cid = btn.getAttribute('data-id');
          const cname = btn.getAttribute('data-name') || 'kelas ini';
          showConfirm('Hapus Rombongan Kelas', 'Hapus permanen kelas "' + cname + '"?', async function () {
            try {
              await api.request('/classes/' + cid, { method: 'DELETE' });
              showToast('Kelas ' + cname + ' berhasil dihapus.', 'success');
              await loadReferenceData();
              renderMaster(container);
            } catch (err) {
              showToast(err.message, 'danger');
            }
          });
        });
      });
    } else if (tab === 'schedules') {
      const btnNaAll = document.getElementById('btn-na-cls-all');
      if (btnNaAll) {
        btnNaAll.addEventListener('click', function () {
          container.querySelectorAll('.na-class-cb').forEach(function (cb) {
            cb.checked = true;
          });
        });
      }
      const btnNaNone = document.getElementById('btn-na-cls-none');
      if (btnNaNone) {
        btnNaNone.addEventListener('click', function () {
          container.querySelectorAll('.na-class-cb').forEach(function (cb) {
            cb.checked = false;
          });
        });
      }
      container.querySelectorAll('.btn-na-cls-grade').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const g = btn.getAttribute('data-grade');
          container.querySelectorAll('.na-class-cb').forEach(function (cb) {
            if (cb.getAttribute('data-grade') === g) cb.checked = true;
          });
        });
      });

      const fa = document.getElementById('form-new-assign');
      if (fa) {
        fa.addEventListener('submit', async function (e) {
          e.preventDefault();
          const subjectId = Number(document.getElementById('na-subj').value);
          if (!subjectId) {
            showToast('Tambahkan dan pilih mata pelajaran terlebih dahulu.', 'warning');
            return;
          }
          const classIds = [];
          container.querySelectorAll('.na-class-cb:checked').forEach(function (cb) {
            classIds.push(Number(cb.value));
          });
          if (!classIds.length) {
            showToast('Pilih minimal satu kelas pada checklist kelas.', 'warning');
            return;
          }
          try {
            const res = await api.request('/teaching-assignments', {
              method: 'POST',
              body: {
                teacher_id: Number(document.getElementById('na-teacher').value),
                subject_id: subjectId,
                class_ids: classIds,
                day_of_week: document.getElementById('na-day').value,
              },
            });
            const createdCount = res.created_count || 1;
            const skippedCount = res.skipped_count || 0;
            showToast(
              createdCount +
                ' jadwal mapel berhasil ditambahkan' +
                (skippedCount > 0 ? ' (' + skippedCount + ' sudah terdaftar).' : '.'),
              'success'
            );
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
      const fs = document.getElementById('form-new-subj');
      if (fs) {
        fs.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            const groupEl = document.getElementById('ns-group');
            await api.request('/subjects', {
              method: 'POST',
              body: {
                code: document.getElementById('ns-code').value.trim(),
                name: document.getElementById('ns-name').value.trim(),
                subject_group: groupEl ? groupEl.value : 'Umum',
              },
            });
            showToast('Mata pelajaran ditambahkan.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
      function bindSubjDeleteButtons() {
        container.querySelectorAll('.btn-del-subj').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const sid = btn.getAttribute('data-id');
            const sname = btn.getAttribute('data-name') || 'mata pelajaran ini';
            showConfirm('Hapus Mata Pelajaran', 'Hapus mata pelajaran "' + sname + '"?', async function () {
              try {
                await api.request('/subjects/' + sid, { method: 'DELETE' });
                showToast('Mata pelajaran "' + sname + '" berhasil dihapus.', 'success');
                await loadReferenceData();
                renderMaster(container);
              } catch (err) {
                showToast(err.message, 'danger');
              }
            });
          });
        });
      }

      function bindAssignDeleteButtons() {
        container.querySelectorAll('.btn-del-assign').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            await api.request('/teaching-assignments/' + btn.getAttribute('data-id'), { method: 'DELETE' });
            await loadReferenceData();
            renderMaster(container);
          });
        });
      }

      const subjSearchEl = document.getElementById('ms-subj-search');
      if (subjSearchEl) {
        subjSearchEl.addEventListener('input', function (e) {
          state.master.subjectSearch = e.target.value || '';
          const q = state.master.subjectSearch.trim().toLowerCase();
          const list = q
            ? state.subjects.filter(function (s) {
                return (
                  String(s.name || '').toLowerCase().includes(q) ||
                  String(s.code || '').toLowerCase().includes(q) ||
                  String(s.subject_group || '').toLowerCase().includes(q)
                );
              })
            : state.subjects;
          const countEl = document.getElementById('ms-subj-count');
          if (countEl) countEl.textContent = String(list.length);
          const tbodyEl = document.getElementById('ms-subj-tbody');
          if (tbodyEl) {
            tbodyEl.innerHTML = list.length
              ? list
                  .map(
                    (s) =>
                      '<tr><td class="font-mono fw-semibold">' +
                      esc(s.code) +
                      '</td><td>' +
                      esc(s.name) +
                      '</td><td class="small text-secondary">' +
                      esc(s.subject_group || 'Umum') +
                      '</td><td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger btn-del-subj" data-id="' +
                      s.id +
                      '" data-name="' +
                      esc(s.name) +
                      '" title="Hapus Mata Pelajaran"><i class="bi bi-trash"></i></button></td></tr>'
                  )
                  .join('')
              : '<tr><td colspan="4" class="text-center py-3 text-secondary small">Belum ada mata pelajaran yang sesuai dengan pencarian.</td></tr>';
            bindSubjDeleteButtons();
          }
        });
      }

      const assignSearchEl = document.getElementById('ms-assign-search');
      if (assignSearchEl) {
        assignSearchEl.addEventListener('input', function (e) {
          state.master.assignSearch = e.target.value || '';
          const q = state.master.assignSearch.trim().toLowerCase();
          const list = q
            ? state.assignments.filter(function (a) {
                return (
                  String(a.teacher_name || '').toLowerCase().includes(q) ||
                  String(a.subject_name || '').toLowerCase().includes(q)
                );
              })
            : state.assignments;
          const countEl = document.getElementById('ms-assign-count');
          if (countEl) countEl.textContent = String(list.length);
          const tbodyEl = document.getElementById('ms-assign-tbody');
          if (tbodyEl) {
            tbodyEl.innerHTML = list.length
              ? list
                  .map(
                    (a) =>
                      '<tr><td class="fw-semibold">' +
                      esc(a.subject_name) +
                      '</td><td>' +
                      esc(a.class_name) +
                      '</td><td>' +
                      esc(a.teacher_name) +
                      '</td><td>' +
                      esc(a.day_of_week) +
                      (a.start_time ? ' ' + esc(a.start_time.slice(0, 5)) : '') +
                      '</td><td class="font-mono">' +
                      esc(a.session_count || 0) +
                      ' pertemuan</td>' +
                      '<td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger btn-del-assign" data-id="' + a.id + '"><i class="bi bi-trash"></i></button></td></tr>'
                  )
                  .join('')
              : '<tr><td colspan="6" class="text-center py-3 text-secondary small">Belum ada penugasan jadwal mengajar yang sesuai.</td></tr>';
            bindAssignDeleteButtons();
          }
        });
      }

      bindSubjDeleteButtons();
      bindAssignDeleteButtons();
    } else if (tab === 'bk') {
      const nbCatEl = document.getElementById('nb-cat');
      const nbSevWrap = document.getElementById('nb-sev-wrap');
      const nbAspWrap = document.getElementById('nb-aspect-wrap');
      function syncNewBkFields() {
        if (!nbCatEl || !nbSevWrap || !nbAspWrap) return;
        const isPos = nbCatEl.value === 'POSITIF';
        nbSevWrap.classList.toggle('d-none', isPos);
        nbAspWrap.classList.toggle('d-none', !isPos);
      }
      if (nbCatEl && nbSevWrap && nbAspWrap) {
        nbCatEl.addEventListener('change', syncNewBkFields);
        syncNewBkFields();
      }
      const fbk = document.getElementById('form-new-bk');
      if (fbk) {
        fbk.addEventListener('submit', async function (e) {
          e.preventDefault();
          const catVal = document.getElementById('nb-cat').value;
          try {
            await api.request('/bk-catalog', {
              method: 'POST',
              body: {
                code: document.getElementById('nb-code').value.trim(),
                category: catVal,
                severity: catVal === 'POSITIF' ? 'POSITIF' : document.getElementById('nb-sev').value,
                aspect: catVal === 'POSITIF' ? document.getElementById('nb-aspect').value : '',
                title: document.getElementById('nb-title').value.trim(),
              },
            });
            showToast('Item katalog BK ditambahkan.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }
      container.querySelectorAll('.btn-del-bk').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const bid = btn.getAttribute('data-id');
          const btitle = btn.getAttribute('data-title') || 'item ini';
          showConfirm('Hapus Katalog Pelanggaran / BK', 'Hapus permanen "' + btitle + '" dari katalog?', async function () {
            try {
              await api.request('/bk-catalog/' + bid, { method: 'DELETE' });
              showToast('Item katalog berhasil dihapus.', 'success');
              await loadReferenceData();
              renderMaster(container);
            } catch (err) {
              showToast(err.message, 'danger');
            }
          });
        });
      });
    } else if (tab === 'journal-categories') {
      const fjc = document.getElementById('form-new-jcat');
      if (fjc) {
        fjc.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            await api.request('/journal-categories', {
              method: 'POST',
              body: {
                label: document.getElementById('njc-label').value.trim(),
                code: document.getElementById('njc-code').value.trim(),
                is_teaching: document.getElementById('njc-teach').checked,
              },
            });
            showToast('Jenis kegiatan jurnal berhasil ditambahkan.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      }

      container.querySelectorAll('.btn-edit-jcat').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.master.editingJournalCatId = btn.getAttribute('data-id');
          renderMaster(container);
        });
      });

      container.querySelectorAll('.btn-cancel-jcat').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.master.editingJournalCatId = null;
          renderMaster(container);
        });
      });

      container.querySelectorAll('.btn-save-jcat').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const jid = btn.getAttribute('data-id');
          const row = container.querySelector('tr[data-jcat-row="' + jid + '"]');
          const newLabel = row ? row.querySelector('.jcat-edit-label').value.trim() : '';
          const newTeach = row ? row.querySelector('.jcat-edit-teach').checked : false;
          if (!newLabel) {
            showToast('Nama jenis kegiatan tidak boleh kosong.', 'warning');
            return;
          }
          try {
            await api.request('/journal-categories/' + jid, {
              method: 'PATCH',
              body: { label: newLabel, is_teaching: newTeach },
            });
            state.master.editingJournalCatId = null;
            showToast('Jenis kegiatan jurnal berhasil diperbarui.', 'success');
            await loadReferenceData();
            renderMaster(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });

      container.querySelectorAll('.btn-del-jcat').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const jid = btn.getAttribute('data-id');
          const jlabel = btn.getAttribute('data-label') || 'jenis kegiatan ini';
          showConfirm(
            'Hapus Jenis Kegiatan Jurnal',
            'Hapus "' + jlabel + '" dari daftar pilihan jenis kegiatan jurnal? Catatan jurnal lama tetap tersimpan.',
            async function () {
              try {
                await api.request('/journal-categories/' + jid, { method: 'DELETE' });
                if (String(state.master.editingJournalCatId) === String(jid)) {
                  state.master.editingJournalCatId = null;
                }
                showToast('Jenis kegiatan jurnal berhasil dihapus.', 'success');
                await loadReferenceData();
                renderMaster(container);
              } catch (err) {
                showToast(err.message, 'danger');
              }
            }
          );
        });
      });
    }
  }

  // ===========================================================================
  // VIEW 5B: PENGATURAN APLIKASI, LOGO KOP & FAVICON (KHUSUS ADMINISTRATOR)
  // ===========================================================================
  async function renderSettings(container) {
    if (!hasRole('ADMIN')) {
      container.innerHTML =
        '<div class="alert alert-danger small">Akses ditolak: menu Pengaturan hanya dapat diakses oleh Administrator.</div>';
      return;
    }

    try {
      const freshRes = await api.request('/settings');
      if (freshRes && freshRes.settings) {
        state.settings = freshRes.settings;
        applyBrandLogos();
      }
    } catch (_) {
      // Gunakan state.settings terakhir jika gagal memuat ulang
    }

    const activeTab = ['all', 'general', 'favicon', 'logos'].includes(state.settingsTab)
      ? state.settingsTab
      : 'all';
    const s = state.settings || {};
    const kemenagPreviewHtml = s.has_logo_kemenag && s.logo_kemenag_url
      ? '<img src="' + esc(s.logo_kemenag_url) + '" alt="Logo Kemenag" style="width:72px;height:72px;object-fit:contain;" referrerpolicy="no-referrer"/>'
      : '<span class="small text-secondary text-center">Belum ada logo Kemenag</span>';
    const madrasahPreviewHtml = s.has_logo_madrasah && s.logo_madrasah_url
      ? '<img src="' + esc(s.logo_madrasah_url) + '" alt="Logo Madrasah" style="width:72px;height:72px;object-fit:contain;" referrerpolicy="no-referrer"/>'
      : '<img src="/assets/images/mansageka_emblem_1796887533532.jpg" alt="Logo Default Madrasah" style="width:72px;height:72px;object-fit:contain;" referrerpolicy="no-referrer"/>';
    const faviconPreviewSrc = getFaviconSrc();
    const academicYearOptionsHtml = buildAcademicYearOptionsHtml(s.active_academic_year || '2026/2027');

    const generalCardHtml =
      '<div class="surface-card p-4 h-100">' +
      '  <h3 class="h6 fw-bold mb-3"><i class="bi bi-sliders me-2 text-success"></i>Pengaturan Aplikasi &amp; Kop Dokumen</h3>' +
      '  <form id="form-settings">' +
      '    <div class="row g-3 mb-3">' +
      '      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Madrasah</label><input type="text" id="set-school" class="form-control form-control-sm" value="' + esc(s.school_name || 'MAN 1 Gunungkidul') + '" required/></div>' +
      '      <div class="col-md-3"><label class="form-label small fw-semibold">Tahun Ajaran Aktif</label><select id="set-year" class="form-select form-select-sm font-mono" required>' + academicYearOptionsHtml + '</select></div>' +
      '      <div class="col-md-3"><label class="form-label small fw-semibold">Semester Aktif</label><select id="set-sem" class="form-select form-select-sm"><option value="GANJIL"' + (s.active_semester === 'GANJIL' ? ' selected' : '') + '>GANJIL</option><option value="GENAP"' + (s.active_semester === 'GENAP' ? ' selected' : '') + '>GENAP</option></select></div>' +
      '    </div>' +
      '    <div class="mb-3"><label class="form-label small fw-semibold">Alamat Madrasah (Kop Surat)</label><input type="text" id="set-addr" class="form-control form-control-sm" placeholder="Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813" value="' + esc(s.school_address || 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813') + '"/></div>' +
      '    <div class="row g-3 mb-3">' +
      '      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Kepala Madrasah</label><input type="text" id="set-hm-name" class="form-control form-control-sm" value="' + esc(s.headmaster_name || '') + '"/></div>' +
      '      <div class="col-md-6"><label class="form-label small fw-semibold">NIP Kepala Madrasah</label><input type="text" id="set-hm-nip" class="form-control form-control-sm font-mono" value="' + esc(s.headmaster_nip || '') + '"/></div>' +
      '    </div>' +
      '    <div class="row g-3 mb-3">' +
      '      <div class="col-md-6"><label class="form-label small fw-semibold">Nama Kepala Kantor Kemenag (Atasan Kepala Madrasah)</label><input type="text" id="set-kemenag-name" class="form-control form-control-sm" placeholder="Untuk tanda tangan rekap jurnal Kepala Madrasah" value="' + esc(s.kakemenag_name || '') + '"/></div>' +
      '      <div class="col-md-6"><label class="form-label small fw-semibold">NIP Kepala Kantor Kemenag</label><input type="text" id="set-kemenag-nip" class="form-control form-control-sm font-mono" value="' + esc(s.kakemenag_nip || '') + '"/></div>' +
      '    </div>' +
      '    <div class="row g-2 mb-3">' +
      '      <div class="col-6 col-md-3"><label class="form-label small fw-semibold">Bobot Tugas (%)</label><input type="number" id="set-wt" class="form-control form-control-sm font-mono" value="' + esc(s.weight_tugas ?? 30) + '"/></div>' +
      '      <div class="col-6 col-md-3"><label class="form-label small fw-semibold">Bobot UH (%)</label><input type="number" id="set-wu" class="form-control form-control-sm font-mono" value="' + esc(s.weight_uh ?? 30) + '"/></div>' +
      '      <div class="col-6 col-md-3"><label class="form-label small fw-semibold">Bobot UTS (%)</label><input type="number" id="set-wts" class="form-control form-control-sm font-mono" value="' + esc(s.weight_uts ?? 20) + '"/></div>' +
      '      <div class="col-6 col-md-3"><label class="form-label small fw-semibold">Bobot UAS (%)</label><input type="number" id="set-was" class="form-control form-control-sm font-mono" value="' + esc(s.weight_uas ?? 20) + '"/></div>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-sm btn-emerald">Simpan Pengaturan Umum</button>' +
      '  </form>' +
      '</div>';

    const faviconCardHtml =
      '<div id="card-favicon-settings" class="surface-card p-4">' +
      '  <div class="d-flex justify-content-between align-items-start gap-2 mb-2 flex-wrap">' +
      '    <div>' +
      '      <h3 class="h6 fw-bold mb-1"><i class="bi bi-window-desktop me-2 text-success"></i>Pengaturan Favicon (Ikon Tab Browser)</h3>' +
      '      <div class="small text-secondary">' + (s.has_favicon ? 'Status: <strong>Favicon Kustom Aktif</strong>' : 'Status: Menggunakan bawaan (Logo Madrasah)') + '</div>' +
      '    </div>' +
      (s.has_favicon ? '<button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 btn-del-logo" data-type="favicon"><i class="bi bi-arrow-counterclockwise me-1"></i>Reset Default</button>' : '') +
      '  </div>' +
      '  <div class="surface-muted p-2 px-3 mb-3 d-flex align-items-center justify-content-between gap-2">' +
      '    <div class="d-flex align-items-center gap-2 text-truncate">' +
      '      <img id="preview-favicon-tab" src="' + esc(faviconPreviewSrc) + '" alt="Pratinjau Tab" style="width:18px;height:18px;object-fit:contain;border-radius:3px;" referrerpolicy="no-referrer"/>' +
      '      <span class="small fw-semibold text-truncate">SIGAP MANSAGEKA</span>' +
      '    </div>' +
      '    <span class="small text-secondary flex-shrink-0">Pratinjau Tab</span>' +
      '  </div>' +
      '  <form id="form-favicon">' +
      '    <div class="d-flex align-items-center gap-3 mb-3">' +
      '      <div class="border rounded bg-light d-flex align-items-center justify-content-center flex-shrink-0" style="width:76px;height:76px;padding:6px;">' +
      '        <img id="preview-favicon-box" src="' + esc(faviconPreviewSrc) + '" alt="Favicon Aplikasi" style="width:48px;height:48px;object-fit:contain;" referrerpolicy="no-referrer"/>' +
      '      </div>' +
      '      <div class="flex-grow-1 min-w-0">' +
      '        <label for="set-favicon" class="form-label small fw-semibold mb-1">Pilih File Favicon Baru</label>' +
      '        <input type="file" id="set-favicon" accept=".ico,image/x-icon,image/vnd.microsoft.icon,image/png,image/jpeg" class="form-control form-control-sm" />' +
      '        <div class="form-text">Format PNG, ICO, atau JPG persegi (disarankan 64×64 / 128×128 px, maks. 1 MB).</div>' +
      '      </div>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-sm btn-emerald w-100"><i class="bi bi-upload me-1"></i>Unggah &amp; Simpan Favicon</button>' +
      '  </form>' +
      '</div>';

    const logosCardHtml =
      '<div id="card-logos-settings" class="surface-card p-4">' +
      '  <h3 class="h6 fw-bold mb-1"><i class="bi bi-image me-2 text-success"></i>Pengaturan Logo Kop &amp; Portal</h3>' +
      '  <p class="small text-secondary mb-3">Format PNG/JPG (maks. 2 MB) untuk Kop Surat, Word (.docx), PDF, dan portal.</p>' +
      '  <form id="form-logos">' +
      '    <div class="mb-3 pb-3 border-bottom">' +
      '      <div class="d-flex justify-content-between align-items-center mb-2">' +
      '        <label for="set-logo-kemenag" class="form-label small fw-semibold mb-0">1. Logo Kemenag (Kiri Kop Surat)</label>' +
      (s.has_logo_kemenag ? '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-del-logo" data-type="kemenag">Hapus</button>' : '') +
      '      </div>' +
      '      <div class="d-flex align-items-center gap-3">' +
      '        <div class="border rounded bg-light d-flex align-items-center justify-content-center flex-shrink-0" style="width:76px;height:76px;padding:4px;">' + kemenagPreviewHtml + '</div>' +
      '        <div class="flex-grow-1 min-w-0"><input type="file" id="set-logo-kemenag" accept="image/png,image/jpeg" class="form-control form-control-sm" /><div class="form-text">Kosongkan jika tidak mengubah Logo Kemenag.</div></div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="mb-3">' +
      '      <div class="d-flex justify-content-between align-items-center mb-2">' +
      '        <label for="set-logo-madrasah" class="form-label small fw-semibold mb-0">2. Logo Madrasah (Kanan Kop &amp; Portal)</label>' +
      (s.has_logo_madrasah ? '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 btn-del-logo" data-type="madrasah">Reset Default</button>' : '') +
      '      </div>' +
      '      <div class="d-flex align-items-center gap-3">' +
      '        <div class="border rounded bg-light d-flex align-items-center justify-content-center flex-shrink-0" style="width:76px;height:76px;padding:4px;">' + madrasahPreviewHtml + '</div>' +
      '        <div class="flex-grow-1 min-w-0"><input type="file" id="set-logo-madrasah" accept="image/png,image/jpeg" class="form-control form-control-sm" /><div class="form-text">Kosongkan jika tidak mengubah Logo Madrasah.</div></div>' +
      '      </div>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-sm btn-emerald w-100"><i class="bi bi-image me-1"></i>Unggah &amp; Simpan Logo</button>' +
      '  </form>' +
      '</div>';

    let bodyHtml = '';
    if (activeTab === 'general') {
      bodyHtml = '<div class="row g-3"><div class="col-12 col-xl-9">' + generalCardHtml + '</div></div>';
    } else if (activeTab === 'favicon') {
      bodyHtml = '<div class="row g-3"><div class="col-12 col-lg-7">' + faviconCardHtml + '</div></div>';
    } else if (activeTab === 'logos') {
      bodyHtml = '<div class="row g-3"><div class="col-12 col-lg-7">' + logosCardHtml + '</div></div>';
    } else {
      bodyHtml =
        '<div class="row g-3 align-items-start">' +
        '  <div class="col-lg-7">' + generalCardHtml + '</div>' +
        '  <div class="col-lg-5"><div class="d-flex flex-column gap-3">' + faviconCardHtml + logosCardHtml + '</div></div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">' +
      '  <div class="segmented-bar" role="tablist" aria-label="Menu Pengaturan Administrator">' +
      '    <button type="button" class="segmented-btn btn-settings-tab' + (activeTab === 'all' ? ' active' : '') + '" data-stab="all"><i class="bi bi-grid me-1"></i>Semua Pengaturan</button>' +
      '    <button type="button" class="segmented-btn btn-settings-tab' + (activeTab === 'general' ? ' active' : '') + '" data-stab="general"><i class="bi bi-sliders me-1"></i>Identitas &amp; Kop</button>' +
      '    <button type="button" class="segmented-btn btn-settings-tab' + (activeTab === 'favicon' ? ' active' : '') + '" data-stab="favicon"><i class="bi bi-window-desktop me-1"></i>Favicon (Ikon Tab)</button>' +
      '    <button type="button" class="segmented-btn btn-settings-tab' + (activeTab === 'logos' ? ' active' : '') + '" data-stab="logos"><i class="bi bi-image me-1"></i>Logo Kop &amp; Portal</button>' +
      '  </div>' +
      '</div>' +
      bodyHtml;

    container.querySelectorAll('.btn-settings-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settingsTab = btn.getAttribute('data-stab') || 'all';
        renderSettings(container);
      });
    });

    const fset = document.getElementById('form-settings');
    if (fset) {
      fset.addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
          const res = await api.request('/settings', {
            method: 'PATCH',
            body: {
              school_name: document.getElementById('set-school').value.trim(),
              active_academic_year: document.getElementById('set-year').value.trim(),
              active_semester: document.getElementById('set-sem').value,
              school_address: document.getElementById('set-addr').value.trim(),
              headmaster_name: document.getElementById('set-hm-name').value.trim(),
              headmaster_nip: document.getElementById('set-hm-nip').value.trim(),
              kakemenag_name: document.getElementById('set-kemenag-name').value.trim(),
              kakemenag_nip: document.getElementById('set-kemenag-nip').value.trim(),
              weight_tugas: Number(document.getElementById('set-wt').value),
              weight_uh: Number(document.getElementById('set-wu').value),
              weight_uts: Number(document.getElementById('set-wts').value),
              weight_uas: Number(document.getElementById('set-was').value),
            },
          });
          state.settings = res.settings;
          const newSem = state.settings.active_semester || 'GANJIL';
          const newYr = state.settings.active_academic_year || '2026/2027';
          state.att.semester = newSem;
          state.att.recapSemester = newSem;
          state.att.recapYear = newYr;
          state.grades.semester = newSem;
          state.grades.academicYear = newYr;
          if (!hasRole('ADMIN')) {
            state.coaching.semester = newSem;
            state.journal.semester = newSem;
          }
          const topMetaEl = document.getElementById('topbar-meta');
          if (topMetaEl && state.user) {
            topMetaEl.textContent = formatRoles(state.user.roles) + ' · TA ' + newYr;
          }
          applyBrandLogos();
          showToast('Pengaturan aplikasi berhasil diperbarui.', 'success');
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    const favInput = document.getElementById('set-favicon');
    if (favInput) {
      favInput.addEventListener('change', async function () {
        const file = favInput.files && favInput.files[0];
        if (!file) return;
        if (file.size > 1 * 1024 * 1024) {
          showToast('Ukuran Favicon melebihi batas maksimum 1 MB.', 'warning');
          favInput.value = '';
          return;
        }
        try {
          const dataUrl = await fileToBase64(file);
          const pTab = document.getElementById('preview-favicon-tab');
          const pBox = document.getElementById('preview-favicon-box');
          if (pTab) pTab.src = dataUrl;
          if (pBox) pBox.src = dataUrl;
        } catch (_) {}
      });
    }

    const ffav = document.getElementById('form-favicon');
    if (ffav) {
      ffav.addEventListener('submit', async function (e) {
        e.preventDefault();
        const fFile = document.getElementById('set-favicon').files[0];
        if (!fFile) {
          showToast('Pilih file Favicon (PNG, ICO, atau JPG) terlebih dahulu.', 'warning');
          return;
        }
        if (fFile.size > 1 * 1024 * 1024) {
          showToast('Ukuran Favicon melebihi batas maksimum 1 MB.', 'warning');
          return;
        }
        try {
          const faviconData = await fileToBase64(fFile);
          const res = await api.request('/settings/favicon', {
            method: 'POST',
            body: { favicon_data: faviconData },
          });
          state.settings = res.settings;
          applyBrandLogos();
          showToast('Favicon aplikasi berhasil diperbarui.', 'success');
          renderSettings(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    const flogo = document.getElementById('form-logos');
    if (flogo) {
      flogo.addEventListener('submit', async function (e) {
        e.preventDefault();
        const kFile = document.getElementById('set-logo-kemenag').files[0];
        const mFile = document.getElementById('set-logo-madrasah').files[0];
        if (!kFile && !mFile) {
          showToast('Pilih minimal satu file Logo Kemenag atau Logo Madrasah (PNG/JPG).', 'warning');
          return;
        }
        if (kFile && kFile.size > 2 * 1024 * 1024) {
          showToast('Ukuran Logo Kemenag melebihi batas maksimum 2 MB.', 'warning');
          return;
        }
        if (mFile && mFile.size > 2 * 1024 * 1024) {
          showToast('Ukuran Logo Madrasah melebihi batas maksimum 2 MB.', 'warning');
          return;
        }
        try {
          const payload = {};
          if (kFile) payload.logo_kemenag = await fileToBase64(kFile);
          if (mFile) payload.logo_madrasah = await fileToBase64(mFile);
          const res = await api.request('/settings/logos', { method: 'POST', body: payload });
          state.settings = res.settings;
          applyBrandLogos();
          showToast('Logo aplikasi berhasil disimpan.', 'success');
          renderSettings(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    container.querySelectorAll('.btn-del-logo').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const type = btn.getAttribute('data-type');
        const label =
          type === 'kemenag'
            ? 'Logo Kemenag'
            : type === 'favicon'
              ? 'Favicon'
              : 'Logo Madrasah';
        const isReset = type === 'madrasah' || type === 'favicon';
        const modalTitle = (isReset ? 'Reset ' : 'Hapus ') + label;
        const modalMsg = isReset
          ? 'Kembalikan ' + label + ' ke tampilan bawaan?'
          : 'Hapus ' + label + ' saat ini?';
        showConfirm(modalTitle, modalMsg, async function () {
          try {
            const res = await api.request('/settings/logos/' + type, { method: 'DELETE' });
            state.settings = res.settings;
            applyBrandLogos();
            showToast(
              label + (isReset ? ' berhasil dikembalikan ke bawaan.' : ' berhasil dihapus.'),
              'success'
            );
            renderSettings(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });
    });
  }

  // ===========================================================================
  // VIEW 6: PROFIL ADMINISTRATOR (INDEPENDEN)
  // ===========================================================================
  async function renderAdminProfile(container) {
    if (!hasRole('ADMIN')) {
      container.innerHTML =
        '<div class="alert alert-danger small">Akses ditolak: menu Profil Administrator hanya untuk Administrator.</div>';
      return;
    }

    const [meRes, uRes] = await Promise.all([api.request('/auth/me'), api.request('/users')]);
    if (meRes && meRes.user) {
      state.user = meRes.user;
      syncHeaderUserMeta();
    }
    state.users = uRes.users || [];
    const me = state.user || {};
    const adminUsers = state.users.filter(function (u) {
      return Array.isArray(u.roles) && u.roles.includes('ADMIN');
    });

    const adminRows = adminUsers.length
      ? adminUsers
          .map(function (u) {
            const isSelf = Number(u.id) === Number(me.id);
            const delBtn = isSelf
              ? ''
              : ' <button type="button" class="btn btn-sm btn-outline-danger btn-del-admin" data-id="' +
                u.id +
                '" data-name="' +
                esc(u.full_name) +
                '" title="Hapus Administrator"><i class="bi bi-trash"></i></button>';
            return (
              '<tr>' +
              '<td class="font-mono">' + esc(u.username) + (isSelf ? ' <span class="text-success fw-semibold">(Anda)</span>' : '') + '</td>' +
              '<td class="fw-semibold">' + esc(u.full_name) + '<div class="small text-secondary font-mono">' + esc(u.nip || '-') + '</div></td>' +
              '<td class="small">' + esc(u.email || '-') + '<div class="font-mono text-secondary">' + esc(u.phone || '-') + '</div></td>' +
              '<td><span class="status-mark ' + (u.is_active ? 'mark-success' : 'mark-neutral') + '">' + (u.is_active ? 'Aktif' : 'Nonaktif') + '</span></td>' +
              '<td class="text-end text-nowrap">' +
              '  <button type="button" class="btn btn-sm btn-light border btn-edit-admin" data-id="' + u.id + '">Edit</button>' +
              '  <button type="button" class="btn btn-sm btn-light border btn-reset-pw ms-1" data-id="' + u.id + '" title="Reset Password"><i class="bi bi-key"></i></button>' +
              delBtn +
              '</td>' +
              '</tr>'
            );
          })
          .join('')
      : '<tr><td colspan="5" class="text-center py-4 text-secondary small">Belum ada akun Administrator.</td></tr>';

    container.innerHTML =
      '<div class="row g-3">' +
      '  <div class="col-lg-5">' +
      '    <div class="surface-card p-4 h-100">' +
      '      <div class="d-flex justify-content-between align-items-start gap-2 mb-3">' +
      '        <div>' +
      '          <h2 class="h6 fw-bold mb-1">Profil Akun Administrator Saya</h2>' +
      '          <div class="small text-secondary">Peran: <strong class="text-slate-900">Administrator (Independen)</strong> · Non-Guru Mapel &amp; Non-Wali Kelas</div>' +
      '        </div>' +
      '      </div>' +
      '      <form id="form-admin-profile">' +
      '        <div class="mb-2">' +
      '          <label for="ap-username" class="form-label small fw-semibold">Username Login</label>' +
      '          <input type="text" id="ap-username" class="form-control form-control-sm font-mono bg-light" value="' + esc(me.username || '') + '" readonly />' +
      '        </div>' +
      '        <div class="mb-2">' +
      '          <label for="ap-fullname" class="form-label small fw-semibold">Nama Lengkap &amp; Gelar</label>' +
      '          <input type="text" id="ap-fullname" class="form-control form-control-sm" value="' + esc(me.full_name || '') + '" required minlength="3" />' +
      '        </div>' +
      '        <div class="row g-2 mb-2">' +
      '          <div class="col-6">' +
      '            <label for="ap-nip" class="form-label small fw-semibold">NIP</label>' +
      '            <input type="text" id="ap-nip" class="form-control form-control-sm font-mono" value="' + esc(me.nip || '') + '" placeholder="Opsional" />' +
      '          </div>' +
      '          <div class="col-6">' +
      '            <label for="ap-phone" class="form-label small fw-semibold">No. HP</label>' +
      '            <input type="text" id="ap-phone" class="form-control form-control-sm font-mono" value="' + esc(me.phone || '') + '" placeholder="08..." />' +
      '          </div>' +
      '        </div>' +
      '        <div class="mb-3">' +
      '          <label for="ap-email" class="form-label small fw-semibold">Email Madrasah</label>' +
      '          <input type="email" id="ap-email" class="form-control form-control-sm" value="' + esc(me.email || '') + '" placeholder="admin@mansageka.sch.id" />' +
      '        </div>' +
      '        <div class="border-top pt-3 mt-3 mb-3">' +
      '          <div class="small fw-semibold mb-2">Ubah Kata Sandi (Opsional)</div>' +
      '          <div class="row g-2">' +
      '            <div class="col-6"><input type="password" id="ap-cur-pass" class="form-control form-control-sm" placeholder="Sandi saat ini" autocomplete="current-password" /></div>' +
      '            <div class="col-6"><input type="password" id="ap-new-pass" class="form-control form-control-sm" placeholder="Sandi baru (min. 8)" autocomplete="new-password" /></div>' +
      '          </div>' +
      '        </div>' +
      '        <button type="submit" class="btn btn-sm btn-emerald w-100">Simpan Profil Administrator</button>' +
      '      </form>' +
      '    </div>' +
      '  </div>' +
      '  <div class="col-lg-7">' +
      '    <div class="surface-card overflow-hidden mb-3">' +
      '      <div class="p-3 border-bottom d-flex justify-content-between align-items-center">' +
      '        <span class="fw-semibold">Daftar Akun Administrator Independen</span>' +
      '        <span class="small text-secondary font-mono">' + adminUsers.length + ' akun</span>' +
      '      </div>' +
      '      <div class="table-responsive"><table class="table table-sigap"><thead><tr><th>Username</th><th>Nama &amp; NIP</th><th>Kontak</th><th>Status</th><th class="text-end">Aksi</th></tr></thead><tbody>' + adminRows + '</tbody></table></div>' +
      '    </div>' +
      '    <div class="surface-card p-3">' +
      '      <h3 class="h6 fw-bold mb-2">Tambah Akun Administrator Baru</h3>' +
      '      <p class="small text-secondary mb-3">Akun yang dibuat di sini otomatis memiliki peran khusus <strong>Administrator</strong> yang terpisah dari akun Guru/Wali Kelas/BK.</p>' +
      '      <form id="form-new-admin">' +
      '        <div class="row g-2 mb-2">' +
      '          <div class="col-md-4"><input type="text" id="na-admin-user" class="form-control form-control-sm" placeholder="Username login" required minlength="3" /></div>' +
      '          <div class="col-md-4"><input type="text" id="na-admin-name" class="form-control form-control-sm" placeholder="Nama Lengkap" required minlength="3" /></div>' +
      '          <div class="col-md-4"><input type="password" id="na-admin-pass" class="form-control form-control-sm" placeholder="Kata Sandi (min. 8)" required minlength="8" /></div>' +
      '        </div>' +
      '        <div class="row g-2 mb-3">' +
      '          <div class="col-md-4"><input type="text" id="na-admin-nip" class="form-control form-control-sm font-mono" placeholder="NIP (opsional)" /></div>' +
      '          <div class="col-md-4"><input type="email" id="na-admin-email" class="form-control form-control-sm" placeholder="Email (opsional)" /></div>' +
      '          <div class="col-md-4"><input type="text" id="na-admin-phone" class="form-control form-control-sm font-mono" placeholder="No. HP (opsional)" /></div>' +
      '        </div>' +
      '        <button type="submit" class="btn btn-sm btn-emerald">Tambah Administrator Baru</button>' +
      '      </form>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    const fProfile = document.getElementById('form-admin-profile');
    if (fProfile) {
      fProfile.addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
          const curPass = document.getElementById('ap-cur-pass').value;
          const newPass = document.getElementById('ap-new-pass').value;
          const body = {
            full_name: document.getElementById('ap-fullname').value.trim(),
            nip: document.getElementById('ap-nip').value.trim(),
            phone: document.getElementById('ap-phone').value.trim(),
            email: document.getElementById('ap-email').value.trim(),
          };
          if (newPass) {
            body.current_password = curPass;
            body.new_password = newPass;
          }
          const res = await api.request('/auth/profile', { method: 'PATCH', body });
          if (res && res.user) {
            state.user = res.user;
            syncHeaderUserMeta();
          }
          showToast('Profil Administrator berhasil diperbarui.', 'success');
          await renderAdminProfile(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    const fNewAdmin = document.getElementById('form-new-admin');
    if (fNewAdmin) {
      fNewAdmin.addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
          await api.request('/users', {
            method: 'POST',
            body: {
              username: document.getElementById('na-admin-user').value.trim(),
              full_name: document.getElementById('na-admin-name').value.trim(),
              password: document.getElementById('na-admin-pass').value,
              nip: document.getElementById('na-admin-nip').value.trim(),
              email: document.getElementById('na-admin-email').value.trim(),
              phone: document.getElementById('na-admin-phone').value.trim(),
              roles: ['ADMIN'],
              assigned_class_ids: [],
              assigned_subject_ids: [],
            },
          });
          showToast('Akun Administrator baru berhasil dibuat.', 'success');
          await renderAdminProfile(container);
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    }

    container.querySelectorAll('.btn-edit-admin').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const u = state.users.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
        if (u) openUserEditModal(u);
      });
    });

    container.querySelectorAll('.btn-reset-pw').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const u = state.users.find((x) => Number(x.id) === Number(btn.getAttribute('data-id')));
        if (u) openResetPasswordModal(u);
      });
    });

    container.querySelectorAll('.btn-del-admin').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const uid = btn.getAttribute('data-id');
        const uname = btn.getAttribute('data-name') || 'Administrator';
        showConfirm('Hapus Akun Administrator', 'Hapus permanen akun Administrator "' + uname + '"?', async function () {
          try {
            await api.request('/users/' + uid, { method: 'DELETE' });
            showToast('Akun Administrator berhasil dihapus.', 'success');
            await renderAdminProfile(container);
          } catch (err) {
            showToast(err.message, 'danger');
          }
        });
      });
    });
  }

  // ===========================================================================
  // MODAL OPENERS
  // ===========================================================================
  function classFilterOptionsForModal(allowedClassIds) {
    const classes = allowedClassIds
      ? state.classes.filter((c) => allowedClassIds.has(Number(c.id)))
      : state.classes;
    return (
      '<option value="">-- ' + (allowedClassIds ? 'Semua Kelas Tugas Anda' : 'Semua Kelas') + ' --</option>' +
      classes
        .map((c) => '<option value="' + c.id + '">Kelas ' + esc(c.name) + '</option>')
        .join('')
    );
  }

  function activeStudentOptions(classId, allowedClassIds) {
    const cid = classId ? Number(classId) : null;
    const list = state.students.filter(
      (s) =>
        s.status === 'AKTIF' &&
        (!allowedClassIds || allowedClassIds.has(Number(s.class_id))) &&
        (!cid || Number(s.class_id) === cid)
    );
    if (list.length === 0) {
      return cid
        ? '<option value="">-- Tidak ada siswa aktif di kelas ini --</option>'
        : allowedClassIds && allowedClassIds.size === 0
        ? '<option value="">-- Belum ada kelas penugasan untuk peran Anda --</option>'
        : '<option value="">-- Belum ada siswa aktif --</option>';
    }
    return list
      .map((s) => '<option value="' + s.id + '">' + esc(s.class_name) + ' · ' + esc(s.full_name) + ' (' + esc(s.nis) + ')</option>')
      .join('');
  }

  function syncViolationCatalogOptions() {
    const sevEl = document.getElementById('nv-severity');
    const catEl = document.getElementById('nv-catalog');
    const critEl = document.getElementById('nv-criteria');
    if (!sevEl || !catEl) return;
    const sev = String(sevEl.value || 'RINGAN').trim().toUpperCase();
    const prevVal = catEl.value;
    const prevItem = prevVal ? state.bkCatalog.find((b) => String(b.id) === String(prevVal)) : null;
    const filtered = state.bkCatalog.filter(
      (b) => b.category === 'PELANGGARAN' && String(b.severity || '').trim().toUpperCase() === sev
    );
    catEl.innerHTML =
      '<option value="">-- Input Kriteria Manual --</option>' +
      filtered
        .map((b) => '<option value="' + b.id + '">[' + esc(b.code) + '] ' + esc(b.title) + '</option>')
        .join('');
    if (prevVal && filtered.some((b) => String(b.id) === String(prevVal))) {
      catEl.value = prevVal;
    } else {
      catEl.value = '';
      if (critEl && prevItem && critEl.value === prevItem.title) {
        critEl.value = '';
      }
    }
  }

  function syncNewViolationStageHint() {
    const hintEl = document.getElementById('nv-stage-hint');
    if (!hintEl || !state.user) return;
    const uid = Number(state.user.id);
    const stuId = Number(document.getElementById('nv-student')?.value || 0);
    const selectedStudent = stuId
      ? (state.students || []).find(function (s) {
          return Number(s.id) === stuId;
        })
      : null;
    const selectedClassId = selectedStudent
      ? Number(selectedStudent.class_id)
      : Number(document.getElementById('nv-class')?.value || 0);
    const selectedClass = selectedClassId
      ? (state.classes || []).find(function (c) {
          return Number(c.id) === selectedClassId;
        })
      : null;
    const isOwnHomeroom =
      hasRole('WALI_KELAS') &&
      selectedClass &&
      Number(selectedClass.homeroom_teacher_id) === uid;

    let msg = '';
    if (isOwnHomeroom) {
      msg =
        'Siswa berada di kelas perwalian Anda (' +
        selectedClass.name +
        ') — pelanggaran langsung masuk pada penanganan Tahap 2 (Wali Kelas).';
    } else if (hasRole('KEPALA_MADRASAH')) {
      msg =
        'Pencatatan pelanggaran oleh Kepala Madrasah secara otomatis langsung melimpah ke Tahap 2 (Wali Kelas).';
    } else if (hasRole('GURU_BK')) {
      msg =
        'Pencatatan pelanggaran oleh Guru BK secara otomatis langsung melimpah ke Tahap 2 (Wali Kelas).';
    }

    if (msg) {
      hintEl.textContent = msg;
      hintEl.classList.remove('d-none');
    } else {
      hintEl.textContent = '';
      hintEl.classList.add('d-none');
    }
  }

  function openNewViolationModal() {
    const clsEl = document.getElementById('nv-class');
    if (clsEl) {
      clsEl.innerHTML = classFilterOptionsForModal(null);
      clsEl.value = '';
    }
    document.getElementById('nv-student').innerHTML = activeStudentOptions('', null);
    document.getElementById('nv-catalog').value = '';
    syncViolationCatalogOptions();
    document.getElementById('nv-date').value = getTodayDate();
    document.getElementById('nv-criteria').value = '';
    document.getElementById('nv-desc').value = '';
    syncNewViolationStageHint();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalNewViolation')).show();
  }

  function openHandleCaseModal(item) {
    if (!canHandleCoachingCase(item)) {
      showToast(getCoachingLockMessage(item) || 'Anda belum dapat menangani kasus ini sebelum pelimpahan resmi.', 'warning');
      return;
    }
    document.getElementById('hc-id').value = item.id;
    document.getElementById('hc-stage').value = item.current_stage;
    document.getElementById('hc-header').textContent =
      item.student_name + ' · Kelas ' + item.class_name + ' (' + (STAGE_LABELS[item.current_stage] || item.current_stage) + ')';
    document.getElementById('hc-sub').textContent = item.severity + ' · ' + item.manual_criteria;

    const actionSelect = document.getElementById('hc-action');
    const hintEl = document.getElementById('hc-escalation-hint');
    let forceMustEscalate = false;
    let nextStageLabel = 'Tahap Berikutnya';
    let hintText = '';

    if (item.current_stage === 'GURU_MAPEL') {
      const nextSeq = Number(item.mapel_count || 0) + 1;
      const activeMapelNext = Number(
        item.student_mapel_active_count !== undefined && item.student_mapel_active_count !== null
          ? item.student_mapel_active_count
          : item.mapel_count || 0
      ) + 1;
      nextStageLabel = 'Wali Kelas';
      if (nextSeq >= 3 || activeMapelNext >= 3) {
        forceMustEscalate = true;
        hintText =
          'Batas maksimal Guru Mapel (ke-3) untuk siswa ini tercapai: kasus wajib dilimpahkan kepada Wali Kelas agar Wali Kelas dapat ikut menangani.';
      } else {
        hintText =
          'Penanganan ke-' +
          nextSeq +
          ' dari maksimal 3x di tahap Guru Mapel (total penanganan aktif siswa: ' +
          activeMapelNext +
          '/3).';
      }
    } else if (item.current_stage === 'WALI_KELAS') {
      const nextSeq = Number(item.walikelas_count || 0) + 1;
      nextStageLabel = 'Guru BK';
      const stage2Origin = item.direct_to_walikelas
        ? item.direct_walikelas_source === 'KEPALA_MADRASAH'
          ? 'pelimpahan otomatis dari Kepala Madrasah'
          : item.direct_walikelas_source === 'GURU_BK'
          ? 'pelimpahan otomatis dari Guru BK'
          : 'pencatatan langsung Wali Kelas di kelas perwalian'
        : 'pelimpahan resmi Guru Mapel ' +
          (item.mapel_delegation_minute && item.mapel_delegation_minute.document_number
            ? 'No. ' + item.mapel_delegation_minute.document_number
            : 'tercatat');
      if (nextSeq >= 3) {
        forceMustEscalate = true;
        hintText =
          'Penanganan ke-3 (maksimal) di tahap Wali Kelas (' + stage2Origin + '): kasus otomatis dilimpahkan kepada Guru BK.';
      } else {
        hintText =
          'Penanganan ke-' + nextSeq + ' dari maksimal 3x di tahap Wali Kelas (' + stage2Origin + ').';
      }
    } else if (item.current_stage === 'GURU_BK') {
      const nextSeq = Number(item.bk_count || 0) + 1;
      nextStageLabel = 'Kepala Madrasah';
      if (nextSeq >= 3) {
        forceMustEscalate = true;
        hintText =
          'Penanganan ke-3 (maksimal) di tahap Guru BK: kasus otomatis dilimpahkan kepada Kepala Madrasah.';
      } else {
        hintText =
          'Penanganan ke-' + nextSeq + ' dari maksimal 3x di tahap Guru BK (sudah ada pelimpahan resmi dari Wali Kelas).';
      }
    } else if (item.current_stage === 'KEPALA_MADRASAH') {
      hintText =
        'Tahap Akhir (Kepala Madrasah · pelimpahan dari Guru BK): penetapan keputusan final dan penerbitan Berita Acara penutup.';
    }

    if (hintEl) {
      if (hintText) {
        hintEl.textContent = hintText;
        hintEl.classList.remove('d-none');
      } else {
        hintEl.classList.add('d-none');
      }
    }

    const isKepmad = item.current_stage === 'KEPALA_MADRASAH';
    if (actionSelect && !isKepmad) {
      if (forceMustEscalate) {
        actionSelect.innerHTML =
          '<option value="ESKALASI">Penanganan Ke-3 (Maksimal) &amp; Limpahkan ke ' +
          esc(nextStageLabel) +
          '</option>';
        actionSelect.value = 'ESKALASI';
      } else {
        const curNext =
          item.current_stage === 'GURU_MAPEL'
            ? Number(item.mapel_count || 0) + 1
            : item.current_stage === 'WALI_KELAS'
            ? Number(item.walikelas_count || 0) + 1
            : Number(item.bk_count || 0) + 1;
        actionSelect.innerHTML =
          '<option value="TANGANI">Catat Penanganan Ke-' + curNext + ' (Maks. 3x)</option>' +
          '<option value="ESKALASI">Limpahkan Sekarang ke ' + esc(nextStageLabel) + '</option>' +
          '<option value="SELESAI">Nyatakan Selesai &amp; Membaik</option>';
        actionSelect.value = 'TANGANI';
      }
    }

    document.getElementById('hc-action-wrap').classList.toggle('d-none', isKepmad);
    document.getElementById('hc-decision-wrap').classList.toggle('d-none', !isKepmad);
    if (actionSelect && isKepmad) actionSelect.value = 'TANGANI';
    document.getElementById('hc-summary').value = '';
    document.getElementById('hc-plan').value = '';
    document.getElementById('hc-commitment').value = '';
    document.getElementById('hc-parent-present').checked = false;

    const listEl = document.getElementById('hc-minutes-list');
    listEl.innerHTML =
      item.minutes && item.minutes.length
        ? item.minutes
            .map(
              (m) =>
                '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 border rounded p-2 mb-1 bg-light">' +
                '  <div><strong>' +
                esc(m.document_number) +
                '</strong> · ' +
                esc(STAGE_LABELS[m.stage] || m.stage) +
                ' (Ke-' +
                esc(m.handling_sequence) +
                ')<br/>' +
                esc(m.summary) +
                '</div>' +
                '  <div class="d-flex gap-1">' +
                '    <button type="button" class="btn btn-sm btn-light border btn-hc-ba-dl" data-mid="' + m.id + '" data-fmt="docx" data-doc="' + esc(m.document_number) + '">Word</button>' +
                '    <button type="button" class="btn btn-sm btn-light border btn-hc-ba-dl" data-mid="' + m.id + '" data-fmt="pdf" data-doc="' + esc(m.document_number) + '">PDF</button>' +
                '  </div>' +
                '</div>'
            )
            .join('')
        : 'Belum ada berita acara sebelumnya.';

    listEl.querySelectorAll('.btn-hc-ba-dl').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const mid = btn.getAttribute('data-mid');
        const fmt = btn.getAttribute('data-fmt');
        const doc = btn.getAttribute('data-doc').replace(/[^a-zA-Z0-9_-]/g, '_');
        downloadWithAuth('/coaching/minutes/' + mid + '/export/' + fmt, 'berita-acara-' + doc + '.' + fmt);
      });
    });

    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalHandleCase')).show();
  }

  function syncPositiveCatalogOptions() {
    const aspEl = document.getElementById('pos-aspect');
    const posCatEl = document.getElementById('pos-catalog');
    const critEl = document.getElementById('pos-criteria');
    if (!aspEl || !posCatEl) return;
    const asp = String(aspEl.value || 'SOSIAL').trim().toUpperCase();
    const prevVal = posCatEl.value;
    const prevItem = prevVal ? state.bkCatalog.find((b) => String(b.id) === String(prevVal)) : null;
    const filtered = state.bkCatalog.filter(
      (b) => b.category === 'POSITIF' && String(b.aspect || '').trim().toUpperCase() === asp
    );
    posCatEl.innerHTML =
      '<option value="">-- Input Kriteria Manual --</option>' +
      filtered
        .map((b) => '<option value="' + b.id + '">[' + esc(b.code) + '] ' + esc(b.title) + '</option>')
        .join('');
    if (prevVal && filtered.some((b) => String(b.id) === String(prevVal))) {
      posCatEl.value = prevVal;
    } else {
      posCatEl.value = '';
      if (critEl && prevItem && critEl.value === prevItem.title) {
        critEl.value = '';
      }
    }
  }

  function openPositiveModal() {
    const clsEl = document.getElementById('pos-class');
    if (clsEl) {
      clsEl.innerHTML = classFilterOptionsForModal(null);
      clsEl.value = '';
    }
    document.getElementById('pos-student').innerHTML = activeStudentOptions('', null);
    const posCatEl = document.getElementById('pos-catalog');
    if (posCatEl) posCatEl.value = '';
    syncPositiveCatalogOptions();
    document.getElementById('pos-date').value = getTodayDate();
    document.getElementById('pos-criteria').value = '';
    document.getElementById('pos-desc').value = '';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalPositive')).show();
  }

  function openAchievementModal() {
    const uid = state.user ? Number(state.user.id) : null;
    const myHomeroomClasses = uid
      ? state.classes.filter((c) => Number(c.homeroom_teacher_id) === uid)
      : [];
    if (myHomeroomClasses.length === 0) {
      showToast('Anda belum ditugaskan sebagai Wali Kelas di kelas mana pun.', 'warning');
      return;
    }
    const myClassIds = new Set(myHomeroomClasses.map((c) => Number(c.id)));
    const homeroomStudents = state.students.filter(
      (s) => s.status === 'AKTIF' && myClassIds.has(Number(s.class_id))
    );
    const achSelectEl = document.getElementById('ach-student');
    const achFormEl = document.getElementById('form-achievement');
    const submitBtn = achFormEl ? achFormEl.querySelector('button[type="submit"]') : null;
    if (homeroomStudents.length > 0) {
      achSelectEl.innerHTML = homeroomStudents
        .map(
          (s) =>
            '<option value="' +
            s.id +
            '">' +
            esc(s.class_name) +
            ' · ' +
            esc(s.full_name) +
            ' (' +
            esc(s.nis) +
            ')</option>'
        )
        .join('');
      if (submitBtn) submitBtn.disabled = false;
    } else {
      achSelectEl.innerHTML =
        '<option value="">-- Belum ada siswa aktif di kelas perwalian Anda (' +
        esc(myHomeroomClasses.map((c) => c.name).join(', ')) +
        ') --</option>';
      if (submitBtn) submitBtn.disabled = true;
    }
    document.getElementById('ach-date').value = getTodayDate();
    document.getElementById('ach-title').value = '';
    document.getElementById('ach-rank').value = '';
    document.getElementById('ach-organizer').value = '';
    document.getElementById('ach-note').value = '';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalAchievement')).show();
  }

  function openStudentModal(student) {
    document.getElementById('st-class').innerHTML = state.classes
      .map((c) => '<option value="' + c.id + '">' + esc(c.name) + '</option>')
      .join('');
    if (student) {
      document.getElementById('modal-student-title').textContent = 'Edit Data Siswa';
      document.getElementById('st-id').value = student.id;
      document.getElementById('st-nis').value = student.nis;
      document.getElementById('st-nisn').value = student.nisn || '';
      document.getElementById('st-fullname').value = student.full_name;
      document.getElementById('st-gender').value = student.gender;
      document.getElementById('st-class').value = String(student.class_id);
      document.getElementById('st-parent-name').value = student.parent_name || '';
      document.getElementById('st-parent-phone').value = student.parent_phone || '';
      document.getElementById('st-address').value = student.address || '';
    } else {
      document.getElementById('modal-student-title').textContent = 'Tambah Data Siswa';
      document.getElementById('st-id').value = '';
      document.getElementById('st-nis').value = '';
      document.getElementById('st-nisn').value = '';
      document.getElementById('st-fullname').value = '';
      document.getElementById('st-gender').value = 'L';
      document.getElementById('st-parent-name').value = '';
      document.getElementById('st-parent-phone').value = '';
      document.getElementById('st-address').value = '';
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalStudentForm')).show();
  }

  function openUserEditModal(u) {
    document.getElementById('eu-id').value = u.id;
    document.getElementById('eu-fullname').value = u.full_name;
    document.getElementById('eu-nip').value = u.nip || '';
    document.getElementById('eu-phone').value = u.phone || '';
    document.getElementById('eu-password').value = '';

    const isTargetAdmin = Array.isArray(u.roles) && u.roles.includes('ADMIN');
    const rolesMap = isTargetAdmin ? { ADMIN: ROLE_LABELS.ADMIN } : GTK_ROLE_LABELS;
    const modalTitle = document.querySelector('#modalUserEdit .modal-title');
    if (modalTitle) {
      modalTitle.textContent = isTargetAdmin ? 'Edit Akun Administrator' : 'Edit Akun & Peran GTK';
    }

    const rolesBox = document.getElementById('eu-roles-box');
    rolesBox.innerHTML = Object.keys(rolesMap)
      .map(function (code) {
        const chk = Array.isArray(u.roles) && u.roles.includes(code) ? ' checked' : '';
        const lockAdmin = isTargetAdmin ? ' disabled' : '';
        return (
          '<div class="col-6 col-md-4"><div class="form-check"><input class="form-check-input" type="checkbox" value="' +
          code +
          '" id="eu-r-' +
          code +
          '"' +
          chk +
          lockAdmin +
          '><label class="form-check-label" for="eu-r-' +
          code +
          '">' +
          esc(rolesMap[code]) +
          '</label></div></div>'
        );
      })
      .join('');

    const assignedSet = new Set(
      Array.isArray(u.assigned_class_ids) ? u.assigned_class_ids.map((cid) => Number(cid)) : []
    );
    const classesBox = document.getElementById('eu-classes-box');
    classesBox.innerHTML = state.classes.length
      ? state.classes
          .map(function (c) {
            const chk = assignedSet.has(Number(c.id)) ? ' checked' : '';
            return (
              '<div class="col-6 col-md-4 col-lg-3"><div class="form-check">' +
              '<input class="form-check-input eu-class-cb" type="checkbox" value="' +
              c.id +
              '" data-grade="' +
              esc(c.grade_level || '') +
              '" id="eu-c-' +
              c.id +
              '"' +
              chk +
              '><label class="form-check-label" for="eu-c-' +
              c.id +
              '">Kelas ' +
              esc(c.name) +
              '</label></div></div>'
            );
          })
          .join('')
      : '<div class="col-12 text-secondary">Belum ada kelas terdaftar di sistem.</div>';

    const assignedSubjectSet = new Set(
      Array.isArray(u.assigned_subject_ids) ? u.assigned_subject_ids.map((sid) => Number(sid)) : []
    );
    const subjectsBox = document.getElementById('eu-subjects-box');
    if (subjectsBox) {
      subjectsBox.innerHTML = state.subjects.length
        ? state.subjects
            .map(function (s) {
              const chk = assignedSubjectSet.has(Number(s.id)) ? ' checked' : '';
              return (
                '<div class="col-6 col-md-4"><div class="form-check">' +
                '<input class="form-check-input eu-subject-cb" type="checkbox" value="' +
                s.id +
                '" id="eu-s-' +
                s.id +
                '"' +
                chk +
                '><label class="form-check-label" for="eu-s-' +
                s.id +
                '">' +
                esc(s.name) +
                ' <span class="text-secondary font-mono">(' +
                esc(s.code) +
                ')</span></label></div></div>'
              );
            })
            .join('')
        : '<div class="col-12 text-secondary">Belum ada mata pelajaran terdaftar pada menu Mapel &amp; Jadwal.</div>';
    }

    const classesWrap = document.getElementById('eu-classes-wrap');
    const subjectsWrap = document.getElementById('eu-subjects-wrap');
    function syncEuRoleAndClassVisibility() {
      const adminCb = document.getElementById('eu-r-ADMIN');
      const kepmadCb = document.getElementById('eu-r-KEPALA_MADRASAH');
      const mapelCb = document.getElementById('eu-r-GURU_MAPEL');
      const bkCb = document.getElementById('eu-r-GURU_BK');

      const isAdminRole = Boolean(adminCb && adminCb.checked);
      const isKepmad = Boolean(kepmadCb && kepmadCb.checked);
      const hasMapel = Boolean(mapelCb && mapelCb.checked);
      const hasMapelOrBk = Boolean(hasMapel || (bkCb && bkCb.checked));
      if (classesWrap) {
        classesWrap.classList.toggle('d-none', !(hasMapelOrBk && !isKepmad && !isAdminRole));
      }
      if (subjectsWrap) {
        subjectsWrap.classList.toggle('d-none', !(hasMapel && !isAdminRole));
      }
    }

    rolesBox.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener('change', syncEuRoleAndClassVisibility);
    });

    document.querySelectorAll('.btn-eu-cls-grade').forEach(function (btn) {
      btn.onclick = function () {
        const gr = btn.getAttribute('data-grade');
        const cbs = Array.from(classesBox.querySelectorAll('.eu-class-cb[data-grade="' + gr + '"]'));
        const allChecked = cbs.length > 0 && cbs.every((cb) => cb.checked);
        cbs.forEach((cb) => {
          cb.checked = !allChecked;
        });
      };
    });

    const btnAll = document.getElementById('btn-eu-cls-all');
    if (btnAll) {
      btnAll.onclick = function () {
        classesBox.querySelectorAll('.eu-class-cb').forEach(function (cb) {
          cb.checked = true;
        });
      };
    }
    const btnNone = document.getElementById('btn-eu-cls-none');
    if (btnNone) {
      btnNone.onclick = function () {
        classesBox.querySelectorAll('.eu-class-cb').forEach(function (cb) {
          cb.checked = false;
        });
      };
    }

    const btnSubjAll = document.getElementById('btn-eu-subj-all');
    if (btnSubjAll && subjectsBox) {
      btnSubjAll.onclick = function () {
        subjectsBox.querySelectorAll('.eu-subject-cb').forEach(function (cb) {
          cb.checked = true;
        });
      };
    }
    const btnSubjNone = document.getElementById('btn-eu-subj-none');
    if (btnSubjNone && subjectsBox) {
      btnSubjNone.onclick = function () {
        subjectsBox.querySelectorAll('.eu-subject-cb').forEach(function (cb) {
          cb.checked = false;
        });
      };
    }

    syncEuRoleAndClassVisibility();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalUserEdit')).show();
  }

  function openResetPasswordModal(u) {
    if (!u) return;
    document.getElementById('rp-id').value = u.id;
    document.getElementById('rp-user-info').textContent =
      (u.full_name || '-') + ' (' + (u.username || '-') + ') · ' + formatRoles(u.roles);
    const pwEl = document.getElementById('rp-new-pass');
    const cfEl = document.getElementById('rp-confirm-pass');
    const toggleBtn = document.getElementById('btn-rp-toggle');
    pwEl.type = 'password';
    cfEl.type = 'password';
    pwEl.value = '';
    cfEl.value = '';
    if (toggleBtn) toggleBtn.innerHTML = '<i class="bi bi-eye"></i>';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalResetPassword')).show();
  }

  function openClassEditModal(cls, nonAdminUsers) {
    document.getElementById('ec-id').value = cls.id;
    document.getElementById('ec-name').value = cls.name || '';
    document.getElementById('ec-lvl').value = cls.grade_level || 'X';
    document.getElementById('ec-fase-label').textContent = getKurikulumPhaseLabel(cls.grade_level || 'X');

    const progVal = cls.major_program || getDefaultProgramForGrade(cls.grade_level || 'X');
    document.getElementById('ec-prog').value = progVal;
    document.getElementById('ec-prog-preset').value = KURIKULUM_MERDEKA_PRESETS.includes(progVal)
      ? progVal
      : '__CUSTOM__';
    const ecYearEl = document.getElementById('ec-year');
    const targetClassYear = cls.academic_year || state.settings.active_academic_year || '2026/2027';
    if (ecYearEl) {
      ecYearEl.innerHTML = buildAcademicYearOptionsHtml(targetClassYear);
      ecYearEl.value = targetClassYear;
    }

    const waliSel = document.getElementById('ec-wali');
    const userList = filterEligibleWaliKelasUsers(
      Array.isArray(nonAdminUsers) ? nonAdminUsers : state.users
    );
    const emptyLabel = userList.length
      ? '-- Belum Ditugaskan --'
      : '-- Belum ada user berperan Wali Kelas --';
    waliSel.innerHTML =
      '<option value="">' + emptyLabel + '</option>' +
      userList
        .map(function (u) {
          return (
            '<option value="' +
            u.id +
            '"' +
            (Number(cls.homeroom_teacher_id) === Number(u.id) ? ' selected' : '') +
            '>' +
            esc(u.full_name) +
            '</option>'
          );
        })
        .join('');

    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalClassEdit')).show();
  }

  function buildKopSuratHtml() {
    const s = state.settings || {};
    const leftLogo = s.has_logo_kemenag && s.logo_kemenag_url
      ? '<img src="' + esc(s.logo_kemenag_url) + '" alt="Logo Kemenag" style="width:62px;height:62px;object-fit:contain;" referrerpolicy="no-referrer"/>'
      : '<div style="width:62px;"></div>';
    const rightLogo =
      '<img src="' + esc(getMadrasahLogoSrc()) + '" alt="Logo Madrasah" style="width:62px;height:62px;object-fit:contain;" referrerpolicy="no-referrer"/>';
    return (
      '  <div class="kop-surat d-flex align-items-center justify-content-between gap-3">' +
      '    ' + leftLogo +
      '    <div class="text-center flex-grow-1">' +
      '      <div style="font-size:12px;font-weight:bold;">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>' +
      '      <div style="font-size:15px;font-weight:bold;">' + esc((s.school_name || 'MAN 1 GUNUNGKIDUL').toUpperCase()) + '</div>' +
      '      <div style="font-size:11px;">' + esc(s.school_address || 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813') + '</div>' +
      '    </div>' +
      '    ' + rightLogo +
      '  </div>'
    );
  }

  function openPrintPreview(title, tableHtml, options) {
    const opts = options || {};
    let sigHtml = '';
    if (opts.dualSignature) {
      const ds = opts.dualSignature;
      sigHtml =
        '  <div class="row text-center mt-4" style="font-size:12px;">' +
        '    <div class="col-6">' +
        esc(ds.leftTop || 'Mengetahui,') +
        '<br/>' +
        esc(ds.leftTitle || '') +
        '<br/><br/><br/><strong class="text-decoration-underline">' +
        esc(ds.leftName || '.........................') +
        '</strong><br/><span>' +
        esc(ds.leftNip || '') +
        '</span></div>' +
        '    <div class="col-6">' +
        esc(ds.rightTop || '') +
        '<br/>' +
        esc(ds.rightTitle || '') +
        '<br/><br/><br/><strong class="text-decoration-underline">' +
        esc(ds.rightName || '.........................') +
        '</strong><br/><span>' +
        esc(ds.rightNip || '') +
        '</span></div>' +
        '  </div>';
    } else {
      sigHtml =
        '  <div class="text-end mt-4" style="font-size:12px;">Wonosari, ' +
        esc(getTodayDate()) +
        '<br/><br/><br/><strong>' +
        esc(state.user ? state.user.full_name : '') +
        '</strong></div>';
    }
    document.getElementById('print-preview-body').innerHTML =
      '<div class="print-sheet">' +
      buildKopSuratHtml() +
      '  <h6 class="fw-bold text-center mb-3">' + esc(title) + '</h6>' +
      tableHtml +
      sigHtml +
      '</div>';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalPrintPreview')).show();
  }

  function openBeritaAcaraPreview(c, m) {
    const s = state.settings;
    const escMap = {
      TIDAK: 'Tetap di Tahap Berjalan',
      WALI_KELAS: 'Dieskalasi ke Tahap 2 (Wali Kelas)',
      GURU_BK: 'Dieskalasi ke Tahap 3 (Guru BK)',
      KEPALA_MADRASAH: 'Dieskalasi ke Tahap 4 (Kepala Madrasah)',
      SELESAI: 'Selesai / Tuntas',
    };
    const rows = [
      ['Nama Siswa', c.student_name],
      ['NIS / Kelas', (c.nis || '-') + ' / ' + (c.class_name || '-')],
      ['Orang Tua / Wali', (c.parent_name || '-') + (c.parent_phone ? ' (' + c.parent_phone + ')' : '')],
      ['Tanggal Kejadian', c.occurred_on || '-'],
      ['Kategori Pelanggaran', c.severity + ' — ' + c.manual_criteria],
      ['Tahap Penanganan', (STAGE_LABELS[m.stage] || m.stage) + ' (Penanganan ke-' + m.handling_sequence + ')'],
      ['Petugas Penangan', m.handler_name || '-'],
      ['Kehadiran Orang Tua', m.parent_present ? 'Hadir' : 'Tidak Hadir / Belum Dijadwalkan'],
      ['Uraian Pembinaan', m.summary || '-'],
      ['Rencana Tindak Lanjut', m.follow_up_plan || '-'],
      ['Komitmen Siswa', m.student_commitment || '-'],
      ['Status Eskalasi', escMap[m.escalated_to] || m.escalated_to || '-'],
    ];
    if (
      (m.stage === 'KEPALA_MADRASAH' || m.escalated_to === 'SELESAI') &&
      c.final_decision &&
      c.final_decision !== 'BELUM_ADA'
    ) {
      rows.push(['Keputusan Akhir', DECISION_LABELS[c.final_decision] || c.final_decision]);
      if (c.final_decision_note) rows.push(['Catatan Keputusan', c.final_decision_note]);
    }

    document.getElementById('print-preview-body').innerHTML =
      '<div class="print-sheet">' +
      buildKopSuratHtml() +
      '  <div class="text-center mb-3">' +
      '    <div class="fw-bold text-decoration-underline" style="font-size:14px;">BERITA ACARA PENANGANAN PEMBINAAN SISWA</div>' +
      '    <div style="font-size:12px;">Nomor: ' + esc(m.document_number) + '</div>' +
      '  </div>' +
      '  <p style="font-size:12.5px;">Pada hari ini tanggal ' + esc(m.action_date) + ', telah dilaksanakan proses pembinaan berjenjang peserta didik ' + esc(s.school_name || 'MAN 1 Gunungkidul') + ' dengan rincian sebagai berikut:</p>' +
      '  <table class="table table-bordered table-sm" style="font-size:12px;"><tbody>' +
      rows
        .map(function (pair) {
          return '<tr><th style="width:210px;background:#f8fafc;">' + esc(pair[0]) + '</th><td>' + esc(pair[1]) + '</td></tr>';
        })
        .join('') +
      '  </tbody></table>' +
      '  <p style="font-size:12.5px;">Demikian Berita Acara penanganan pembinaan siswa ini dibuat dengan sebenarnya untuk digunakan sebagaimana mestinya.</p>' +
      '  <div class="row text-center mt-4" style="font-size:12px;">' +
      '    <div class="col-6">Mengetahui,<br/>Siswa / Orang Tua Wali,<br/><br/><br/><strong class="text-decoration-underline">' + esc(c.student_name || '-') + '</strong></div>' +
      '    <div class="col-6">Wonosari, ' + esc(m.action_date) + '<br/>Petugas Penangan Pembinaan,<br/><br/><br/><strong class="text-decoration-underline">' + esc(m.handler_name || '-') + '</strong></div>' +
      '  </div>' +
      '</div>';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modalPrintPreview')).show();
  }

  document.addEventListener('DOMContentLoaded', initApp);
})();
