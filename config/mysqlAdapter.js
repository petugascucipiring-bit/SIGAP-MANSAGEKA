'use strict';

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const {
  computeWeightedFinalGrade,
  computeGradeMetrics,
  getTodayDateString,
  formatDateValue,
} = require('./previewAdapter');
const { resolveDirectWaliKelasSource } = require('../utils/accessScope');

function createMysqlAdapter() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: true,
    charset: 'utf8mb4_unicode_ci',
  });

  function getMonthDateBounds(monthStr) {
    const clean = String(monthStr || '').trim().slice(0, 7);
    const fallback = getTodayDateString().slice(0, 7);
    const target = /^\d{4}-\d{2}$/.test(clean) ? clean : fallback;
    const parts = target.split('-').map(Number);
    const year = parts[0];
    const mon = parts[1];
    if (!Number.isInteger(year) || !Number.isInteger(mon) || mon < 1 || mon > 12) {
      const fbParts = fallback.split('-').map(Number);
      const fbLast = new Date(Date.UTC(fbParts[0], fbParts[1], 0)).getUTCDate();
      return {
        month: fallback,
        start: fallback + '-01',
        end: fallback + '-' + String(fbLast).padStart(2, '0'),
      };
    }
    const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
    return {
      month: target,
      start: target + '-01',
      end: target + '-' + String(lastDay).padStart(2, '0'),
    };
  }

  async function init() {
    const [jacPreRows] = await pool.execute(
      `SELECT COUNT(*) AS cnt
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'journal_activity_categories'`
    );
    const jacExistedBeforeSql = Number(jacPreRows[0] && jacPreRows[0].cnt) > 0;

    const schemaPath = path.join(__dirname, '..', 'database.sql');
    if (fs.existsSync(schemaPath)) {
      const rawSql = fs.readFileSync(schemaPath, 'utf8');
      let statements = rawSql
        .replace(/^\s*CREATE DATABASE[\s\S]*?;\s*/im, '')
        .replace(/^\s*USE\s+[\s\S]*?;\s*/im, '');
      if (jacExistedBeforeSql) {
        statements = statements.replace(
          /INSERT IGNORE INTO journal_activity_categories[\s\S]*?;\s*/im,
          ''
        );
      }
      await pool.query(statements);
    }
    const [cols] = await pool.execute(
      `SELECT COLUMN_NAME AS col_name FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'app_settings'`
    );
    const colSet = new Set(cols.map((c) => String(c.col_name || c.COLUMN_NAME || '').toLowerCase()));
    async function addAppSettingsColumn(name, ddl) {
      if (colSet.has(name.toLowerCase())) return;
      try {
        await pool.execute('ALTER TABLE app_settings ADD COLUMN ' + ddl);
      } catch (err) {
        if (err && (err.code === 'ER_DUP_FIELDNAME' || err.errno === 1060)) return;
        throw err;
      }
    }
    await addAppSettingsColumn('logo_kemenag', 'logo_kemenag MEDIUMTEXT NULL');
    await addAppSettingsColumn('logo_madrasah', 'logo_madrasah MEDIUMTEXT NULL');
    await addAppSettingsColumn('favicon_data', 'favicon_data MEDIUMTEXT NULL');
    await addAppSettingsColumn('logos_updated_at', "logos_updated_at VARCHAR(32) NOT NULL DEFAULT ''");
    await addAppSettingsColumn('kakemenag_name', "kakemenag_name VARCHAR(120) NOT NULL DEFAULT ''");
    await addAppSettingsColumn('kakemenag_nip', "kakemenag_nip VARCHAR(40) NOT NULL DEFAULT ''");
    const [roleColRows] = await pool.execute("SHOW COLUMNS FROM roles LIKE 'code'");
    const roleColType = String((roleColRows[0] && roleColRows[0].Type) || '');
    if (roleColType.includes('GURU_PIKET')) {
      await pool.execute("DELETE FROM roles WHERE code = 'GURU_PIKET'");
      await pool.execute(
        "ALTER TABLE roles MODIFY COLUMN code ENUM('ADMIN','GURU_MAPEL','WALI_KELAS','GURU_BK','KEPALA_MADRASAH') NOT NULL"
      );
    }
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS user_class_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        class_id INT NOT NULL,
        assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_user_class (user_id, class_id),
        CONSTRAINT fk_uca_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_uca_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS user_subject_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        subject_id INT NOT NULL,
        assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_user_subject (user_id, subject_id),
        CONSTRAINT fk_usa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_usa_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS grade_weight_overrides (
        id INT AUTO_INCREMENT PRIMARY KEY,
        subject_id INT NOT NULL,
        class_id INT NOT NULL,
        academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
        semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
        weight_tugas DECIMAL(5,2) NOT NULL DEFAULT 30.00,
        weight_uh DECIMAL(5,2) NOT NULL DEFAULT 30.00,
        weight_uts DECIMAL(5,2) NOT NULL DEFAULT 20.00,
        weight_uas DECIMAL(5,2) NOT NULL DEFAULT 20.00,
        updated_by INT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_gwo_scope (subject_id, class_id, academic_year, semester),
        CONSTRAINT fk_gwo_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
        CONSTRAINT fk_gwo_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
        CONSTRAINT fk_gwo_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS teacher_journals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        journal_date DATE NOT NULL,
        summary_note TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_tj_user_date (user_id, journal_date),
        INDEX idx_tj_date (journal_date),
        CONSTRAINT fk_tj_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS teacher_journal_slots (
        id INT AUTO_INCREMENT PRIMARY KEY,
        journal_id INT NOT NULL,
        slot_number TINYINT NOT NULL,
        activity_category VARCHAR(60) NOT NULL DEFAULT '',
        activity_detail VARCHAR(500) NOT NULL DEFAULT '',
        target_info VARCHAR(160) NOT NULL DEFAULT '',
        UNIQUE KEY uniq_tjs_slot (journal_id, slot_number),
        CONSTRAINT fk_tjs_journal FOREIGN KEY (journal_id) REFERENCES teacher_journals(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    // Migrasi aman kolom semester & tahun ajaran pada subject_sessions agar Pertemuan ke-1 dimulai per semester aktif
    const [ssCols] = await pool.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subject_sessions'`
    );
    const ssColSet = new Set(ssCols.map((c) => c.COLUMN_NAME));
    if (!ssColSet.has('academic_year')) {
      await pool.execute("ALTER TABLE subject_sessions ADD COLUMN academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027' AFTER assignment_id");
    }
    if (!ssColSet.has('semester')) {
      await pool.execute("ALTER TABLE subject_sessions ADD COLUMN semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL' AFTER academic_year");
      await pool.execute(
        "UPDATE subject_sessions SET semester = CASE WHEN MONTH(session_date) >= 7 THEN 'GANJIL' ELSE 'GENAP' END"
      );
    }
    const [ssIdxRows] = await pool.execute(
      `SELECT INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols
       FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'subject_sessions'
       GROUP BY INDEX_NAME`
    );
    const ssIdxMap = new Map(ssIdxRows.map((r) => [r.INDEX_NAME, String(r.cols || '')]));
    if (!ssIdxMap.has('uniq_assignment_sem_meeting')) {
      if (ssIdxMap.has('uniq_assignment_meeting')) {
        await pool.execute(
          'ALTER TABLE subject_sessions ADD UNIQUE KEY uniq_assignment_sem_meeting (assignment_id, academic_year, semester, meeting_number), DROP INDEX uniq_assignment_meeting'
        );
      } else {
        await pool.execute(
          'ALTER TABLE subject_sessions ADD UNIQUE KEY uniq_assignment_sem_meeting (assignment_id, academic_year, semester, meeting_number)'
        );
      }
    }

    // Migrasi aman kolom semester pada violation_cases, positive_records, student_achievements, dan teacher_journals
    const semMigrations = [
      { table: 'violation_cases', dateCol: 'occurred_on' },
      { table: 'positive_records', dateCol: 'recorded_on' },
      { table: 'student_achievements', dateCol: 'achieved_on' },
      { table: 'teacher_journals', dateCol: 'journal_date' },
    ];
    for (const mig of semMigrations) {
      const [tCols] = await pool.execute(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [mig.table]
      );
      const tColSet = new Set(tCols.map((c) => c.COLUMN_NAME));
      if (!tColSet.has('semester')) {
        await pool.execute(
          `ALTER TABLE ${mig.table} ADD COLUMN semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL'`
        );
        await pool.execute(
          `UPDATE ${mig.table} SET semester = CASE WHEN MONTH(${mig.dateCol}) >= 7 THEN 'GANJIL' ELSE 'GENAP' END`
        );
      }
    }

    const [jacTableRows] = await pool.execute(
      `SELECT COUNT(*) AS cnt
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'journal_activity_categories'`
    );
    const jacExisted = Number(jacTableRows[0] && jacTableRows[0].cnt) > 0;
    await pool.execute(
      `CREATE TABLE IF NOT EXISTS journal_activity_categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(60) NOT NULL UNIQUE,
        label VARCHAR(120) NOT NULL,
        is_teaching TINYINT(1) NOT NULL DEFAULT 0,
        sort_order INT NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );
    if (!jacExisted) {
      const defaultJournalCats = [
        ['MENGAJAR', 'Mengajar di Kelas', 1, 1],
        ['DINAS_LUAR', 'Dinas Luar', 0, 2],
        ['ADMINISTRASI', 'Administrasi Persiapan Mengajar', 0, 3],
        ['PENDAMPINGAN', 'Pendampingan & Pembinaan Siswa', 0, 4],
        ['EKSTRAKURIKULER', 'Pembina Ekstrakurikuler', 0, 5],
        ['RAPAT_KERJA', 'Rapat Kerja', 0, 6],
        ['KEPANITIAAN', 'Kegiatan Kepanitiaan', 0, 7],
        ['KOORDINASI', 'Koordinasi', 0, 8],
        ['PENGEMBANGAN_DIRI', 'Pengembangan Diri', 0, 9],
        ['LAINNYA', 'Aktivitas Kedinasan Lainnya', 0, 10],
      ];
      for (const [cCode, cLabel, cTeach, cOrder] of defaultJournalCats) {
        await pool.execute(
          'INSERT IGNORE INTO journal_activity_categories (code, label, is_teaching, sort_order) VALUES (?, ?, ?, ?)',
          [cCode, cLabel, cTeach, cOrder]
        );
      }
    }

    await pool.execute(
      `UPDATE app_settings
       SET school_address = 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813'
       WHERE school_address = 'Jl. Baron KM 2, Siraman, Wonosari, Gunungkidul, DIY 55851'`
    );

    const [clsRows] = await pool.execute('SELECT id, name, major_program FROM classes');
    const clsNameSet = new Set(clsRows.map((c) => String(c.name || '').trim().toUpperCase()));
    const legacyRenames = [
      ['X-1', 'X-A', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-2', 'X-B', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['XI-1', 'XI-A', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XI-2', 'XI-B', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XII-1', 'XII-A', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XII-2', 'XII-B', 'Fase F · Pilihan Saintek (MIPA)'],
    ];
    for (const [oldName, newName, newProg] of legacyRenames) {
      const found = clsRows.find((c) => String(c.name || '').trim().toUpperCase() === oldName);
      if (found && !clsNameSet.has(newName)) {
        await pool.execute('UPDATE classes SET name = ?, major_program = ? WHERE id = ?', [
          newName,
          ['Reguler', 'MIPA', 'IPS', 'Keagamaan', ''].includes(String(found.major_program || '').trim())
            ? newProg
            : found.major_program,
          found.id,
        ]);
        clsNameSet.add(newName);
      }
    }
    const kmDefaults = [
      ['X-A', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-B', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-C', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-D', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-E', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['X-F', 'X', 'Fase E · Umum (Kurikulum Merdeka)'],
      ['XI-A', 'XI', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XI-B', 'XI', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XI-C', 'XI', 'Fase F · Pilihan Soshum (IPS)'],
      ['XI-D', 'XI', 'Fase F · Pilihan Soshum (IPS)'],
      ['XI-E', 'XI', 'Fase F · Pilihan Bahasa & Humaniora'],
      ['XI-F', 'XI', 'Fase F · Pilihan Keagamaan'],
      ['XII-A', 'XII', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XII-B', 'XII', 'Fase F · Pilihan Saintek (MIPA)'],
      ['XII-C', 'XII', 'Fase F · Pilihan Soshum (IPS)'],
      ['XII-D', 'XII', 'Fase F · Pilihan Soshum (IPS)'],
      ['XII-E', 'XII', 'Fase F · Pilihan Bahasa & Humaniora'],
      ['XII-F', 'XII', 'Fase F · Pilihan Keagamaan'],
    ];
    if (clsRows.length === 0 || clsRows.some((c) => ['X-1', 'X-2', 'XI-1', 'XI-2', 'XII-1', 'XII-2'].includes(String(c.name || '').trim().toUpperCase()))) {
      for (const [n, g, p] of kmDefaults) {
        await pool.execute(
          'INSERT IGNORE INTO classes (name, grade_level, major_program, academic_year) VALUES (?, ?, ?, ?)',
          [n, g, p, '2026/2027']
        );
      }
    }
  }

  async function attachRolesToUsers(users) {
    if (!users.length) return [];
    const [roleRows] = await pool.execute(`
      SELECT ur.user_id, r.code
      FROM user_roles ur
      JOIN roles r ON r.id = ur.role_id
    `);
    const [classRows] = await pool.execute(`
      SELECT user_id, class_id
      FROM user_class_assignments
      ORDER BY class_id ASC
    `);
    const [subjectRows] = await pool.execute(`
      SELECT user_id, subject_id
      FROM user_subject_assignments
      ORDER BY subject_id ASC
    `);
    const roleMap = new Map();
    roleRows.forEach((r) => {
      if (r.code === 'GURU_PIKET') return;
      if (!roleMap.has(r.user_id)) roleMap.set(r.user_id, []);
      roleMap.get(r.user_id).push(r.code);
    });
    const classMap = new Map();
    classRows.forEach((c) => {
      if (!classMap.has(c.user_id)) classMap.set(c.user_id, []);
      classMap.get(c.user_id).push(Number(c.class_id));
    });
    const subjectMap = new Map();
    subjectRows.forEach((s) => {
      if (!subjectMap.has(s.user_id)) subjectMap.set(s.user_id, []);
      subjectMap.get(s.user_id).push(Number(s.subject_id));
    });
    return users.map((u) => {
      const roles = roleMap.get(u.id) || [];
      return {
        ...u,
        roles: roles.includes('ADMIN') ? ['ADMIN'] : roles,
        assigned_class_ids: classMap.get(u.id) || [],
        assigned_subject_ids: subjectMap.get(u.id) || [],
      };
    });
  }

  async function syncUserRoles(conn, userId, roleCodes) {
    await conn.execute('DELETE FROM user_roles WHERE user_id = ?', [Number(userId)]);
    if (!Array.isArray(roleCodes) || roleCodes.length === 0) return;
    const filtered = roleCodes.filter((r) => r !== 'GURU_PIKET');
    const finalCodes = filtered.includes('ADMIN') ? ['ADMIN'] : filtered;
    const [roles] = await conn.execute('SELECT id, code FROM roles');
    const roleIdByCode = new Map(roles.map((r) => [r.code, r.id]));
    for (const code of finalCodes) {
      const rid = roleIdByCode.get(code);
      if (rid) {
        await conn.execute('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [
          Number(userId),
          rid,
        ]);
      }
    }
  }

  async function syncUserClasses(conn, userId, classIds) {
    await conn.execute('DELETE FROM user_class_assignments WHERE user_id = ?', [Number(userId)]);
    if (!Array.isArray(classIds) || classIds.length === 0) return;
    for (const cid of classIds) {
      const numId = Number(cid);
      if (Number.isInteger(numId) && numId > 0) {
        await conn.execute('INSERT IGNORE INTO user_class_assignments (user_id, class_id) VALUES (?, ?)', [
          Number(userId),
          numId,
        ]);
      }
    }
  }

  async function syncUserSubjects(conn, userId, subjectIds) {
    await conn.execute('DELETE FROM user_subject_assignments WHERE user_id = ?', [Number(userId)]);
    if (!Array.isArray(subjectIds) || subjectIds.length === 0) return;
    for (const sid of subjectIds) {
      const numId = Number(sid);
      if (Number.isInteger(numId) && numId > 0) {
        await conn.execute('INSERT IGNORE INTO user_subject_assignments (user_id, subject_id) VALUES (?, ?)', [
          Number(userId),
          numId,
        ]);
      }
    }
  }

  return {
    mode: 'mysql',
    pool,
    init,
    async getSettings() {
      const [rows] = await pool.execute('SELECT * FROM app_settings WHERE id = 1 LIMIT 1');
      return rows[0] || {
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
      };
    },
    async updateSettings(payload) {
      const current = await this.getSettings();
      const logoChanged =
        payload.logo_kemenag !== undefined ||
        payload.logo_madrasah !== undefined ||
        payload.favicon_data !== undefined;
      await pool.execute(
        `UPDATE app_settings SET
          school_name = ?, school_address = ?, active_academic_year = ?, active_semester = ?,
          headmaster_name = ?, headmaster_nip = ?, kakemenag_name = ?, kakemenag_nip = ?,
          weight_tugas = ?, weight_uh = ?, weight_uts = ?, weight_uas = ?,
          logo_kemenag = ?, logo_madrasah = ?, favicon_data = ?, logos_updated_at = ?
         WHERE id = 1`,
        [
          payload.school_name !== undefined ? String(payload.school_name).trim() : current.school_name,
          payload.school_address !== undefined ? String(payload.school_address).trim() : current.school_address,
          payload.active_academic_year !== undefined ? String(payload.active_academic_year).trim() : current.active_academic_year,
          payload.active_semester || current.active_semester,
          payload.headmaster_name !== undefined ? String(payload.headmaster_name).trim() : current.headmaster_name,
          payload.headmaster_nip !== undefined ? String(payload.headmaster_nip).trim() : current.headmaster_nip,
          payload.kakemenag_name !== undefined ? String(payload.kakemenag_name).trim() : current.kakemenag_name || '',
          payload.kakemenag_nip !== undefined ? String(payload.kakemenag_nip).trim() : current.kakemenag_nip || '',
          payload.weight_tugas !== undefined ? Number(payload.weight_tugas) : Number(current.weight_tugas),
          payload.weight_uh !== undefined ? Number(payload.weight_uh) : Number(current.weight_uh),
          payload.weight_uts !== undefined ? Number(payload.weight_uts) : Number(current.weight_uts),
          payload.weight_uas !== undefined ? Number(payload.weight_uas) : Number(current.weight_uas),
          payload.logo_kemenag !== undefined ? String(payload.logo_kemenag || '') : current.logo_kemenag || '',
          payload.logo_madrasah !== undefined ? String(payload.logo_madrasah || '') : current.logo_madrasah || '',
          payload.favicon_data !== undefined ? String(payload.favicon_data || '') : current.favicon_data || '',
          logoChanged ? String(Date.now()) : current.logos_updated_at || '',
        ]
      );
      return this.getSettings();
    },
    async countAdmins() {
      const [rows] = await pool.execute(`
        SELECT COUNT(DISTINCT u.id) AS total
        FROM users u
        JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id
        WHERE u.is_active = 1 AND r.code = 'ADMIN'
      `);
      return Number(rows[0].total || 0);
    },
    async findUserById(id) {
      const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [Number(id)]);
      if (!rows[0]) return null;
      const withRoles = await attachRolesToUsers(rows);
      return withRoles[0];
    },
    async findUserByUsername(username) {
      const [rows] = await pool.execute('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1', [
        String(username || '').trim(),
      ]);
      if (!rows[0]) return null;
      const withRoles = await attachRolesToUsers(rows);
      return withRoles[0];
    },
    async listUsers() {
      const [rows] = await pool.execute(
        'SELECT id, username, nip, full_name, email, phone, is_active, created_at FROM users ORDER BY id ASC'
      );
      return attachRolesToUsers(rows);
    },
    async createUser({ username, nip, full_name, email, phone, roles, assigned_class_ids, assigned_subject_ids, password_hash }) {
      const conn = await pool.getConnection();
      let insertedId = null;
      try {
        await conn.beginTransaction();
        const [res] = await conn.execute(
          'INSERT INTO users (username, nip, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?, ?)',
          [
            String(username).trim(),
            String(nip || '').trim(),
            String(full_name).trim(),
            String(email || '').trim(),
            String(phone || '').trim(),
            password_hash,
          ]
        );
        insertedId = res.insertId;
        await syncUserRoles(conn, insertedId, Array.isArray(roles) && roles.length ? roles : ['GURU_MAPEL']);
        if (Array.isArray(assigned_class_ids) && assigned_class_ids.length > 0) {
          await syncUserClasses(conn, insertedId, assigned_class_ids);
        }
        if (Array.isArray(assigned_subject_ids) && assigned_subject_ids.length > 0) {
          await syncUserSubjects(conn, insertedId, assigned_subject_ids);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return this.findUserById(insertedId);
    },
    async updateUser(id, updates) {
      const existing = await this.findUserById(id);
      if (!existing) return null;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          'UPDATE users SET full_name = ?, nip = ?, email = ?, phone = ?, is_active = ?, password_hash = ? WHERE id = ?',
          [
            updates.full_name !== undefined ? String(updates.full_name).trim() : existing.full_name,
            updates.nip !== undefined ? String(updates.nip).trim() : existing.nip,
            updates.email !== undefined ? String(updates.email).trim() : existing.email,
            updates.phone !== undefined ? String(updates.phone).trim() : existing.phone,
            updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : existing.is_active,
            updates.password_hash || existing.password_hash,
            Number(id),
          ]
        );
        if (Array.isArray(updates.roles) && updates.roles.length > 0) {
          await syncUserRoles(conn, id, updates.roles);
        }
        if (Array.isArray(updates.assigned_class_ids)) {
          await syncUserClasses(conn, id, updates.assigned_class_ids);
        }
        if (Array.isArray(updates.assigned_subject_ids)) {
          await syncUserSubjects(conn, id, updates.assigned_subject_ids);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return this.findUserById(id);
    },
    async deleteUser(id) {
      const [res] = await pool.execute('DELETE FROM users WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
    async listClasses() {
      const [rows] = await pool.execute(`
        SELECT c.*, u.full_name AS homeroom_teacher_name,
          (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'AKTIF') AS student_count
        FROM classes c
        LEFT JOIN users u ON u.id = c.homeroom_teacher_id
        ORDER BY FIELD(c.grade_level, 'X', 'XI', 'XII'), c.name ASC
      `);
      return rows.map((c) => ({
        ...c,
        curriculum_phase: c.grade_level === 'X' ? 'Fase E' : 'Fase F',
      }));
    },
    async createClass({ name, grade_level, major_program, academic_year, homeroom_teacher_id }) {
      const settings = await this.getSettings();
      const defaultProg = grade_level === 'X' ? 'Fase E · Umum (Kurikulum Merdeka)' : 'Fase F · Mapel Pilihan';
      const [res] = await pool.execute(
        'INSERT INTO classes (name, grade_level, major_program, academic_year, homeroom_teacher_id) VALUES (?, ?, ?, ?, ?)',
        [
          String(name).trim(),
          grade_level,
          String(major_program || defaultProg).trim(),
          academic_year || settings.active_academic_year,
          homeroom_teacher_id ? Number(homeroom_teacher_id) : null,
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM classes WHERE id = ?', [res.insertId]);
      return {
        ...rows[0],
        curriculum_phase: rows[0].grade_level === 'X' ? 'Fase E' : 'Fase F',
      };
    },
    async updateClass(id, data) {
      const [rows] = await pool.execute('SELECT * FROM classes WHERE id = ?', [Number(id)]);
      const existing = rows[0];
      if (!existing) return null;
      await pool.execute(
        'UPDATE classes SET name = ?, grade_level = ?, major_program = ?, academic_year = ?, homeroom_teacher_id = ? WHERE id = ?',
        [
          data.name !== undefined ? String(data.name).trim() : existing.name,
          data.grade_level || existing.grade_level,
          data.major_program !== undefined ? String(data.major_program).trim() : existing.major_program,
          data.academic_year || existing.academic_year,
          data.homeroom_teacher_id !== undefined
            ? data.homeroom_teacher_id
              ? Number(data.homeroom_teacher_id)
              : null
            : existing.homeroom_teacher_id,
          Number(id),
        ]
      );
      const [updated] = await pool.execute('SELECT * FROM classes WHERE id = ?', [Number(id)]);
      return {
        ...updated[0],
        curriculum_phase: updated[0].grade_level === 'X' ? 'Fase E' : 'Fase F',
      };
    },
    async deleteClass(id) {
      const [res] = await pool.execute('DELETE FROM classes WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
    async listStudents({ classId, status, search } = {}) {
      const params = [];
      const conds = [];
      if (status && status !== 'ALL') {
        conds.push('s.status = ?');
        params.push(status);
      } else if (!status) {
        conds.push("s.status = 'AKTIF'");
      }
      if (classId) {
        conds.push('s.class_id = ?');
        params.push(Number(classId));
      }
      if (search) {
        conds.push('(s.full_name LIKE ? OR s.nis LIKE ? OR s.nisn LIKE ? OR c.name LIKE ?)');
        const q = '%' + String(search).trim() + '%';
        params.push(q, q, q, q);
      }
      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [rows] = await pool.execute(
        `SELECT s.*, c.name AS class_name, c.grade_level,
          (SELECT COUNT(*) FROM violation_cases vc WHERE vc.student_id = s.id) AS violation_count,
          (SELECT COUNT(*) FROM positive_records pr WHERE pr.student_id = s.id) AS positive_count,
          (SELECT COUNT(*) FROM student_achievements sa WHERE sa.student_id = s.id) AS achievement_count
         FROM students s
         JOIN classes c ON c.id = s.class_id
         ${where}
         ORDER BY c.name ASC, s.full_name ASC`,
        params
      );
      return rows;
    },
    async findStudentById(id) {
      const [rows] = await pool.execute(
        `SELECT s.*, c.name AS class_name, c.grade_level
         FROM students s
         JOIN classes c ON c.id = s.class_id
         WHERE s.id = ? LIMIT 1`,
        [Number(id)]
      );
      return rows[0] || null;
    },
    async createStudent(data) {
      const [res] = await pool.execute(
        'INSERT INTO students (nis, nisn, full_name, gender, class_id, entry_year, parent_name, parent_phone, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          String(data.nis).trim(),
          String(data.nisn || '').trim(),
          String(data.full_name).trim(),
          data.gender === 'P' ? 'P' : 'L',
          Number(data.class_id),
          data.entry_year ? Number(data.entry_year) : new Date().getFullYear(),
          String(data.parent_name || '').trim(),
          String(data.parent_phone || '').trim(),
          String(data.address || '').trim(),
        ]
      );
      return this.findStudentById(res.insertId);
    },
    async updateStudent(id, data) {
      const existing = await this.findStudentById(id);
      if (!existing) return null;
      await pool.execute(
        'UPDATE students SET nis = ?, nisn = ?, full_name = ?, gender = ?, class_id = ?, parent_name = ?, parent_phone = ?, address = ?, status = ? WHERE id = ?',
        [
          data.nis ? String(data.nis).trim() : existing.nis,
          data.nisn !== undefined ? String(data.nisn || '').trim() : existing.nisn,
          data.full_name ? String(data.full_name).trim() : existing.full_name,
          data.gender ? (data.gender === 'P' ? 'P' : 'L') : existing.gender,
          data.class_id ? Number(data.class_id) : existing.class_id,
          data.parent_name !== undefined ? String(data.parent_name || '').trim() : existing.parent_name,
          data.parent_phone !== undefined ? String(data.parent_phone || '').trim() : existing.parent_phone,
          data.address !== undefined ? String(data.address || '').trim() : existing.address,
          data.status || existing.status,
          Number(id),
        ]
      );
      return this.findStudentById(id);
    },
    async deleteStudent(id) {
      const [res] = await pool.execute('DELETE FROM students WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
    async promoteOrGraduateStudents({ student_ids, movement_type, to_class_id, academic_year, graduation_year, notes, user_id }) {
      const settings = await this.getSettings();
      const yr = academic_year || settings.active_academic_year;
      const conn = await pool.getConnection();
      let processed = 0;
      try {
        await conn.beginTransaction();
        for (const sid of student_ids) {
          const [rows] = await conn.execute('SELECT id, class_id FROM students WHERE id = ?', [Number(sid)]);
          if (!rows[0]) continue;
          const fromClassId = rows[0].class_id;
          const effectiveToClassId =
            movement_type === 'NAIK_KELAS' || movement_type === 'PINDAH_KELAS'
              ? to_class_id
                ? Number(to_class_id)
                : null
              : null;
          if (movement_type === 'NAIK_KELAS' || movement_type === 'PINDAH_KELAS') {
            await conn.execute("UPDATE students SET class_id = ?, status = 'AKTIF' WHERE id = ?", [
              effectiveToClassId,
              Number(sid),
            ]);
          } else if (movement_type === 'LULUS_ALUMNI') {
            await conn.execute("UPDATE students SET status = 'ALUMNI', graduation_year = ? WHERE id = ?", [
              graduation_year ? Number(graduation_year) : new Date().getFullYear(),
              Number(sid),
            ]);
          } else if (movement_type === 'PINDAH_KELUAR') {
            await conn.execute("UPDATE students SET status = 'PINDAH' WHERE id = ?", [Number(sid)]);
          }
          await conn.execute(
            'INSERT INTO student_class_history (student_id, from_class_id, to_class_id, academic_year, movement_type, notes, processed_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              Number(sid),
              fromClassId,
              effectiveToClassId,
              yr,
              movement_type,
              String(notes || '').trim(),
              user_id || null,
            ]
          );
          processed++;
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return { processed };
    },
    async listClassHistory() {
      const [rows] = await pool.execute(`
        SELECT h.*, s.full_name AS student_name, s.nis,
          fc.name AS from_class_name, tc.name AS to_class_name
        FROM student_class_history h
        JOIN students s ON s.id = h.student_id
        LEFT JOIN classes fc ON fc.id = h.from_class_id
        LEFT JOIN classes tc ON tc.id = h.to_class_id
        ORDER BY h.id DESC
        LIMIT 100
      `);
      return rows;
    },
    async listSubjects() {
      const [rows] = await pool.execute('SELECT * FROM subjects WHERE is_active = 1 ORDER BY subject_group, name');
      return rows;
    },
    async createSubject({ code, name, subject_group }) {
      const [res] = await pool.execute(
        'INSERT INTO subjects (code, name, subject_group) VALUES (?, ?, ?)',
        [String(code).trim().toUpperCase(), String(name).trim(), String(subject_group || 'Umum').trim()]
      );
      const [rows] = await pool.execute('SELECT * FROM subjects WHERE id = ?', [res.insertId]);
      return rows[0];
    },
    async deleteSubject(subjectId) {
      const sid = Number(subjectId);
      const [exists] = await pool.execute('SELECT id FROM subjects WHERE id = ?', [sid]);
      if (!exists.length) return { status: 404, error: 'Mata pelajaran tidak ditemukan.' };
      const [taCnt] = await pool.execute(
        'SELECT COUNT(*) AS cnt FROM teaching_assignments WHERE subject_id = ?',
        [sid]
      );
      if (Number(taCnt[0]?.cnt || 0) > 0) {
        return {
          status: 400,
          error: 'Mata pelajaran tidak dapat dihapus karena masih digunakan pada jadwal mengajar.',
        };
      }
      const [grCnt] = await pool.execute(
        'SELECT COUNT(*) AS cnt FROM student_grades WHERE subject_id = ?',
        [sid]
      );
      if (Number(grCnt[0]?.cnt || 0) > 0) {
        return {
          status: 400,
          error: 'Mata pelajaran tidak dapat dihapus karena sudah memiliki data nilai siswa.',
        };
      }
      await pool.execute('DELETE FROM subjects WHERE id = ?', [sid]);
      return { deleted: true };
    },
    async listTeachingAssignments({ teacherId, classId } = {}) {
      const params = [];
      const conds = [];
      if (teacherId) {
        conds.push('ta.teacher_id = ?');
        params.push(Number(teacherId));
      }
      if (classId) {
        conds.push('ta.class_id = ?');
        params.push(Number(classId));
      }
      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [rows] = await pool.execute(
        `SELECT ta.*, u.full_name AS teacher_name, s.code AS subject_code, s.name AS subject_name, c.name AS class_name,
          (SELECT COUNT(*) FROM subject_sessions ss WHERE ss.assignment_id = ta.id) AS session_count
         FROM teaching_assignments ta
         JOIN users u ON u.id = ta.teacher_id
         JOIN subjects s ON s.id = ta.subject_id
         JOIN classes c ON c.id = ta.class_id
         ${where}
         ORDER BY c.name ASC, s.name ASC`,
        params
      );
      return rows;
    },
    async findTeachingAssignmentById(id) {
      const [rows] = await pool.execute(
        `SELECT ta.*, u.full_name AS teacher_name, s.code AS subject_code, s.name AS subject_name, c.name AS class_name
         FROM teaching_assignments ta
         JOIN users u ON u.id = ta.teacher_id
         JOIN subjects s ON s.id = ta.subject_id
         JOIN classes c ON c.id = ta.class_id
         WHERE ta.id = ? LIMIT 1`,
        [Number(id)]
      );
      return rows[0] || null;
    },
    async createTeachingAssignment(data) {
      const settings = await this.getSettings();
      const [res] = await pool.execute(
        `INSERT INTO teaching_assignments (teacher_id, subject_id, class_id, academic_year, semester, day_of_week, start_time, end_time, is_flexible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(data.teacher_id),
          Number(data.subject_id),
          Number(data.class_id),
          data.academic_year || settings.active_academic_year,
          data.semester || settings.active_semester,
          data.day_of_week || 'FLEKSIBEL',
          data.start_time || null,
          data.end_time || null,
          data.is_flexible !== undefined ? (data.is_flexible ? 1 : 0) : 1,
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM teaching_assignments WHERE id = ?', [res.insertId]);
      return rows[0];
    },
    async deleteTeachingAssignment(id) {
      const [res] = await pool.execute('DELETE FROM teaching_assignments WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
    async listSubjectSessions(assignmentId, { academicYear, semester } = {}) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year || '2026/2027').trim();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const [rows] = await pool.execute(
        'SELECT * FROM subject_sessions WHERE assignment_id = ? AND academic_year = ? AND semester = ? ORDER BY meeting_number DESC',
        [Number(assignmentId), yr, sem]
      );
      return rows.map((r) => ({ ...r, session_date: formatDateValue(r.session_date) }));
    },
    async findSubjectSessionById(sessionId) {
      const [rows] = await pool.execute('SELECT * FROM subject_sessions WHERE id = ? LIMIT 1', [
        Number(sessionId),
      ]);
      if (!rows[0]) return null;
      return { ...rows[0], session_date: formatDateValue(rows[0].session_date) };
    },
    async createNextSubjectSession({ assignmentId, sessionDate, topic, academicYear, semester, userId }) {
      const [assignRows] = await pool.execute('SELECT id FROM teaching_assignments WHERE id = ? LIMIT 1', [
        Number(assignmentId),
      ]);
      if (!assignRows[0]) return null;
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year || '2026/2027').trim();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const [maxRows] = await pool.execute(
        'SELECT COALESCE(MAX(meeting_number), 0) AS max_num FROM subject_sessions WHERE assignment_id = ? AND academic_year = ? AND semester = ?',
        [Number(assignmentId), yr, sem]
      );
      const nextNum = Number(maxRows[0].max_num || 0) + 1;
      const dt = formatDateValue(sessionDate) || getTodayDateString();
      const [res] = await pool.execute(
        'INSERT INTO subject_sessions (assignment_id, academic_year, semester, meeting_number, session_date, topic, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [Number(assignmentId), yr, sem, nextNum, dt, String(topic || '').trim(), userId || null]
      );
      const [rows] = await pool.execute('SELECT * FROM subject_sessions WHERE id = ?', [res.insertId]);
      return { ...rows[0], session_date: formatDateValue(rows[0].session_date) };
    },
    async getAttendanceSheet({ scope, classId, sessionId, date }) {
      const targetDate = formatDateValue(date) || getTodayDateString();
      let joinCond = 'ar.student_id = s.id AND ar.attendance_scope = ? AND ';
      const params = [scope];
      if (scope === 'GURU_MAPEL') {
        joinCond += 'ar.session_id = ?';
        params.push(Number(sessionId));
      } else {
        joinCond += 'ar.attendance_date = ?';
        params.push(targetDate);
      }
      let where = "WHERE s.status = 'AKTIF'";
      if (classId) {
        where += ' AND s.class_id = ?';
        params.push(Number(classId));
      }
      const [rows] = await pool.execute(
        `SELECT s.id AS student_id, s.nis, s.full_name, s.gender, s.class_id, c.name AS class_name,
          ar.status, ar.keterangan, ar.id AS record_id
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN attendance_records ar ON ${joinCond}
         ${where}
         ORDER BY s.full_name ASC`,
        params
      );
      return rows.map((r) => ({
        student_id: r.student_id,
        nis: r.nis,
        full_name: r.full_name,
        gender: r.gender,
        class_id: r.class_id,
        class_name: r.class_name,
        status: r.status || 'HADIR',
        keterangan: r.keterangan || '',
        recorded: Boolean(r.record_id),
      }));
    },
    async saveAttendanceBatch({ scope, classId, sessionId, date, academicYear, semester, records, userId }) {
      const settings = await this.getSettings();
      const targetDate = formatDateValue(date) || getTodayDateString();
      const yr = academicYear || settings.active_academic_year;
      const sem = semester || settings.active_semester;
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (const item of records) {
          await conn.execute(
            `INSERT INTO attendance_records
              (student_id, class_id, attendance_scope, session_id, attendance_date, academic_year, semester, status, keterangan, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE academic_year = VALUES(academic_year), semester = VALUES(semester), status = VALUES(status), keterangan = VALUES(keterangan), recorded_by = VALUES(recorded_by)`,
            [
              Number(item.student_id),
              Number(classId),
              scope,
              scope === 'GURU_MAPEL' ? Number(sessionId) : null,
              targetDate,
              yr,
              sem,
              item.status,
              String(item.keterangan || '').trim(),
              userId || null,
            ]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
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
      const settings = await this.getSettings();
      const yr = academicYear || settings.active_academic_year;
      const sem = semester || settings.active_semester;
      const targetDate = formatDateValue(date) || getTodayDateString();
      const monthBounds = getMonthDateBounds(month);
      const parsedClassId = Number(classId);
      const parsedAssignmentId = Number(assignmentId);

      let cleanAllowedIds = null;
      if (Array.isArray(allowedClassIds)) {
        cleanAllowedIds = allowedClassIds
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0);
        if (cleanAllowedIds.length === 0) return [];
      }

      const joinConds = ['ar.student_id = s.id'];
      const params = [];
      if (scope && scope !== 'ALL') {
        joinConds.push('ar.attendance_scope = ?');
        params.push(scope);
      }
      if (Array.isArray(allowedWaliClassIds)) {
        const cleanWaliIds = allowedWaliClassIds
          .map(Number)
          .filter((n) => Number.isInteger(n) && n > 0);
        if (cleanWaliIds.length === 0) {
          joinConds.push("ar.attendance_scope <> 'WALI_KELAS'");
        } else {
          const ph = cleanWaliIds.map(() => '?').join(', ');
          joinConds.push(`(ar.attendance_scope <> 'WALI_KELAS' OR s.class_id IN (${ph}))`);
          params.push(...cleanWaliIds);
        }
      }
      if (restrictMapelToAssignmentIds && typeof restrictMapelToAssignmentIds === 'object') {
        const cleanAssign = Array.isArray(restrictMapelToAssignmentIds.assignmentIds)
          ? restrictMapelToAssignmentIds.assignmentIds
              .map(Number)
              .filter((n) => Number.isInteger(n) && n > 0)
          : [];
        const cleanExempt = Array.isArray(restrictMapelToAssignmentIds.exemptClassIds)
          ? restrictMapelToAssignmentIds.exemptClassIds
              .map(Number)
              .filter((n) => Number.isInteger(n) && n > 0)
          : [];
        const mapelParts = [];
        if (cleanExempt.length > 0) {
          const ph = cleanExempt.map(() => '?').join(', ');
          mapelParts.push(`s.class_id IN (${ph})`);
          params.push(...cleanExempt);
        }
        if (cleanAssign.length > 0) {
          const ph = cleanAssign.map(() => '?').join(', ');
          mapelParts.push(
            `ar.session_id IN (SELECT ss.id FROM subject_sessions ss WHERE ss.assignment_id IN (${ph}))`
          );
          params.push(...cleanAssign);
        }
        if (mapelParts.length === 0) {
          joinConds.push("ar.attendance_scope <> 'GURU_MAPEL'");
        } else {
          joinConds.push(`(ar.attendance_scope <> 'GURU_MAPEL' OR ${mapelParts.join(' OR ')})`);
        }
      }
      if (Number.isInteger(parsedAssignmentId) && parsedAssignmentId > 0 && (!scope || scope === 'GURU_MAPEL')) {
        joinConds.push(
          'ar.session_id IN (SELECT ss.id FROM subject_sessions ss WHERE ss.assignment_id = ?)'
        );
        params.push(parsedAssignmentId);
      }
      if (periodType === 'HARIAN') {
        joinConds.push('ar.attendance_date = ?');
        params.push(targetDate);
      } else if (periodType === 'BULANAN') {
        joinConds.push('ar.attendance_date >= ? AND ar.attendance_date <= ?');
        params.push(monthBounds.start, monthBounds.end);
      } else if (periodType === 'SEMESTER') {
        joinConds.push('ar.academic_year = ? AND ar.semester = ?');
        params.push(yr, sem);
      } else if (periodType === 'TAHUNAN') {
        joinConds.push('ar.academic_year = ?');
        params.push(yr);
      }

      let where = "WHERE s.status = 'AKTIF'";
      if (Number.isInteger(parsedClassId) && parsedClassId > 0) {
        where += ' AND s.class_id = ?';
        params.push(parsedClassId);
      }
      if (cleanAllowedIds) {
        const placeholders = cleanAllowedIds.map(() => '?').join(', ');
        where += ` AND s.class_id IN (${placeholders})`;
        params.push(...cleanAllowedIds);
      }

      const [rows] = await pool.execute(
        `SELECT s.id AS student_id, s.class_id, s.nis, s.full_name, c.name AS class_name,
          COUNT(ar.id) AS total,
          SUM(CASE WHEN ar.status = 'HADIR' THEN 1 ELSE 0 END) AS HADIR,
          SUM(CASE WHEN ar.status = 'IZIN' THEN 1 ELSE 0 END) AS IZIN,
          SUM(CASE WHEN ar.status = 'SAKIT' THEN 1 ELSE 0 END) AS SAKIT,
          SUM(CASE WHEN ar.status = 'ALPA' THEN 1 ELSE 0 END) AS ALPA
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN attendance_records ar ON ${joinConds.join(' AND ')}
         ${where}
         GROUP BY s.id, s.class_id, s.nis, s.full_name, c.name
         ORDER BY c.name ASC, s.full_name ASC`,
        params
      );

      return rows.map((r) => {
        const total = Number(r.total || 0);
        const hadir = Number(r.HADIR || 0);
        return {
          student_id: r.student_id,
          class_id: r.class_id,
          nis: r.nis,
          full_name: r.full_name,
          class_name: r.class_name,
          HADIR: hadir,
          IZIN: Number(r.IZIN || 0),
          SAKIT: Number(r.SAKIT || 0),
          ALPA: Number(r.ALPA || 0),
          total,
          persentase: total > 0 ? Math.round((hadir / total) * 100) : 100,
        };
      });
    },
    async getGradeWeights({ subjectId, classId, academicYear, semester }) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const defaults = {
        weight_tugas: Number(settings.weight_tugas ?? 30),
        weight_uh: Number(settings.weight_uh ?? 30),
        weight_uts: Number(settings.weight_uts ?? 20),
        weight_uas: Number(settings.weight_uas ?? 20),
      };
      const [rows] = await pool.execute(
        `SELECT weight_tugas, weight_uh, weight_uts, weight_uas
         FROM grade_weight_overrides
         WHERE subject_id = ? AND class_id = ? AND academic_year = ? AND semester = ?
         LIMIT 1`,
        [Number(subjectId), Number(classId), yr, sem]
      );
      if (!rows.length) {
        return { ...defaults, is_custom: false, default_weights: defaults };
      }
      const r = rows[0];
      return {
        weight_tugas: Number(r.weight_tugas),
        weight_uh: Number(r.weight_uh),
        weight_uts: Number(r.weight_uts),
        weight_uas: Number(r.weight_uas),
        is_custom: true,
        default_weights: defaults,
      };
    },
    async saveGradeWeights({ subjectId, classId, academicYear, semester, weight_tugas, weight_uh, weight_uts, weight_uas, updatedBy }) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      await pool.execute(
        `INSERT INTO grade_weight_overrides (subject_id, class_id, academic_year, semester, weight_tugas, weight_uh, weight_uts, weight_uas, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           weight_tugas = VALUES(weight_tugas),
           weight_uh = VALUES(weight_uh),
           weight_uts = VALUES(weight_uts),
           weight_uas = VALUES(weight_uas),
           updated_by = VALUES(updated_by)`,
        [
          Number(subjectId),
          Number(classId),
          yr,
          sem,
          Number(weight_tugas),
          Number(weight_uh),
          Number(weight_uts),
          Number(weight_uas),
          updatedBy || null,
        ]
      );
      const effective = await this.getGradeWeights({ subjectId, classId, academicYear: yr, semester: sem });
      const [gradeRows] = await pool.execute(
        'SELECT * FROM student_grades WHERE subject_id = ? AND class_id = ? AND academic_year = ? AND semester = ?',
        [Number(subjectId), Number(classId), yr, sem]
      );
      for (const g of gradeRows) {
        const nextFinal = computeWeightedFinalGrade(g, effective);
        await pool.execute('UPDATE student_grades SET nilai_akhir = ? WHERE id = ?', [nextFinal, g.id]);
      }
      return effective;
    },
    async resetGradeWeights({ subjectId, classId, academicYear, semester }) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      await pool.execute(
        'DELETE FROM grade_weight_overrides WHERE subject_id = ? AND class_id = ? AND academic_year = ? AND semester = ?',
        [Number(subjectId), Number(classId), yr, sem]
      );
      const effective = await this.getGradeWeights({ subjectId, classId, academicYear: yr, semester: sem });
      const [gradeRows] = await pool.execute(
        'SELECT * FROM student_grades WHERE subject_id = ? AND class_id = ? AND academic_year = ? AND semester = ?',
        [Number(subjectId), Number(classId), yr, sem]
      );
      for (const g of gradeRows) {
        const nextFinal = computeWeightedFinalGrade(g, effective);
        await pool.execute('UPDATE student_grades SET nilai_akhir = ? WHERE id = ?', [nextFinal, g.id]);
      }
      return effective;
    },
    async getGradeSheet({ subjectId, classId, academicYear, semester }) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const effectiveWeights = await this.getGradeWeights({
        subjectId,
        classId,
        academicYear: yr,
        semester: sem,
      });
      const [rows] = await pool.execute(
        `SELECT sg.*, s.id AS student_id, s.nis, s.full_name, c.name AS class_name
         FROM students s
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN student_grades sg
           ON sg.student_id = s.id AND sg.subject_id = ? AND sg.academic_year = ? AND sg.semester = ?
         WHERE s.status = 'AKTIF' AND s.class_id = ?
         ORDER BY s.full_name ASC`,
        [Number(subjectId), yr, sem, Number(classId)]
      );
      return rows.map((r) => {
        const out = {
          student_id: r.student_id,
          nis: r.nis,
          full_name: r.full_name,
          class_name: r.class_name,
          uts: r.uts !== undefined && r.uts !== null ? Number(r.uts) : null,
          uas: r.uas !== undefined && r.uas !== null ? Number(r.uas) : null,
          nilai_akhir: r.nilai_akhir !== undefined && r.nilai_akhir !== null ? Number(r.nilai_akhir) : null,
        };
        for (let i = 1; i <= 10; i++) {
          const val = r['tugas_' + i];
          out['tugas_' + i] = val !== undefined && val !== null ? Number(val) : null;
          out['ket_tugas_' + i] = r['ket_tugas_' + i] || '';
        }
        for (let i = 1; i <= 4; i++) {
          const val = r['uh_' + i];
          out['uh_' + i] = val !== undefined && val !== null ? Number(val) : null;
        }
        const metrics = computeGradeMetrics(out, effectiveWeights);
        out.avg_tugas = metrics.avg_tugas;
        out.avg_uh = metrics.avg_uh;
        out.nilai_akhir = metrics.nilai_akhir !== null ? metrics.nilai_akhir : out.nilai_akhir;
        out.predikat = metrics.predikat;
        return out;
      });
    },
    async getGradeClassRecap({ classId, academicYear, semester }) {
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const [clsRows] = await pool.execute('SELECT * FROM classes WHERE id = ?', [Number(classId)]);
      const cls = clsRows[0] || null;
      const [subjects] = await pool.execute('SELECT * FROM subjects ORDER BY name ASC');
      const [students] = await pool.execute(
        "SELECT id, nis, full_name FROM students WHERE status = 'AKTIF' AND class_id = ? ORDER BY full_name ASC",
        [Number(classId)]
      );
      const [gradeRows] = await pool.execute(
        `SELECT sg.* FROM student_grades sg
         JOIN students s ON s.id = sg.student_id
         WHERE s.status = 'AKTIF' AND s.class_id = ? AND sg.academic_year = ? AND sg.semester = ?`,
        [Number(classId), yr, sem]
      );
      const [overrideRows] = await pool.execute(
        'SELECT subject_id, weight_tugas, weight_uh, weight_uts, weight_uas FROM grade_weight_overrides WHERE class_id = ? AND academic_year = ? AND semester = ?',
        [Number(classId), yr, sem]
      );
      const overrideBySubj = new Map();
      overrideRows.forEach((o) => {
        overrideBySubj.set(Number(o.subject_id), {
          weight_tugas: Number(o.weight_tugas),
          weight_uh: Number(o.weight_uh),
          weight_uts: Number(o.weight_uts),
          weight_uas: Number(o.weight_uas),
        });
      });

      const gradeMap = new Map();
      gradeRows.forEach((g) => {
        gradeMap.set(g.student_id + ':' + g.subject_id, g);
      });

      const rows = students.map((st) => {
        const scores = {};
        const validScores = [];
        subjects.forEach((subj) => {
          const g = gradeMap.get(st.id + ':' + subj.id);
          const effectiveWeights = overrideBySubj.get(Number(subj.id)) || settings;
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
      const settings = await this.getSettings();
      const yr = String(academicYear || settings.active_academic_year).trim();
      const sem = String(semester || settings.active_semester).trim();
      const effectiveWeights = await this.getGradeWeights({
        subjectId,
        classId,
        academicYear: yr,
        semester: sem,
      });
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (const item of entries) {
          const nilaiAkhir = computeWeightedFinalGrade(item, effectiveWeights);
          const cols = [
            'student_id', 'subject_id', 'class_id', 'teacher_id', 'academic_year', 'semester',
            'tugas_1', 'ket_tugas_1', 'tugas_2', 'ket_tugas_2', 'tugas_3', 'ket_tugas_3',
            'tugas_4', 'ket_tugas_4', 'tugas_5', 'ket_tugas_5', 'tugas_6', 'ket_tugas_6',
            'tugas_7', 'ket_tugas_7', 'tugas_8', 'ket_tugas_8', 'tugas_9', 'ket_tugas_9',
            'tugas_10', 'ket_tugas_10',
            'uh_1', 'uh_2', 'uh_3', 'uh_4', 'uts', 'uas', 'nilai_akhir',
          ];
          const vals = [
            Number(item.student_id), Number(subjectId), Number(classId), teacherId || null, yr, sem,
          ];
          for (let i = 1; i <= 10; i++) {
            const v = item['tugas_' + i];
            vals.push(v === '' || v === null || v === undefined ? null : Number(v));
            vals.push(String(item['ket_tugas_' + i] || '').trim().slice(0, 160));
          }
          for (let i = 1; i <= 4; i++) {
            const v = item['uh_' + i];
            vals.push(v === '' || v === null || v === undefined ? null : Number(v));
          }
          vals.push(item.uts === '' || item.uts === null || item.uts === undefined ? null : Number(item.uts));
          vals.push(item.uas === '' || item.uas === null || item.uas === undefined ? null : Number(item.uas));
          vals.push(nilaiAkhir);

          const placeholders = cols.map(() => '?').join(', ');
          const updates = cols
            .slice(6)
            .map((c) => c + ' = VALUES(' + c + ')')
            .concat(['class_id = VALUES(class_id)', 'teacher_id = VALUES(teacher_id)'])
            .join(', ');

          await conn.execute(
            `INSERT INTO student_grades (${cols.join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`,
            vals
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return { savedCount: entries.length, weights: effectiveWeights };
    },
    async listBkCatalog() {
      const [rows] = await pool.execute('SELECT * FROM bk_catalog WHERE is_active = 1 ORDER BY category, code');
      return rows;
    },
    async createBkCatalog({ code, category, severity, aspect, title, default_points }) {
      const [res] = await pool.execute(
        'INSERT INTO bk_catalog (code, category, severity, aspect, title, default_points) VALUES (?, ?, ?, ?, ?, ?)',
        [
          String(code).trim().toUpperCase(),
          category,
          severity,
          String(aspect || '').trim(),
          String(title).trim(),
          Number(default_points || 0),
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM bk_catalog WHERE id = ?', [res.insertId]);
      return rows[0];
    },
    async deleteBkCatalog(id) {
      const [res] = await pool.execute('DELETE FROM bk_catalog WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
    async listViolationCases({ stage, severity, studentId, semester } = {}) {
      const params = [];
      const conds = [];
      if (stage) {
        conds.push('vc.current_stage = ?');
        params.push(stage);
      }
      if (severity) {
        conds.push('vc.severity = ?');
        params.push(severity);
      }
      if (studentId) {
        conds.push('vc.student_id = ?');
        params.push(Number(studentId));
      }
      if (semester === 'GANJIL' || semester === 'GENAP') {
        conds.push('vc.semester = ?');
        params.push(semester);
      }
      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [rows] = await pool.execute(
        `SELECT vc.*, s.full_name AS student_name, s.nis, s.parent_name, s.parent_phone,
          c.name AS class_name, c.homeroom_teacher_id, hu.full_name AS homeroom_teacher_name,
          COALESCE(ru.full_name, 'Guru / Sistem') AS reporter_name,
          du.full_name AS decider_name
         FROM violation_cases vc
         JOIN students s ON s.id = vc.student_id
         JOIN classes c ON c.id = vc.class_id
         LEFT JOIN users hu ON hu.id = c.homeroom_teacher_id
         LEFT JOIN users ru ON ru.id = vc.reported_by
         LEFT JOIN users du ON du.id = vc.decided_by
         ${where}
         ORDER BY vc.id DESC`,
        params
      );
      const [minuteRows] = await pool.execute('SELECT * FROM coaching_minutes ORDER BY id DESC');
      const [userRows] = await pool.execute('SELECT id, full_name FROM users');
      const [roleRows] = await pool.execute(
        "SELECT ur.user_id, r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.code IN ('GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH')"
      );
      const userNameMap = new Map(userRows.map((u) => [Number(u.id), u.full_name]));
      const userRolesMap = new Map();
      const mapelUserSet = new Set();
      roleRows.forEach((rr) => {
        const uid = Number(rr.user_id);
        if (!userRolesMap.has(uid)) userRolesMap.set(uid, []);
        userRolesMap.get(uid).push(rr.code);
        if (rr.code === 'GURU_MAPEL') mapelUserSet.add(uid);
      });

      const minByCase = new Map();
      const minAscByCase = new Map();
      minuteRows.forEach((m) => {
        m.action_date = formatDateValue(m.action_date);
        if (!minByCase.has(m.case_id)) minByCase.set(m.case_id, []);
        minByCase.get(m.case_id).push(m);
        if (!minAscByCase.has(m.case_id)) minAscByCase.set(m.case_id, []);
        minAscByCase.get(m.case_id).unshift(m);
      });

      function resolveMysqlStage1Owner(caseObj) {
        const asc = minAscByCase.get(caseObj.id) || [];
        const m1 = asc.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
        if (m1 && m1.handler_id) return Number(m1.handler_id);
        if (caseObj.reported_by && mapelUserSet.has(Number(caseObj.reported_by))) {
          return Number(caseObj.reported_by);
        }
        return null;
      }

      const [activeMapelAll] = await pool.execute(
        "SELECT id, student_id, reported_by, mapel_count FROM violation_cases WHERE current_stage = 'GURU_MAPEL'"
      );
      const activeMapelMap = new Map();
      activeMapelAll.forEach((am) => {
        const oId = resolveMysqlStage1Owner(am);
        const key = Number(am.student_id) + ':' + (oId !== null ? oId : 'unassigned');
        activeMapelMap.set(key, (activeMapelMap.get(key) || 0) + Number(am.mapel_count || 0));
      });

      return rows.map((r) => {
        const mins = minByCase.get(r.id) || [];
        const minsAsc = minAscByCase.get(r.id) || [];
        const homeroomId = r.homeroom_teacher_id ? Number(r.homeroom_teacher_id) : null;
        const hasAnyMapelMinute = minsAsc.some((m) => m.stage === 'GURU_MAPEL');
        const reporterRoles = r.reported_by ? userRolesMap.get(Number(r.reported_by)) || [] : [];
        const directWaliSource =
          r.current_stage !== 'GURU_MAPEL' &&
          Number(r.mapel_count || 0) === 0 &&
          !hasAnyMapelMinute &&
          r.reported_by
            ? resolveDirectWaliKelasSource(reporterRoles, r.reported_by, homeroomId)
            : null;
        const directToWaliKelas = Boolean(directWaliSource);
        const stage1WithHandler = minsAsc.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
        const stage1OwnerId = directToWaliKelas ? null : resolveMysqlStage1Owner(r);
        const stage1OwnerName = stage1OwnerId
          ? userNameMap.get(stage1OwnerId) ||
            (stage1WithHandler && stage1WithHandler.handler_name) ||
            null
          : stage1WithHandler && stage1WithHandler.handler_name
          ? stage1WithHandler.handler_name
          : null;
        const mapelDelMin = mins.find((m) => m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS') || null;
        const waliDelMin = mins.find((m) => m.stage === 'WALI_KELAS' && m.escalated_to === 'GURU_BK') || null;
        const bkDelMin = mins.find((m) => m.stage === 'GURU_BK' && m.escalated_to === 'KEPALA_MADRASAH') || null;
        const ownerKey = Number(r.student_id) + ':' + (stage1OwnerId !== null ? stage1OwnerId : 'unassigned');
        return {
          ...r,
          homeroom_teacher_id: homeroomId,
          homeroom_teacher_name: r.homeroom_teacher_name || null,
          stage1_owner_id: stage1OwnerId,
          stage1_owner_name: stage1OwnerName,
          occurred_on: formatDateValue(r.occurred_on),
          student_mapel_active_count: activeMapelMap.get(ownerKey) || Number(r.mapel_count || 0),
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
          minutes: mins,
        };
      });
    },
    async createViolationCase({ student_id, severity, manual_criteria, catalog_id, description, occurred_on, semester, initial_stage, reported_by }) {
      const st = await this.findStudentById(student_id);
      if (!st) return null;
      const settings = await this.getSettings();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const [res] = await pool.execute(
        `INSERT INTO violation_cases (student_id, class_id, severity, manual_criteria, catalog_id, description, occurred_on, semester, reported_by, current_stage)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          st.id,
          st.class_id,
          severity,
          String(manual_criteria).trim(),
          catalog_id ? Number(catalog_id) : null,
          String(description || '').trim(),
          formatDateValue(occurred_on) || getTodayDateString(),
          sem,
          reported_by || null,
          initial_stage || 'GURU_MAPEL',
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM violation_cases WHERE id = ?', [res.insertId]);
      return rows[0];
    },
    async handleViolationCase(caseId, { action, summary, follow_up_plan, student_commitment, parent_present, final_decision, final_decision_note, user }) {
      const [rows] = await pool.execute(
        'SELECT vc.*, c.homeroom_teacher_id FROM violation_cases vc JOIN classes c ON c.id = vc.class_id WHERE vc.id = ?',
        [Number(caseId)]
      );
      const vc = rows[0];
      if (!vc || vc.current_stage === 'SELESAI') return null;

      const [caseMinutes] = await pool.execute(
        'SELECT id, stage, handler_id, escalated_to FROM coaching_minutes WHERE case_id = ? ORDER BY id ASC',
        [vc.id]
      );
      const userRoles = user && Array.isArray(user.roles) ? user.roles : [];

      const stage = vc.current_stage;
      let seq = 1;
      let escalatedTo = 'TIDAK';
      let nextStage = vc.current_stage;
      let nextMapel = vc.mapel_count;
      let nextWali = vc.walikelas_count;
      let nextBk = vc.bk_count;
      let nextDecision = vc.final_decision;
      let nextDecisionNote = vc.final_decision_note;
      let deciderId = vc.decided_by;
      let decidedAt = vc.decided_at;

      if (stage === 'GURU_MAPEL') {
        const [mapelRoleRows] = await pool.execute(
          "SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.code = 'GURU_MAPEL'"
        );
        const mapelUserSet = new Set(mapelRoleRows.map((r) => Number(r.user_id)));
        const stage1WithHandler = caseMinutes.find((m) => m.stage === 'GURU_MAPEL' && m.handler_id);
        const stage1OwnerId = stage1WithHandler && stage1WithHandler.handler_id
          ? Number(stage1WithHandler.handler_id)
          : vc.reported_by && mapelUserSet.has(Number(vc.reported_by))
          ? Number(vc.reported_by)
          : null;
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
        const [sameStudentCases] = await pool.execute(
          "SELECT id, reported_by, mapel_count FROM violation_cases WHERE student_id = ? AND current_stage = 'GURU_MAPEL'",
          [vc.student_id]
        );
        const [sameStudentMins] = await pool.execute(
          "SELECT cm.case_id, cm.handler_id FROM coaching_minutes cm JOIN violation_cases vc ON vc.id = cm.case_id WHERE vc.student_id = ? AND vc.current_stage = 'GURU_MAPEL' AND cm.stage = 'GURU_MAPEL' AND cm.handler_id IS NOT NULL ORDER BY cm.id ASC",
          [vc.student_id]
        );
        const firstHandlerByCase = new Map();
        sameStudentMins.forEach((m) => {
          if (!firstHandlerByCase.has(m.case_id)) firstHandlerByCase.set(m.case_id, Number(m.handler_id));
        });
        const activeStudentMapelBefore = sameStudentCases.reduce((sum, x) => {
          const xOwner = firstHandlerByCase.has(x.id)
            ? firstHandlerByCase.get(x.id)
            : x.reported_by && mapelUserSet.has(Number(x.reported_by))
            ? Number(x.reported_by)
            : null;
          if (effectiveOwnerId !== null ? xOwner === effectiveOwnerId : x.id === vc.id) {
            return sum + Number(x.mapel_count || 0);
          }
          return sum;
        }, 0);
        nextMapel += 1;
        seq = nextMapel;
        const reachedLimit = nextMapel >= 3 || activeStudentMapelBefore + 1 >= 3;
        if (action === 'SELESAI' && !reachedLimit) {
          nextStage = 'SELESAI';
          nextDecision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || reachedLimit) {
          nextStage = 'WALI_KELAS';
          escalatedTo = 'WALI_KELAS';
        }
      } else if (stage === 'WALI_KELAS') {
        const hasMapelDelegation = caseMinutes.some(
          (m) => m.stage === 'GURU_MAPEL' && m.escalated_to === 'WALI_KELAS'
        );
        let isDirectToWaliKelas = false;
        if (
          !hasMapelDelegation &&
          !caseMinutes.some((m) => m.stage === 'GURU_MAPEL') &&
          Number(vc.mapel_count || 0) === 0 &&
          vc.reported_by
        ) {
          const [repRoleRows] = await pool.execute(
            'SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?',
            [Number(vc.reported_by)]
          );
          const repRoles = repRoleRows.map((x) => x.code);
          const homeroomId = vc.homeroom_teacher_id ? Number(vc.homeroom_teacher_id) : null;
          isDirectToWaliKelas = Boolean(resolveDirectWaliKelasSource(repRoles, vc.reported_by, homeroomId));
        }
        if (!hasMapelDelegation && !isDirectToWaliKelas) {
          const err = new Error('Wali Kelas belum dapat menangani karena belum ada pelimpahan dari Guru Mapel.');
          err.statusCode = 403;
          throw err;
        }
        if (user && vc.homeroom_teacher_id && Number(vc.homeroom_teacher_id) !== Number(user.id)) {
          const err = new Error('Penanganan Tahap 2 hanya dapat dilakukan oleh Wali Kelas yang bertugas di kelas tersebut.');
          err.statusCode = 403;
          throw err;
        }
        nextWali += 1;
        seq = nextWali;
        if (action === 'SELESAI' && nextWali < 3) {
          nextStage = 'SELESAI';
          nextDecision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || nextWali >= 3) {
          nextStage = 'GURU_BK';
          escalatedTo = 'GURU_BK';
        }
      } else if (stage === 'GURU_BK') {
        if (!caseMinutes.some((m) => m.stage === 'WALI_KELAS' && m.escalated_to === 'GURU_BK')) {
          const err = new Error('Guru BK baru dapat menangani setelah ada pelimpahan dari Wali Kelas.');
          err.statusCode = 403;
          throw err;
        }
        nextBk += 1;
        seq = nextBk;
        if (action === 'SELESAI' && nextBk < 3) {
          nextStage = 'SELESAI';
          nextDecision = 'PEMBINAAN_LANJUT';
          escalatedTo = 'SELESAI';
        } else if (action === 'ESKALASI' || nextBk >= 3) {
          nextStage = 'KEPALA_MADRASAH';
          escalatedTo = 'KEPALA_MADRASAH';
        }
      } else if (stage === 'KEPALA_MADRASAH') {
        if (!caseMinutes.some((m) => m.stage === 'GURU_BK' && m.escalated_to === 'KEPALA_MADRASAH')) {
          const err = new Error('Kepala Madrasah baru dapat menangani setelah ada pelimpahan dari Guru BK.');
          err.statusCode = 403;
          throw err;
        }
        seq = 1;
        nextDecision = final_decision || 'PEMBINAAN_LANJUT';
        nextDecisionNote = String(final_decision_note || summary || '').trim();
        deciderId = user ? user.id : null;
        decidedAt = new Date();
        nextStage = 'SELESAI';
        escalatedTo = 'SELESAI';
      }

      const conn = await pool.getConnection();
      let insertedMinuteId = null;
      try {
        await conn.beginTransaction();
        await conn.execute(
          `UPDATE violation_cases SET
            current_stage = ?, mapel_count = ?, walikelas_count = ?, bk_count = ?,
            final_decision = ?, final_decision_note = ?, decided_by = ?, decided_at = ?
           WHERE id = ?`,
          [
            nextStage,
            nextMapel,
            nextWali,
            nextBk,
            nextDecision,
            nextDecisionNote,
            deciderId,
            decidedAt,
            vc.id,
          ]
        );
        const [cntRows] = await conn.execute('SELECT COUNT(*) AS total FROM coaching_minutes');
        const now = new Date();
        const nextNum = Number(cntRows[0].total || 0) + 1;
        const docNum =
          'BA-' +
          String(nextNum).padStart(3, '0') +
          '/Ma.12.03/PP.00.6/' +
          String(now.getMonth() + 1).padStart(2, '0') +
          '/' +
          now.getFullYear();

        const [mRes] = await conn.execute(
          `INSERT INTO coaching_minutes
            (case_id, document_number, stage, handling_sequence, action_date, handler_id, handler_name, summary, follow_up_plan, student_commitment, parent_present, escalated_to)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            vc.id,
            docNum,
            stage === 'SELESAI' ? 'KEPALA_MADRASAH' : stage,
            seq,
            getTodayDateString(),
            user ? user.id : null,
            user ? user.full_name : 'Petugas Pembinaan',
            String(summary).trim(),
            String(follow_up_plan || '').trim(),
            String(student_commitment || '').trim(),
            parent_present ? 1 : 0,
            escalatedTo,
          ]
        );
        insertedMinuteId = mRes.insertId;
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      const cases = await this.listViolationCases({});
      const [mRows] = await pool.execute('SELECT * FROM coaching_minutes WHERE id = ?', [insertedMinuteId]);
      const minute = { ...mRows[0], action_date: formatDateValue(mRows[0].action_date) };
      return {
        caseData: cases.find((c) => c.id === vc.id),
        minute,
      };
    },
    async deleteViolationCase(caseId) {
      const [res] = await pool.execute('DELETE FROM violation_cases WHERE id = ?', [Number(caseId)]);
      return res.affectedRows > 0;
    },
    async getMinuteById(minuteId) {
      const [mRows] = await pool.execute('SELECT * FROM coaching_minutes WHERE id = ? LIMIT 1', [Number(minuteId)]);
      if (!mRows[0]) return null;
      const minute = { ...mRows[0], action_date: formatDateValue(mRows[0].action_date) };
      const cases = await this.listViolationCases({});
      const caseData = cases.find((c) => c.id === minute.case_id);
      return { minute, caseData };
    },
    async listPositiveRecords({ studentId, aspect, semester } = {}) {
      const params = [];
      const conds = [];
      if (studentId) {
        conds.push('pr.student_id = ?');
        params.push(Number(studentId));
      }
      if (aspect) {
        conds.push('pr.aspect = ?');
        params.push(aspect);
      }
      if (semester === 'GANJIL' || semester === 'GENAP') {
        conds.push('pr.semester = ?');
        params.push(semester);
      }
      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [rows] = await pool.execute(
        `SELECT pr.*, s.full_name AS student_name, s.nis, s.class_id, c.name AS class_name, c.grade_level,
          COALESCE(u.full_name, 'Guru Madrasah') AS recorder_name
         FROM positive_records pr
         JOIN students s ON s.id = pr.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = pr.recorded_by
         ${where}
         ORDER BY pr.id DESC`,
        params
      );
      return rows.map((r) => ({ ...r, recorded_on: formatDateValue(r.recorded_on) }));
    },
    async createPositiveRecord({ student_id, aspect, manual_criteria, description, recorded_on, semester, recorded_by }) {
      const st = await this.findStudentById(student_id);
      if (!st) return null;
      const settings = await this.getSettings();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const [res] = await pool.execute(
        'INSERT INTO positive_records (student_id, aspect, manual_criteria, description, recorded_on, semester, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          st.id,
          aspect,
          String(manual_criteria).trim(),
          String(description || '').trim(),
          formatDateValue(recorded_on) || getTodayDateString(),
          sem,
          recorded_by || null,
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM positive_records WHERE id = ?', [res.insertId]);
      return { ...rows[0], recorded_on: formatDateValue(rows[0].recorded_on) };
    },
    async listAchievements({ studentId, level, semester } = {}) {
      const params = [];
      const conds = [];
      if (studentId) {
        conds.push('sa.student_id = ?');
        params.push(Number(studentId));
      }
      if (level) {
        conds.push('sa.level = ?');
        params.push(level);
      }
      if (semester === 'GANJIL' || semester === 'GENAP') {
        conds.push('sa.semester = ?');
        params.push(semester);
      }
      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [rows] = await pool.execute(
        `SELECT sa.*, s.full_name AS student_name, s.nis, s.class_id, c.name AS class_name, c.grade_level,
          COALESCE(u.full_name, 'Wali Kelas') AS recorder_name
         FROM student_achievements sa
         JOIN students s ON s.id = sa.student_id
         JOIN classes c ON c.id = s.class_id
         LEFT JOIN users u ON u.id = sa.recorded_by
         ${where}
         ORDER BY sa.id DESC`,
        params
      );
      return rows.map((r) => ({ ...r, achieved_on: formatDateValue(r.achieved_on) }));
    },
    async createAchievement({ student_id, title, level, rank_result, organizer, achieved_on, semester, certificate_note, recorded_by }) {
      const st = await this.findStudentById(student_id);
      if (!st) return null;
      const settings = await this.getSettings();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const [res] = await pool.execute(
        'INSERT INTO student_achievements (student_id, title, level, rank_result, organizer, achieved_on, semester, certificate_note, recorded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          st.id,
          String(title).trim(),
          level,
          String(rank_result).trim(),
          String(organizer || '').trim(),
          formatDateValue(achieved_on) || getTodayDateString(),
          sem,
          String(certificate_note || '').trim(),
          recorded_by || null,
        ]
      );
      const [rows] = await pool.execute('SELECT * FROM student_achievements WHERE id = ?', [res.insertId]);
      return { ...rows[0], achieved_on: formatDateValue(rows[0].achieved_on) };
    },
    async getDashboardSummary() {
      const settings = await this.getSettings();
      const [stuRows] = await pool.execute("SELECT COUNT(*) AS cnt FROM students WHERE status = 'AKTIF'");
      const [clsRows] = await pool.execute('SELECT COUNT(*) AS cnt FROM classes');
      const [achRows] = await pool.execute('SELECT COUNT(*) AS cnt FROM student_achievements');
      const [posRows] = await pool.execute('SELECT COUNT(*) AS cnt FROM positive_records');
      const today = getTodayDateString();
      const [attRows] = await pool.execute(
        'SELECT status, COUNT(*) AS cnt FROM attendance_records WHERE attendance_date = ? GROUP BY status',
        [today]
      );
      let totalAtt = 0;
      let presentAtt = 0;
      attRows.forEach((r) => {
        const c = Number(r.cnt || 0);
        totalAtt += c;
        if (r.status === 'HADIR') presentAtt += c;
      });
      const rateToday = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

      const [stageRows] = await pool.execute(
        'SELECT current_stage, COUNT(*) AS cnt FROM violation_cases GROUP BY current_stage'
      );
      const stageCounts = { GURU_MAPEL: 0, WALI_KELAS: 0, GURU_BK: 0, KEPALA_MADRASAH: 0, SELESAI: 0 };
      stageRows.forEach((r) => {
        stageCounts[r.current_stage] = Number(r.cnt || 0);
      });

      const trend = [];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date();
        dt.setDate(dt.getDate() - i);
        const dStr = formatDateValue(dt);
        const [dRows] = await pool.execute(
          'SELECT status, COUNT(*) AS cnt FROM attendance_records WHERE attendance_date = ? GROUP BY status',
          [dStr]
        );
        let hadir = 0;
        let izinSakit = 0;
        let alpa = 0;
        dRows.forEach((r) => {
          const c = Number(r.cnt || 0);
          if (r.status === 'HADIR') hadir += c;
          else if (r.status === 'IZIN' || r.status === 'SAKIT') izinSakit += c;
          else if (r.status === 'ALPA') alpa += c;
        });
        trend.push({ date: dStr, hadir, izin_sakit: izinSakit, alpa });
      }

      const activeCases = (await this.listViolationCases({})).filter((c) => c.current_stage !== 'SELESAI');

      return {
        dbMode: 'mysql',
        today,
        settings,
        kpis: {
          totalStudents: Number(stuRows[0].cnt || 0),
          totalClasses: Number(clsRows[0].cnt || 0),
          attendanceRateToday: rateToday,
          activeCasesCount: activeCases.length,
          achievementsCount: Number(achRows[0].cnt || 0),
          positiveCount: Number(posRows[0].cnt || 0),
        },
        stageCounts,
        attendanceTrend: trend,
        priorityQueue: activeCases.slice(0, 8),
      };
    },
    async listTeacherJournals({ userId, month, semester } = {}) {
      const params = [];
      const conds = [];
      if (userId !== undefined && userId !== null && userId !== '' && String(userId).toUpperCase() !== 'ALL') {
        const parsedUid = Number(userId);
        if (Number.isInteger(parsedUid) && parsedUid > 0) {
          conds.push('tj.user_id = ?');
          params.push(parsedUid);
        }
      }
      if (month && /^\d{4}-\d{2}$/.test(String(month).trim())) {
        const monthBounds = getMonthDateBounds(month);
        conds.push('tj.journal_date >= ? AND tj.journal_date <= ?');
        params.push(monthBounds.start, monthBounds.end);
      }
      if (semester === 'GANJIL' || semester === 'GENAP') {
        conds.push('tj.semester = ?');
        params.push(semester);
      }
      const whereClause = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const [jRows] = await pool.execute(
        `SELECT tj.*, u.full_name AS teacher_name, u.nip AS teacher_nip
         FROM teacher_journals tj
         JOIN users u ON u.id = tj.user_id
         ${whereClause}
         ORDER BY tj.journal_date ASC, u.full_name ASC`,
        params
      );
      if (!jRows.length) return [];
      const ids = jRows.map((j) => Number(j.id));
      const placeholders = ids.map(() => '?').join(',');
      const [sRows] = await pool.execute(
        `SELECT * FROM teacher_journal_slots WHERE journal_id IN (${placeholders}) ORDER BY slot_number ASC`,
        ids
      );
      const userIds = Array.from(new Set(jRows.map((j) => Number(j.user_id))));
      const userPh = userIds.map(() => '?').join(',');
      const [urRows] = await pool.execute(
        `SELECT ur.user_id, r.code
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id IN (${userPh})`,
        userIds
      );
      const userRoleMap = new Map();
      urRows.forEach((ur) => {
        const uid = Number(ur.user_id);
        if (!userRoleMap.has(uid)) userRoleMap.set(uid, []);
        userRoleMap.get(uid).push(ur.code);
      });
      const slotMap = new Map();
      sRows.forEach((s) => {
        const jid = Number(s.journal_id);
        if (!slotMap.has(jid)) slotMap.set(jid, new Map());
        slotMap.get(jid).set(Number(s.slot_number), s);
      });
      return jRows.map((j) => {
        const jSlots = slotMap.get(Number(j.id)) || new Map();
        const normalizedSlots = [];
        for (let i = 1; i <= 12; i++) {
          const found = jSlots.get(i);
          normalizedSlots.push({
            slot_number: i,
            activity_category: found ? found.activity_category || '' : '',
            activity_detail: found ? found.activity_detail || '' : '',
            target_info: found ? found.target_info || '' : '',
          });
        }
        return {
          ...j,
          teacher_roles: userRoleMap.get(Number(j.user_id)) || [],
          journal_date: formatDateValue(j.journal_date),
          slots: normalizedSlots,
        };
      });
    },
    async getTeacherJournalByDate({ userId, date }) {
      const targetDate = formatDateValue(date);
      if (!targetDate) return null;
      const [jRows] = await pool.execute(
        `SELECT tj.*, u.full_name AS teacher_name, u.nip AS teacher_nip
         FROM teacher_journals tj
         JOIN users u ON u.id = tj.user_id
         WHERE tj.user_id = ? AND tj.journal_date = ?
         LIMIT 1`,
        [Number(userId), targetDate]
      );
      if (!jRows[0]) return null;
      const j = jRows[0];
      const [sRows] = await pool.execute(
        'SELECT * FROM teacher_journal_slots WHERE journal_id = ? ORDER BY slot_number ASC',
        [j.id]
      );
      const slotMap = new Map(sRows.map((s) => [Number(s.slot_number), s]));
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
        journal_date: formatDateValue(j.journal_date),
        slots: normalizedSlots,
      };
    },
    async saveTeacherJournal({ userId, date, semester, summaryNote, slots }) {
      const targetDate = formatDateValue(date);
      const settings = await this.getSettings();
      const rawSem = String(semester || settings.active_semester || 'GANJIL').trim().toUpperCase();
      const sem = rawSem === 'GENAP' ? 'GENAP' : 'GANJIL';
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          `INSERT INTO teacher_journals (user_id, journal_date, semester, summary_note)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE semester = VALUES(semester), summary_note = VALUES(summary_note), updated_at = CURRENT_TIMESTAMP`,
          [Number(userId), targetDate, sem, String(summaryNote || '').trim()]
        );
        const [jRows] = await conn.execute(
          'SELECT id FROM teacher_journals WHERE user_id = ? AND journal_date = ? LIMIT 1',
          [Number(userId), targetDate]
        );
        const journalId = jRows[0].id;
        await conn.execute('DELETE FROM teacher_journal_slots WHERE journal_id = ?', [journalId]);
        const slotList = Array.isArray(slots) ? slots : [];
        for (let i = 1; i <= 12; i++) {
          const item = slotList.find((x) => Number(x.slot_number) === i) || {};
          await conn.execute(
            `INSERT INTO teacher_journal_slots (journal_id, slot_number, activity_category, activity_detail, target_info)
             VALUES (?, ?, ?, ?, ?)`,
            [
              journalId,
              i,
              String(item.activity_category || '').trim().slice(0, 60),
              String(item.activity_detail || '').trim().slice(0, 500),
              String(item.target_info || '').trim().slice(0, 160),
            ]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return this.getTeacherJournalByDate({ userId, date: targetDate });
    },
    async deleteTeacherJournal({ id, userId }) {
      const [res] = await pool.execute('DELETE FROM teacher_journals WHERE id = ? AND user_id = ?', [
        Number(id),
        Number(userId),
      ]);
      return res.affectedRows > 0;
    },
    async listJournalCategories() {
      const [rows] = await pool.execute(
        'SELECT * FROM journal_activity_categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
      );
      return rows;
    },
    async createJournalCategory({ code, label, is_teaching }) {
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
      const [existing] = await pool.execute('SELECT code FROM journal_activity_categories');
      const existingCodes = new Set(existing.map((r) => String(r.code || '').toUpperCase()));
      if (!code && existingCodes.has(cleanCode)) {
        let suffix = 2;
        while (existingCodes.has(cleanCode + '_' + suffix)) suffix++;
        cleanCode = (cleanCode + '_' + suffix).slice(0, 60);
      }
      const [maxRows] = await pool.execute('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM journal_activity_categories');
      const nextOrder = Number((maxRows[0] && maxRows[0].max_order) || 0) + 1;
      const [res] = await pool.execute(
        'INSERT INTO journal_activity_categories (code, label, is_teaching, sort_order, is_active) VALUES (?, ?, ?, ?, 1)',
        [cleanCode, cleanLabel, is_teaching ? 1 : 0, nextOrder]
      );
      const [rows] = await pool.execute('SELECT * FROM journal_activity_categories WHERE id = ?', [res.insertId]);
      return rows[0];
    },
    async updateJournalCategory(id, { label, is_teaching }) {
      const targetId = Number(id);
      const [existingRows] = await pool.execute('SELECT * FROM journal_activity_categories WHERE id = ?', [targetId]);
      if (!existingRows[0]) return null;
      const cur = existingRows[0];
      const nextLabel = label !== undefined ? String(label).trim().slice(0, 120) : cur.label;
      const nextTeaching = is_teaching !== undefined ? (is_teaching ? 1 : 0) : Number(cur.is_teaching || 0);
      await pool.execute(
        'UPDATE journal_activity_categories SET label = ?, is_teaching = ? WHERE id = ?',
        [nextLabel, nextTeaching, targetId]
      );
      const [rows] = await pool.execute('SELECT * FROM journal_activity_categories WHERE id = ?', [targetId]);
      return rows[0];
    },
    async deleteJournalCategory(id) {
      const [res] = await pool.execute('DELETE FROM journal_activity_categories WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },
  };
}

module.exports = {
  createMysqlAdapter,
};
