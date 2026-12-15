/* AGP student roll codes: VILLAGE CODE + 2-digit enrolment year + 2-digit roll number.
     BK2501 = Bakaipur, enrolled 2025, 1st girl;  BK2502 = 2nd girl; … BK2510, BK2511 …
   Numbers run per village per year in the order girls are registered, and never change
   once assigned (they're the girl's unique ID). Girls with no enrolment date use 2025,
   the program's first year. */

export const ROLL_FALLBACK_YEAR = 2025;

/** "25" for 2025-07-12; fallback year when there's no date. */
export const rollYear = (enrolledOn?: string | null) => String(enrolledOn ? +enrolledOn.slice(0, 4) : ROLL_FALLBACK_YEAR).slice(-2);

/** Next free roll code for a village code + enrolment date, given the codes already used. */
export function nextRollCode(villageCode: string, enrolledOn: string | null | undefined, used: Iterable<string>): string {
  const prefix = villageCode + rollYear(enrolledOn);
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const c of used) { const m = re.exec(c || ''); if (m) max = Math.max(max, +m[1]); }
  return prefix + String(max + 1).padStart(2, '0');
}
