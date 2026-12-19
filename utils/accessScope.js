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
        taughtClassIds.add(cid);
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
 * Checks whether a user may view/export Rekap Lintas Mapel Kelas for a given classId.
 * - ADMIN / KEPALA_MADRASAH: all classes.
 * - WALI_KELAS (including GURU_MAPEL + WALI_KELAS): strictly their homeroom class(es)
 *   (plus BK assigned classes if they also hold GURU_BK).
 * - Pure GURU_MAPEL / Pure GURU_BK: their assigned/taught classes.
 */
function evaluateClassGradeRecapAccess(scope, user, classId) {
  if (scope && scope.all) {
    return { allowed: true, reason: '' };
  }
  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  const cid = Number(classId);
  if (roles.includes('WALI_KELAS')) {
    const allowedSet = new Set(scope && scope.homeroomClassIds ? scope.homeroomClassIds : []);
    if (roles.includes('GURU_BK') && scope && scope.bkClassIds) {
      scope.bkClassIds.forEach(function (id) {
        allowedSet.add(id);
      });
    }
    if (!allowedSet.has(cid)) {
      return {
        allowed: false,
        reason: 'Wali Kelas hanya dapat melihat dan mencetak Rekap Lintas Mapel Kelas pada kelas yang menjadi perwaliannya.',
      };
    }
    return { allowed: true, reason: '' };
  }

  if (!scope || !scope.classIds || !scope.classIds.has(cid)) {
    return {
      allowed: false,
      reason: 'Anda hanya dapat melihat dan mencetak rekap nilai lintas mapel untuk kelas yang Anda ajar/ampu.',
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

/**
 * Evaluates authoritative access and record-level constraints for attendance recap & export:
 * - ADMIN / KEPALA_MADRASAH: unrestricted.
 * - Pure GURU_MAPEL (without WALI_KELAS / GURU_BK): cannot view/print WALI_KELAS or ALL scope;
 *   restricted strictly to GURU_MAPEL attendance for their taught classes & own teaching assignments.
 * - GURU_MAPEL + WALI_KELAS:
 *   * WALI_KELAS scope: strictly their homeroom class(es).
 *   * GURU_MAPEL scope: taught classes + homeroom class(es) (non-homeroom classes restricted to own assignments).
 *   * ALL scope: taught classes + homeroom class(es), with WALI_KELAS records strictly limited to homeroom class(es)
 *     and GURU_MAPEL records outside homeroom limited to own assignments.
 */
function evaluateAttendanceRecapAccess(scope, user, { requestedScope, classId, assignment } = {}) {
  const normalizedReq = requestedScope ? String(requestedScope).trim().toUpperCase() : '';
  if (scope && scope.all) {
    const effectiveScope = ['ALL', 'WALI_KELAS', 'GURU_MAPEL'].includes(normalizedReq)
      ? normalizedReq
      : 'ALL';
    return {
      allowed: true,
      effectiveScope,
      allowedClassIds: undefined,
      allowedWaliClassIds: undefined,
      restrictMapelToAssignmentIds: undefined,
    };
  }

  const roles = Array.isArray(user && user.roles) ? user.roles : [];
  const isWali = roles.includes('WALI_KELAS');
  const isBk = roles.includes('GURU_BK');
  const isMapel = roles.includes('GURU_MAPEL');

  const waliAllowedClassIds = new Set();
  if (isWali && scope && scope.homeroomClassIds) {
    scope.homeroomClassIds.forEach(function (cid) {
      waliAllowedClassIds.add(cid);
    });
  }
  if (isBk && scope && scope.bkClassIds) {
    scope.bkClassIds.forEach(function (cid) {
      waliAllowedClassIds.add(cid);
    });
  }
  const canViewWali = waliAllowedClassIds.size > 0;

  const mapelAllowedClassIds = new Set();
  if (isMapel && scope && scope.taughtClassIds) {
    scope.taughtClassIds.forEach(function (cid) {
      mapelAllowedClassIds.add(cid);
    });
  }
  if (isWali && scope && scope.homeroomClassIds) {
    scope.homeroomClassIds.forEach(function (cid) {
      mapelAllowedClassIds.add(cid);
    });
  }
  if (isBk && scope && scope.bkClassIds) {
    scope.bkClassIds.forEach(function (cid) {
      mapelAllowedClassIds.add(cid);
    });
  }

  const combinedClassIds = new Set();
  waliAllowedClassIds.forEach(function (cid) {
    combinedClassIds.add(cid);
  });
  mapelAllowedClassIds.forEach(function (cid) {
    combinedClassIds.add(cid);
  });

  const myAssignmentIds = (scope && Array.isArray(scope.teachingList) ? scope.teachingList : [])
    .map(function (a) {
      return Number(a.id);
    })
    .filter(function (n) {
      return Number.isInteger(n) && n > 0;
    });

  const restrictMapelToAssignmentIds = {
    assignmentIds: myAssignmentIds,
    exemptClassIds: Array.from(waliAllowedClassIds),
  };

  const targetScope = normalizedReq || (canViewWali ? 'ALL' : 'GURU_MAPEL');

  if (targetScope === 'WALI_KELAS') {
    if (!canViewWali) {
      return {
        allowed: false,
        status: 403,
        error: isWali
          ? 'Anda belum ditetapkan sebagai Wali Kelas pada kelas mana pun sehingga tidak dapat melihat atau mencetak rekap absensi Wali Kelas.'
          : 'Guru Mapel tanpa tugas Wali Kelas tidak dapat melihat atau mencetak rekap absensi yang dilakukan Wali Kelas.',
      };
    }
    if (classId && !waliAllowedClassIds.has(Number(classId))) {
      return {
        allowed: false,
        status: 403,
        error: 'Rekap absensi Wali Kelas hanya dapat dilihat dan dicetak pada kelas yang menjadi perwalian Anda.',
      };
    }
    return {
      allowed: true,
      effectiveScope: 'WALI_KELAS',
      allowedClassIds: Array.from(waliAllowedClassIds),
      allowedWaliClassIds: Array.from(waliAllowedClassIds),
      restrictMapelToAssignmentIds: undefined,
    };
  }

  if (targetScope === 'GURU_MAPEL') {
    if (classId && !mapelAllowedClassIds.has(Number(classId))) {
      return {
        allowed: false,
        status: 403,
        error: 'Anda hanya dapat melihat dan mencetak rekap absensi pada kelas sesuai mapel yang Anda ajarkan dan kelas perwalian Anda.',
      };
    }
    if (assignment && !canAccessAttendanceAssignment(scope, user, assignment)) {
      return {
        allowed: false,
        status: 403,
        error: 'Anda tidak memiliki akses ke rekap absensi jadwal mata pelajaran tersebut.',
      };
    }
    return {
      allowed: true,
      effectiveScope: 'GURU_MAPEL',
      allowedClassIds: Array.from(mapelAllowedClassIds),
      allowedWaliClassIds: [],
      restrictMapelToAssignmentIds,
    };
  }

  // targetScope === 'ALL'
  if (!canViewWali) {
    return {
      allowed: false,
      status: 403,
      error: isWali
        ? 'Anda belum ditetapkan sebagai Wali Kelas pada kelas mana pun sehingga hanya dapat melihat dan mencetak rekap absensi Guru Mapel.'
        : 'Guru Mapel tanpa tugas Wali Kelas tidak dapat melihat atau mencetak rekap absensi Wali Kelas. Gunakan cakupan Guru Mapel.',
    };
  }
  if (classId && !combinedClassIds.has(Number(classId))) {
    return {
      allowed: false,
      status: 403,
      error: 'Anda hanya dapat melihat dan mencetak rekap absensi pada kelas sesuai mapel yang Anda ajarkan dan kelas perwalian Anda.',
    };
  }
  return {
    allowed: true,
    effectiveScope: 'ALL',
    allowedClassIds: Array.from(combinedClassIds),
    allowedWaliClassIds: Array.from(waliAllowedClassIds),
    restrictMapelToAssignmentIds,
  };
}

/**
 * Determines whether a newly recorded violation case bypasses Stage 1 (GURU_MAPEL)
 * and enters Stage 2 (WALI_KELAS) directly:
 * 1. WALI_KELAS recording a violation for a student in their own homeroom class -> 'WALI_KELAS'
 * 2. KEPALA_MADRASAH recording any student's violation -> 'KEPALA_MADRASAH'
 * 3. GURU_BK recording any student's violation -> 'GURU_BK'
 * Otherwise returns null (starts at Stage 1 GURU_MAPEL).
 */
function resolveDirectWaliKelasSource(reporterRoles, reporterId, homeroomTeacherId) {
  const roles = Array.isArray(reporterRoles) ? reporterRoles : [];
  const repId = Number(reporterId);
  const homeId = Number(homeroomTeacherId);
  if (
    roles.includes('WALI_KELAS') &&
    Number.isInteger(repId) &&
    repId > 0 &&
    Number.isInteger(homeId) &&
    homeId > 0 &&
    repId === homeId
  ) {
    return 'WALI_KELAS';
  }
  if (roles.includes('KEPALA_MADRASAH')) {
    return 'KEPALA_MADRASAH';
  }
  if (roles.includes('GURU_BK')) {
    return 'GURU_BK';
  }
  return null;
}

module.exports = {
  resolveUserClassScope,
  evaluateSubjectGradeReadAccess,
  evaluateClassGradeRecapAccess,
  canAccessAttendanceAssignment,
  evaluateAttendanceRecapAccess,
  resolveDirectWaliKelasSource,
};
