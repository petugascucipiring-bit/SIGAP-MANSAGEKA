'use strict';

const DAY_NAMES = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];

function getWibTodayDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getDayIndexFromDate(dateStr) {
  const s = String(dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const parts = s.split('-').map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (
    dt.getUTCFullYear() !== parts[0] ||
    dt.getUTCMonth() !== parts[1] - 1 ||
    dt.getUTCDate() !== parts[2]
  ) {
    return null;
  }
  return dt.getUTCDay();
}

function getDayNameFromDate(dateStr) {
  const idx = getDayIndexFromDate(dateStr);
  if (idx === null) return null;
  return DAY_NAMES[idx] || null;
}

function doesDateMatchScheduleDay(dateStr, scheduleDay) {
  const dayIdx = getDayIndexFromDate(dateStr);
  if (dayIdx === null) {
    return { valid: false, dayName: null, reason: 'Format tanggal tidak valid.' };
  }
  const dayName = DAY_NAMES[dayIdx];
  const target = String(scheduleDay || 'FLEKSIBEL').trim().toUpperCase();

  if (dayIdx === 0) {
    return {
      valid: false,
      dayName,
      reason: 'Hari Minggu bukan hari belajar efektif madrasah.',
    };
  }
  if (target === 'FLEKSIBEL') {
    return { valid: true, dayName, reason: '' };
  }
  if (dayName !== target) {
    return {
      valid: false,
      dayName,
      reason:
        'Jadwal mengajar terdaftar pada hari ' +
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

module.exports = {
  DAY_NAMES,
  getWibTodayDateString,
  getDayIndexFromDate,
  getDayNameFromDate,
  doesDateMatchScheduleDay,
};
