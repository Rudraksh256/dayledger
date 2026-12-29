/**
 * Exact integer-scaled attendance math (zero floating-point drift).
 * targetPct is an integer percentage 1..100 (default 75).
 */
export interface AttendanceStats {
  attended: number;
  total: number;
  percentage: number | null; // null when total === 0
  targetPct: number;
  isMeetingTarget: boolean;
  classesNeeded: number | null; // null when impossible (e.g. 100% target after missing a class)
  classesCanSkip: number;
  impossible100: boolean;
  statusMessage: string;
}

export function computeAttendanceStats(
  attended: number,
  total: number,
  targetPct: number
): AttendanceStats {
  const safeAttended = Math.max(0, Math.floor(attended));
  const safeTotal = Math.max(safeAttended, Math.floor(total));
  const p = Math.min(100, Math.max(1, Math.round(targetPct)));

  if (safeTotal === 0) {
    return {
      attended: 0,
      total: 0,
      percentage: null,
      targetPct: p,
      isMeetingTarget: true,
      classesNeeded: 0,
      classesCanSkip: 0,
      impossible100: false,
      statusMessage: 'No classes recorded yet',
    };
  }

  // Exact percentage for display (rounded to 1 decimal place)
  const percentage = Math.round((safeAttended / safeTotal) * 1000) / 10;

  // Compare 100 * attended vs p * total using exact integers (avoids float errors)
  const lhs = 100 * safeAttended;
  const rhs = p * safeTotal;

  if (p === 100) {
    if (safeAttended === safeTotal) {
      return {
        attended: safeAttended,
        total: safeTotal,
        percentage,
        targetPct: p,
        isMeetingTarget: true,
        classesNeeded: 0,
        classesCanSkip: 0,
        impossible100: false,
        statusMessage: 'You can skip 0 classes',
      };
    }
    return {
      attended: safeAttended,
      total: safeTotal,
      percentage,
      targetPct: p,
      isMeetingTarget: false,
      classesNeeded: null,
      classesCanSkip: 0,
      impossible100: true,
      statusMessage: '100% cannot be reached once a class is missed',
    };
  }

  if (lhs < rhs) {
    // N = ceil((p * total - 100 * attended) / (100 - p))
    const numerator = rhs - lhs;
    const denominator = 100 - p;
    const classesNeeded = Math.floor((numerator + denominator - 1) / denominator);
    return {
      attended: safeAttended,
      total: safeTotal,
      percentage,
      targetPct: p,
      isMeetingTarget: false,
      classesNeeded,
      classesCanSkip: 0,
      impossible100: false,
      statusMessage: `Attend the next ${classesNeeded} ${classesNeeded === 1 ? 'class' : 'classes'}`,
    };
  }

  // At or above target: N = floor((100 * attended - p * total) / p)
  const classesCanSkip = Math.floor((lhs - rhs) / p);
  return {
    attended: safeAttended,
    total: safeTotal,
    percentage,
    targetPct: p,
    isMeetingTarget: true,
    classesNeeded: 0,
    classesCanSkip,
    impossible100: false,
    statusMessage: `You can skip ${classesCanSkip} ${classesCanSkip === 1 ? 'class' : 'classes'}`,
  };
}

export function projectSemesterEnd(
  attended: number,
  total: number,
  remainingClasses: number,
  attendPlanned: number,
  targetPct: number
): AttendanceStats {
  const safeRemaining = Math.max(0, Math.floor(remainingClasses));
  const safeAttend = Math.min(safeRemaining, Math.max(0, Math.floor(attendPlanned)));
  return computeAttendanceStats(attended + safeAttend, total + safeRemaining, targetPct);
}
