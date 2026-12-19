// Every validation check ends in one of three flags, which go into the report.
export const FLAG = { HOLDS: 'holds', CHECK: 'check', WEAK: 'weak' };

export function flagFrom(value, holdsAt, checkAt) {
  if (!Number.isFinite(value)) return FLAG.CHECK;
  if (value >= holdsAt) return FLAG.HOLDS;
  if (value >= checkAt) return FLAG.CHECK;
  return FLAG.WEAK;
}
