'use strict';

function normalizePositiveIdList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  list.forEach(function (v) {
    const n = Number(v);
    if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  });
  return out;
}

/**
 * Resolves authoritative class & subject access scope for the signed-in user.
 * - ADMIN & KEPALA_MADRASAH: full access to all classes.
 * - GURU_MAPEL: classes taught in teaching_assignments (fallback to assigned_class_ids if no schedule rows yet).
 * - WALI_KELAS: homeroom classes + classes taught in teaching_assignments.
 * - GURU_BK: assigned_class_ids + any classes in teaching_assignments (if any).
 */
async function resolveUserClassScope(db, user) {
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  const isFullAccess = roles.includes('ADMIN') || roles.includes('KEPALA_MADRASAH');
  if (isFullAccess) {
    return {
      all: true,
      roles,
      classIds: null,
      homeroomClassIds: new Set(),
      taughtClassIds: new Set(),
      bkClassIds: new Set(),
      gradeRecapClassIds: null,
      teachingList: [],
      assignedSubjectIds: new Set(),
    };
  }

  const uid = Number(user && user.id);
  const assignedClassIds = normalizePositiveIdList(user && user.assigned_class_ids);
  const assignedSubjectIds = new Set(normalizePositiveIdList(user && user.assigned_subject_ids));

  const needsTeaching =
    roles.includes('GURU_MAPEL') || roles.includes('WALI_KELAS') || roles.includes('GURU_BK');
  const needsHomeroom = roles.includes('WALI_KELAS');

  const [teachingList, classList] = await Promise.all([
    needsTeaching && Number.isInteger(uid) && uid > 0
      ? db.listTeachingAssignments({ teacherId: uid })
      : Promise.resolve([]),
    needsHomeroom && Number.isInteger(uid) && uid > 0
      ? db.listClasses()
      : Promise.resolve([]),
  ]);

  const classIds = new Set();
  const homeroomClassIds = new Set();
  const taughtClassIds = new Set();
  const bkClassIds = new Set();
  const gradeRecapClassIds = new Set();

  if (roles.includes('GURU_MAPEL')) {
    if (teachingList.length > 0) {
      teachingList.forEach(function (a) {
        const cid = Number(a.class_id);
        if (Number.isInteger(cid) && cid > 0) {
          taughtClassIds.add(cid);
          gradeRecapClassIds.add(cid);
          classIds.add(cid);
        }
      });
    } else if (!roles.includes('GURU_BK')) {
      assignedClassIds.forEach(function (cid) {
        taughtClassIds.add(cid);
        gradeRecapClassIds.add(cid);
        classIds.add(cid);
      });
    }
  }

  if (roles.includes('WALI_KELAS')) {
    classList.forEach(function (c) {
      if (Number(c.homeroom_teacher_id) === uid) {
        const cid = Number(c.id);
        if (Number.isInteger(cid) && cid > 0) {
          homeroomClassIds.add(cid);
          gradeRecapClassIds.add(cid);
          classIds.add(cid);
        }
      }
    });
    teachingList.forEach(function (a) {
      const cid = Number(a.class_id);
      if (Number.isInteger(cid) && cid > 0) {
        taughtClassIds.add(cid);
        gradeRecapClassIds.add(cid);
        classIds.add(cid);
      }
    });
  }

  if (roles.includes('GURU_BK')) {
    assignedClassIds.forEach(function (cid) {
      bkClassIds.add(cid);
      classIds.add(cid);
    });
    teachingList.forEach(function (a) {
      const cid = Number(a.class_id);
      if (Number.isInteger(cid) && cid > 0) {
        bkClassIds.add(cid);
        classIds.add(cid);
      }
    });
  }

  return {
    all: false,
    roles,
    classIds,
    homeroomClassIds,
    taughtClassIds,
    bkClassIds,
    gradeRecapClassIds,
    teachingList,
    assignedSubjectIds,
  };
}

/**
 * Checks whether a user may access subject grade sheet / subject grade recap for (subjectId, classId).
 * - ADMIN: always allowed.
 * - WALI_KELAS: allowed for all subjects in their homeroom classes, and taught classes/subjects.
 * - GURU_MAPEL: allowed for classes they teach (and if teaching schedules exist, the subjects they teach in that class).
 * - GURU_BK (without GURU_MAPEL/WALI_KELAS): denied (cannot view subject grade recap or input grades).
 */
function evaluateSubjectGradeReadAccess(scope, user, subjectId, classId) {
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  if (roles.includes('ADMIN')) {
    return { allowed: true, reason: '' };
  }
  const hasMapelOrWali = roles.includes('GURU_MAPEL') || roles.includes('WALI_KELAS');
  if (!hasMapelOrWali) {
    return {
      allowed: false,
      reason: 'Guru BK tidak mengajar mata pelajaran sehingga tidak dapat mengakses nilai atau rekap nilai mapel.',
    };
  }

  const cid = Number(classId);
  const sid = Number(subjectId);

  if (scope.homeroomClassIds && scope.homeroomClassIds.has(cid)) {
    return { allowed: true, reason: '' };
  }

  if (!scope.gradeRecapClassIds || !scope.gradeRecapClassIds.has(cid)) {
    return {
      allowed: false,
      reason: roles.includes('WALI_KELAS')
        ? 'Wali Kelas hanya dapat melihat rekap nilai mapel untuk kelas perwalian atau kelas yang diajar.'
        : 'Guru Mapel hanya dapat melihat rekap nilai mapel untuk kelas yang diajar.',
    };
  }

  const teachingInClass = (scope.teachingList || []).filter((a) => Number(a.class_id) === cid);
  if (teachingInClass.length > 0) {
    const matchesSubject = teachingInClass.some((a) => Number(a.subject_id) === sid);
    if (!matchesSubject) {
      return {
        allowed: false,
        reason: 'Anda hanya dapat melihat rekap nilai mata pelajaran yang Anda ampu di kelas tersebut.',
      };
    }
  } else if (scope.assignedSubjectIds && scope.assignedSubjectIds.size > 0 && !scope.assignedSubjectIds.has(sid)) {
    return {
      allowed: false,
      reason: 'Anda hanya dapat melihat rekap nilai untuk mata pelajaran yang ditugaskan kepada Anda.',
    };
  }

  return { allowed: true, reason: '' };
}

/**
 * Checks whether a user may filter attendance recap by a specific teaching assignment.
 */
function canAccessAttendanceAssignment(scope, user, assignment) {
  if (!assignment) return false;
  if (scope.all) return true;
  const cid = Number(assignment.class_id);
  if (!scope.classIds || !scope.classIds.has(cid)) return false;
  if (scope.homeroomClassIds && scope.homeroomClassIds.has(cid)) return true;
  if (scope.bkClassIds && scope.bkClassIds.has(cid)) return true;
  return Number(assignment.teacher_id) === Number(user && user.id);
}

module.exports = {
  resolveUserClassScope,
  evaluateSubjectGradeReadAccess,
  canAccessAttendanceAssignment,
};
