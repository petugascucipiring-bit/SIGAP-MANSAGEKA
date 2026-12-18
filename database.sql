-- =============================================================================
-- SIGAP MANSAGEKA - Skema Database MySQL Lengkap (Tahap 1)
-- Sistem Informasi Grade, Absensi, dan Pembinaan Berjenjang
-- MAN 1 Gunungkidul
-- =============================================================================

CREATE DATABASE IF NOT EXISTS sigap_mansageka
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sigap_mansageka;

-- 1. PENGATURAN APLIKASI
CREATE TABLE IF NOT EXISTS app_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_name VARCHAR(160) NOT NULL DEFAULT 'MAN 1 Gunungkidul',
  school_address VARCHAR(255) NOT NULL DEFAULT 'Jl. Sunan Ampel 68 Trimulyo II Kepek Wonosari Gunungkidul DIY 55813',
  app_name VARCHAR(100) NOT NULL DEFAULT 'SIGAP MANSAGEKA',
  active_academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  active_semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  headmaster_name VARCHAR(120) NOT NULL DEFAULT '',
  headmaster_nip VARCHAR(40) NOT NULL DEFAULT '',
  kakemenag_name VARCHAR(120) NOT NULL DEFAULT '',
  kakemenag_nip VARCHAR(40) NOT NULL DEFAULT '',
  weight_tugas DECIMAL(5,2) NOT NULL DEFAULT 30.00,
  weight_uh DECIMAL(5,2) NOT NULL DEFAULT 30.00,
  weight_uts DECIMAL(5,2) NOT NULL DEFAULT 20.00,
  weight_uas DECIMAL(5,2) NOT NULL DEFAULT 20.00,
  logo_kemenag MEDIUMTEXT NULL,
  logo_madrasah MEDIUMTEXT NULL,
  favicon_data MEDIUMTEXT NULL,
  logos_updated_at VARCHAR(32) NOT NULL DEFAULT '',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. PENGGUNA (GTK & ADMINISTRATOR)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  nip VARCHAR(40) NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(120) NULL,
  phone VARCHAR(32) NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. MASTER ROLE & RELASI MULTI-ROLE PENGGUNA
CREATE TABLE IF NOT EXISTS roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code ENUM(
    'ADMIN',
    'GURU_MAPEL',
    'WALI_KELAS',
    'GURU_BK',
    'KEPALA_MADRASAH'
  ) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_role (user_id, role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id)
    REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. MASTER KELAS (ROMBONGAN BELAJAR KURIKULUM MERDEKA) & PENUGASAN KELAS GURU MAPEL / BK
CREATE TABLE IF NOT EXISTS classes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(32) NOT NULL UNIQUE,
  grade_level ENUM('X', 'XI', 'XII') NOT NULL,
  major_program VARCHAR(64) NOT NULL DEFAULT 'Fase E · Umum (Kurikulum Merdeka)',
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  homeroom_teacher_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_classes_homeroom FOREIGN KEY (homeroom_teacher_id)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_class_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  class_id INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_class (user_id, class_id),
  CONSTRAINT fk_uca_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_uca_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4B. MASTER MATA PELAJARAN (HARUS SEBELUM user_subject_assignments)
CREATE TABLE IF NOT EXISTS subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  subject_group VARCHAR(64) NOT NULL DEFAULT 'Umum',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_subject_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  subject_id INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_user_subject (user_id, subject_id),
  CONSTRAINT fk_usa_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_usa_subject FOREIGN KEY (subject_id)
    REFERENCES subjects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. MASTER SISWA (TERMASUK STATUS PINDAH & ALUMNI)
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nis VARCHAR(32) NOT NULL UNIQUE,
  nisn VARCHAR(32) NULL,
  full_name VARCHAR(120) NOT NULL,
  gender ENUM('L', 'P') NOT NULL DEFAULT 'L',
  class_id INT NOT NULL,
  entry_year YEAR NULL,
  graduation_year YEAR NULL,
  parent_name VARCHAR(120) NOT NULL DEFAULT '',
  parent_phone VARCHAR(32) NOT NULL DEFAULT '',
  address VARCHAR(255) NOT NULL DEFAULT '',
  status ENUM('AKTIF', 'PINDAH', 'ALUMNI') NOT NULL DEFAULT 'AKTIF',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_class_status (class_id, status),
  CONSTRAINT fk_students_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. RIWAYAT KENAIKAN KELAS, PINDAH KELAS & KELULUSAN ALUMNI
CREATE TABLE IF NOT EXISTS student_class_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  from_class_id INT NULL,
  to_class_id INT NULL,
  academic_year VARCHAR(20) NOT NULL,
  movement_type ENUM('MASUK', 'NAIK_KELAS', 'PINDAH_KELAS', 'LULUS_ALUMNI', 'PINDAH_KELUAR') NOT NULL,
  notes VARCHAR(255) NOT NULL DEFAULT '',
  processed_by INT NULL,
  processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sch_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sch_from_class FOREIGN KEY (from_class_id)
    REFERENCES classes(id) ON DELETE SET NULL,
  CONSTRAINT fk_sch_to_class FOREIGN KEY (to_class_id)
    REFERENCES classes(id) ON DELETE SET NULL,
  CONSTRAINT fk_sch_user FOREIGN KEY (processed_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. PENUGASAN MAPEL & JADWAL FLEKSIBEL GURU
CREATE TABLE IF NOT EXISTS teaching_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  teacher_id INT NOT NULL,
  subject_id INT NOT NULL,
  class_id INT NOT NULL,
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  day_of_week ENUM('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'FLEKSIBEL') NOT NULL DEFAULT 'FLEKSIBEL',
  start_time TIME NULL,
  end_time TIME NULL,
  is_flexible TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_teaching_slot (teacher_id, subject_id, class_id, academic_year, semester),
  CONSTRAINT fk_ta_teacher FOREIGN KEY (teacher_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_subject FOREIGN KEY (subject_id)
    REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. SESI PERTEMUAN GURU MAPEL (NOMOR PERTEMUAN OTOMATIS 1, 2, 3, ... PER SEMESTER AKTIF)
CREATE TABLE IF NOT EXISTS subject_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  meeting_number INT NOT NULL,
  session_date DATE NOT NULL,
  topic VARCHAR(255) NOT NULL DEFAULT '',
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_assignment_sem_meeting (assignment_id, academic_year, semester, meeting_number),
  CONSTRAINT fk_ss_assignment FOREIGN KEY (assignment_id)
    REFERENCES teaching_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ss_user FOREIGN KEY (created_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. ABSENSI SISWA (WALI KELAS SENIN-JUMAT & GURU MAPEL PER PERTEMUAN)
CREATE TABLE IF NOT EXISTS attendance_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  class_id INT NOT NULL,
  attendance_scope ENUM('WALI_KELAS', 'GURU_MAPEL') NOT NULL,
  session_id INT NULL,
  session_key INT AS (COALESCE(session_id, 0)) STORED,
  attendance_date DATE NOT NULL,
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  status ENUM('HADIR', 'IZIN', 'SAKIT', 'ALPA') NOT NULL DEFAULT 'HADIR',
  keterangan VARCHAR(255) NOT NULL DEFAULT '',
  recorded_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_att_slot (student_id, attendance_scope, attendance_date, session_key),
  INDEX idx_att_rekap (class_id, academic_year, semester, attendance_date),
  CONSTRAINT fk_att_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_session FOREIGN KEY (session_id)
    REFERENCES subject_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_user FOREIGN KEY (recorded_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. ENTRY NILAI (10 TUGAS + KETERANGAN, 4 UH, UTS, UAS)
CREATE TABLE IF NOT EXISTS student_grades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT NOT NULL,
  class_id INT NOT NULL,
  teacher_id INT NULL,
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026/2027',
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  tugas_1 DECIMAL(5,2) NULL,
  ket_tugas_1 VARCHAR(160) NULL,
  tugas_2 DECIMAL(5,2) NULL,
  ket_tugas_2 VARCHAR(160) NULL,
  tugas_3 DECIMAL(5,2) NULL,
  ket_tugas_3 VARCHAR(160) NULL,
  tugas_4 DECIMAL(5,2) NULL,
  ket_tugas_4 VARCHAR(160) NULL,
  tugas_5 DECIMAL(5,2) NULL,
  ket_tugas_5 VARCHAR(160) NULL,
  tugas_6 DECIMAL(5,2) NULL,
  ket_tugas_6 VARCHAR(160) NULL,
  tugas_7 DECIMAL(5,2) NULL,
  ket_tugas_7 VARCHAR(160) NULL,
  tugas_8 DECIMAL(5,2) NULL,
  ket_tugas_8 VARCHAR(160) NULL,
  tugas_9 DECIMAL(5,2) NULL,
  ket_tugas_9 VARCHAR(160) NULL,
  tugas_10 DECIMAL(5,2) NULL,
  ket_tugas_10 VARCHAR(160) NULL,
  uh_1 DECIMAL(5,2) NULL,
  uh_2 DECIMAL(5,2) NULL,
  uh_3 DECIMAL(5,2) NULL,
  uh_4 DECIMAL(5,2) NULL,
  uts DECIMAL(5,2) NULL,
  uas DECIMAL(5,2) NULL,
  nilai_akhir DECIMAL(5,2) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_grade_entry (student_id, subject_id, academic_year, semester),
  CONSTRAINT fk_sg_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sg_subject FOREIGN KEY (subject_id)
    REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_sg_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_sg_teacher FOREIGN KEY (teacher_id)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11B. PEMBOBOTAN NILAI KUSTOM PER MAPEL/KELAS/SEMESTER (OLEH GURU MAPEL)
CREATE TABLE IF NOT EXISTS grade_weight_overrides (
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
  CONSTRAINT fk_gwo_subject FOREIGN KEY (subject_id)
    REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_gwo_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_gwo_user FOREIGN KEY (updated_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. KATALOG MASTER BK (REFERENSI PELANGGARAN & CATATAN POSITIF)
CREATE TABLE IF NOT EXISTS bk_catalog (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(24) NOT NULL UNIQUE,
  category ENUM('PELANGGARAN', 'POSITIF') NOT NULL,
  severity ENUM('RINGAN', 'SEDANG', 'BERAT', 'POSITIF') NOT NULL,
  aspect VARCHAR(64) NULL,
  title VARCHAR(200) NOT NULL,
  default_points INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. KASUS PELANGGARAN & ALUR ESKALASI BERJENJANG
-- Guru Mapel (maks 3x) -> Wali Kelas (maks 3x) -> Guru BK (maks 3x) -> Kepala Madrasah
CREATE TABLE IF NOT EXISTS violation_cases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  class_id INT NOT NULL,
  severity ENUM('RINGAN', 'SEDANG', 'BERAT') NOT NULL,
  manual_criteria VARCHAR(255) NOT NULL,
  catalog_id INT NULL,
  description TEXT NULL,
  occurred_on DATE NOT NULL,
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  reported_by INT NULL,
  current_stage ENUM('GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH', 'SELESAI') NOT NULL DEFAULT 'GURU_MAPEL',
  mapel_count TINYINT NOT NULL DEFAULT 0,
  walikelas_count TINYINT NOT NULL DEFAULT 0,
  bk_count TINYINT NOT NULL DEFAULT 0,
  final_decision ENUM(
    'BELUM_ADA',
    'PEMBINAAN_LANJUT',
    'SKORSING',
    'PENGEMBALIAN_SEMENTARA',
    'MUTASI',
    'DIKELUARKAN'
  ) NOT NULL DEFAULT 'BELUM_ADA',
  final_decision_note TEXT NULL,
  decided_by INT NULL,
  decided_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vc_stage (current_stage, severity),
  CONSTRAINT fk_vc_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_vc_class FOREIGN KEY (class_id)
    REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_vc_catalog FOREIGN KEY (catalog_id)
    REFERENCES bk_catalog(id) ON DELETE SET NULL,
  CONSTRAINT fk_vc_reporter FOREIGN KEY (reported_by)
    REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_vc_decider FOREIGN KEY (decided_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. BERITA ACARA PENANGANAN PEMBINAAN (DIHASILKAN SETIAP PENANGANAN)
CREATE TABLE IF NOT EXISTS coaching_minutes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  case_id INT NOT NULL,
  document_number VARCHAR(80) NOT NULL UNIQUE,
  stage ENUM('GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH') NOT NULL,
  handling_sequence TINYINT NOT NULL DEFAULT 1,
  action_date DATE NOT NULL,
  handler_id INT NULL,
  handler_name VARCHAR(120) NOT NULL,
  summary TEXT NOT NULL,
  follow_up_plan TEXT NULL,
  student_commitment TEXT NULL,
  parent_present TINYINT(1) NOT NULL DEFAULT 0,
  escalated_to ENUM('TIDAK', 'WALI_KELAS', 'GURU_BK', 'KEPALA_MADRASAH', 'SELESAI') NOT NULL DEFAULT 'TIDAK',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cm_case FOREIGN KEY (case_id)
    REFERENCES violation_cases(id) ON DELETE CASCADE,
  CONSTRAINT fk_cm_handler FOREIGN KEY (handler_id)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. CATATAN POSITIF (SOSIAL, ORGANISASI, KERAJINAN, KETERTIBAN)
CREATE TABLE IF NOT EXISTS positive_records (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  aspect ENUM('SOSIAL', 'ORGANISASI', 'KERAJINAN', 'KETERTIBAN') NOT NULL,
  manual_criteria VARCHAR(255) NOT NULL,
  description TEXT NULL,
  recorded_on DATE NOT NULL,
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  recorded_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pr_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_pr_user FOREIGN KEY (recorded_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. PRESTASI SISWA (SEKOLAH S.D. INTERNASIONAL - KHUSUS INPUT WALI KELAS)
CREATE TABLE IF NOT EXISTS student_achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  level ENUM('SEKOLAH', 'KECAMATAN', 'KABUPATEN', 'PROVINSI', 'NASIONAL', 'INTERNASIONAL') NOT NULL,
  rank_result VARCHAR(80) NOT NULL,
  organizer VARCHAR(160) NULL,
  achieved_on DATE NOT NULL,
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  certificate_note TEXT NULL,
  recorded_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sa_student FOREIGN KEY (student_id)
    REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_user FOREIGN KEY (recorded_by)
    REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. JURNAL HARIAN GURU (SENIN-JUMAT, 10 JAM PELAJARAN + 2 JAM TAMBAHAN)
CREATE TABLE IF NOT EXISTS teacher_journals (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  journal_date DATE NOT NULL,
  semester ENUM('GANJIL', 'GENAP') NOT NULL DEFAULT 'GANJIL',
  summary_note TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_tj_user_date (user_id, journal_date),
  INDEX idx_tj_date (journal_date),
  CONSTRAINT fk_tj_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teacher_journal_slots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  journal_id INT NOT NULL,
  slot_number TINYINT NOT NULL,
  activity_category VARCHAR(60) NOT NULL DEFAULT '',
  activity_detail VARCHAR(500) NOT NULL DEFAULT '',
  target_info VARCHAR(160) NOT NULL DEFAULT '',
  UNIQUE KEY uniq_tjs_slot (journal_id, slot_number),
  CONSTRAINT fk_tjs_journal FOREIGN KEY (journal_id)
    REFERENCES teacher_journals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. MASTER JENIS KEGIATAN JURNAL HARIAN GURU / KEPALA MADRASAH (DIKELOLA ADMIN)
CREATE TABLE IF NOT EXISTS journal_activity_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(60) NOT NULL UNIQUE,
  label VARCHAR(120) NOT NULL,
  is_teaching TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- DATA AWAL NON-KREDENSIAL (ROLE, PENGATURAN, MAPEL, KATALOG BK)
-- =============================================================================

INSERT IGNORE INTO app_settings (id, school_name, app_name, active_academic_year, active_semester)
VALUES (1, 'MAN 1 Gunungkidul', 'SIGAP MANSAGEKA', '2026/2027', 'GANJIL');

INSERT IGNORE INTO roles (code, name) VALUES
  ('ADMIN', 'Administrator'),
  ('GURU_MAPEL', 'Guru Mata Pelajaran'),
  ('WALI_KELAS', 'Wali Kelas'),
  ('GURU_BK', 'Guru Bimbingan Konseling (BK)'),
  ('KEPALA_MADRASAH', 'Kepala Madrasah');

-- Daftar mata pelajaran tidak diisi secara default; silakan tambahkan manual melalui menu Mapel & Jadwal.

INSERT IGNORE INTO bk_catalog (code, category, severity, aspect, title, default_points) VALUES
  ('BK-R01', 'PELANGGARAN', 'RINGAN', 'Ketertiban', 'Terlambat masuk kelas atau apel pagi', 5),
  ('BK-R02', 'PELANGGARAN', 'RINGAN', 'Ketertiban', 'Atribut seragam madrasah tidak lengkap', 5),
  ('BK-S01', 'PELANGGARAN', 'SEDANG', 'Kerajinan', 'Tidak mengikuti KBM / keluar kelas tanpa izin', 15),
  ('BK-S02', 'PELANGGARAN', 'SEDANG', 'Ketertiban', 'Menggunakan gawai saat pembelajaran tanpa izin guru', 15),
  ('BK-B01', 'PELANGGARAN', 'BERAT', 'Sosial', 'Perundungan, perkelahian, atau perusakan sarana madrasah', 40),
  ('BK-P01', 'POSITIF', 'POSITIF', 'SOSIAL', 'Membantu sesama siswa / bakti sosial madrasah', 10),
  ('BK-P02', 'POSITIF', 'POSITIF', 'ORGANISASI', 'Aktif kepengurusan OSIM / Pramuka / Rohis', 10),
  ('BK-P03', 'POSITIF', 'POSITIF', 'KERAJINAN', 'Kehadiran penuh dan penyelesaian tugas tepat waktu', 10),
  ('BK-P04', 'POSITIF', 'POSITIF', 'KETERTIBAN', 'Menjaga ketertiban shalat berjamaah dan lingkungan kelas', 10);

INSERT IGNORE INTO journal_activity_categories (code, label, is_teaching, sort_order) VALUES
  ('MENGAJAR', 'Mengajar di Kelas', 1, 1),
  ('DINAS_LUAR', 'Dinas Luar', 0, 2),
  ('ADMINISTRASI', 'Administrasi Persiapan Mengajar', 0, 3),
  ('PENDAMPINGAN', 'Pendampingan & Pembinaan Siswa', 0, 4),
  ('EKSTRAKURIKULER', 'Pembina Ekstrakurikuler', 0, 5),
  ('RAPAT_KERJA', 'Rapat Kerja', 0, 6),
  ('KEPANITIAAN', 'Kegiatan Kepanitiaan', 0, 7),
  ('KOORDINASI', 'Koordinasi', 0, 8),
  ('PENGEMBANGAN_DIRI', 'Pengembangan Diri', 0, 9),
  ('LAINNYA', 'Aktivitas Kedinasan Lainnya', 0, 10);

INSERT IGNORE INTO classes (name, grade_level, major_program, academic_year) VALUES
  ('X-A', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('X-B', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('X-C', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('X-D', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('X-E', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('X-F', 'X', 'Fase E · Umum (Kurikulum Merdeka)', '2026/2027'),
  ('XI-A', 'XI', 'Fase F · Pilihan Saintek (MIPA)', '2026/2027'),
  ('XI-B', 'XI', 'Fase F · Pilihan Saintek (MIPA)', '2026/2027'),
  ('XI-C', 'XI', 'Fase F · Pilihan Soshum (IPS)', '2026/2027'),
  ('XI-D', 'XI', 'Fase F · Pilihan Soshum (IPS)', '2026/2027'),
  ('XI-E', 'XI', 'Fase F · Pilihan Bahasa & Humaniora', '2026/2027'),
  ('XI-F', 'XI', 'Fase F · Pilihan Keagamaan', '2026/2027'),
  ('XII-A', 'XII', 'Fase F · Pilihan Saintek (MIPA)', '2026/2027'),
  ('XII-B', 'XII', 'Fase F · Pilihan Saintek (MIPA)', '2026/2027'),
  ('XII-C', 'XII', 'Fase F · Pilihan Soshum (IPS)', '2026/2027'),
  ('XII-D', 'XII', 'Fase F · Pilihan Soshum (IPS)', '2026/2027'),
  ('XII-E', 'XII', 'Fase F · Pilihan Bahasa & Humaniora', '2026/2027'),
  ('XII-F', 'XII', 'Fase F · Pilihan Keagamaan', '2026/2027');
