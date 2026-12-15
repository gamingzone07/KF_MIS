/* AGP student registration — the form follows the AGP registry's MASTER_DATA columns:
   Student Name · Village / Centre · Panchayat · Block · District · School/College (UDISE) · Grades ·
   Grades Upgraded · DOB · Father's / Mother's Name · Aadhaar · TC Yes/No · Mobile No. ·
   Status · Drop-Out Status · Date of Enrolment.
   Privacy: the full Aadhaar number is never stored — only its last 4 digits. */
import { db } from '@/store/db';
import { auth } from '@/store/auth';
import { fmtDate, today } from '@/lib/util';
import type { FieldDef, FormValues } from '@/components/ui/Form';
import type { Beneficiary } from '@/types/models';
import { nextRollCode } from '@/lib/rollCode';

export const AGP = 'AGP';
export const DROPOUT_STATUSES = ['Re-Enrolled', 'Drop-out', 'Migrated'];
const STATUSES = ['Enrolled', 'Re-enrolled', 'Dropout', 'Migrated', 'Passed Out'];
const YES_NO = ['Yes', 'No'];

/** Whole years between a YYYY-MM-DD date of birth and today. */
export function ageFromDob(dob?: string): number | '' {
  if (!dob) return '';
  const b = new Date(dob + 'T00:00'), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a >= 0 && a < 60 ? a : '';
}

const centreOptions = () => db.all('schools').filter((s) => s.program === AGP && auth.inScope(s)).map((s) => ({ value: s.id, label: s.code ? `${s.name} (${s.code})` : s.name }));

/** Roll code a new registration would get (village code + enrolment year + next number). */
export function previewRollCode(location?: string, enrolledOn?: string): string {
  const code = db.location(location)?.code;
  if (!code) return '';
  return nextRollCode(code, enrolledOn, db.all('beneficiaries').map((b) => b.rollCode || ''));
}
const programOptions = () => auth.programs().map((p) => ({ value: p.id, label: p.name }));

/** Fill panchayat / block / district from the chosen centre (only blanks, so typed values survive). */
function fillFromCentre(vals: FormValues) {
  const c = db.location(vals.location);
  if (!c) return;
  vals.panchayat = c.panchayat || vals.panchayat || '';
  vals.block = c.block || vals.block || '';
  vals.district = c.district || vals.district || '';
}

export function agpFields(v: FormValues, existing?: Beneficiary): FieldDef[] {
  const grades = db.data.masters.grades;
  const dropOrMig = v.status === 'Dropout' || v.status === 'Migrated';
  const onFile = existing?.aadhaarLast4 ? `On file: XXXX XXXX ${existing.aadhaarLast4}. ` : '';
  return [
    { type: 'section', label: 'Student' },
    { key: 'name', label: 'Student name', required: true, placeholder: 'e.g. Kajal Kumari' },
    { key: 'rollCode', label: 'Roll code (student ID)', disabled: true,
      placeholder: existing ? '—' : previewRollCode(v.location, v.enrolledOn) || 'Choose the village first',
      help: existing ? 'Unique ID — it doesn’t change.' : 'Assigned on save: village code + enrolment year + roll number.' },
    { key: 'dob', label: 'Date of birth', type: 'date', max: today(), onChange: (vals) => { const a = ageFromDob(vals.dob); if (a !== '') vals.age = a; } },
    { key: 'age', label: 'Age', type: 'number', min: 8, max: 30, required: true, help: v.dob ? `Calculated from date of birth (${fmtDate(v.dob)}).` : 'Filled automatically when you enter the date of birth.' },
    { key: 'community', label: 'Community', type: 'select', options: db.data.masters.communities },

    { type: 'section', label: 'Village & centre' },
    { key: 'program', label: 'Program', type: 'select', options: programOptions(), required: true, onChange: (vals) => { vals.location = ''; } },
    { key: 'location', label: 'Village / Centre', type: 'select', options: centreOptions(), required: true, onChange: fillFromCentre },
    { key: 'panchayat', label: 'Panchayat' },
    { key: 'block', label: 'Block' },
    { key: 'district', label: 'District' },

    { type: 'section', label: 'School' },
    { key: 'school', label: 'School / College (with UDISE code)', span: 2, placeholder: 'e.g. MS Tetar — UDISE 1012xxxxxxx' },
    { key: 'grade', label: 'Class (grade)', type: 'select', options: grades, required: true },
    { key: 'gradeUpgraded', label: 'Class upgraded to', type: 'select', options: grades, placeholder: 'Not upgraded', help: 'Fill when the girl moves up a class.' },

    { type: 'section', label: 'Family & contact' },
    { key: 'father', label: "Father's name" },
    { key: 'mother', label: "Mother's name" },
    { key: 'mobile', label: 'Mobile number', type: 'tel', pattern: '^[6-9]\\d{9}$', patternMsg: 'Enter a 10-digit Indian mobile number.', maxlength: 10 },

    { type: 'section', label: 'Documents' },
    { key: 'aadhaarFull', label: 'Aadhaar number', placeholder: 'XXXX XXXX XXXX', maxlength: 14, pattern: '^\\d{4}\\s?\\d{4}\\s?\\d{4}$', patternMsg: 'Enter the 12-digit Aadhaar number.',
      help: `${onFile}Only the last 4 digits are saved; the full number is never stored.` },
    { key: 'tc', label: 'Transfer certificate (TC)', type: 'radio', options: YES_NO },

    { type: 'section', label: 'Enrolment status' },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true },
    { key: 'dropoutStatus', label: 'Drop-out status', type: 'select', options: DROPOUT_STATUSES, placeholder: '—', help: 'Follow-up for girls who dropped out.' },
    { key: 'enrolledOn', label: 'Date of enrolment', type: 'date', required: true, max: today() },
    { key: 'remarks', label: dropOrMig ? 'Reason / remarks' : 'Remarks', type: 'textarea', span: 2, required: dropOrMig,
      placeholder: dropOrMig ? 'Why did she drop out or migrate? Any follow-up planned?' : 'Anything notable' },
  ];
}

/** Defaults for a new AGP registration. */
export function agpDefaults(): FormValues {
  const centres = centreOptions();
  const v: FormValues = { program: AGP, gender: 'Female', status: 'Enrolled', enrolledOn: today(), tc: '' };
  if (centres.length === 1) { v.location = centres[0].value; fillFromCentre(v); }
  return v;
}

/** Form values → record: keep only Aadhaar's last 4 digits, derive age, stamp who registered her. */
export function agpToRecord(v: FormValues, existing?: Beneficiary): Partial<Beneficiary> {
  const { aadhaarFull, ...rest } = v;
  const digits = String(aadhaarFull || '').replace(/\D/g, '');
  const rec: Partial<Beneficiary> = {
    ...rest,
    name: String(v.name).trim().replace(/\s+/g, ' '),
    gender: 'Female',
    age: v.dob ? ageFromDob(v.dob) || v.age : v.age,
    aadhaarLast4: digits.length === 12 ? digits.slice(-4) : existing?.aadhaarLast4 || '',
  };
  if (!existing) {
    rec.registeredBy = auth.user()?.name || '';
    rec.registeredOn = today();
    rec.rollCode = previewRollCode(v.location, v.enrolledOn);
  } else {
    rec.rollCode = existing.rollCode; // the ID never changes
  }
  return rec;
}

/** Extra checks for AGP registrations. */
export function agpValidate(v: FormValues): { key: string; msg: string } | null {
  if (v.dob) {
    const a = ageFromDob(v.dob);
    if (a !== '' && (a < 8 || a > 30)) return { key: 'dob', msg: `Date of birth gives age ${a} — AGP registers girls aged 8–30. Check the date.` };
  }
  if (v.mobile) {
    const same = db.all('beneficiaries').filter((b) => b.program === AGP && b.mobile === v.mobile && b.name.toLowerCase() !== String(v.name).trim().toLowerCase());
    if (same.length >= 4) return { key: 'mobile', msg: `This number is already used by ${same.length} other girls — check it.` };
  }
  return null;
}

/** "Registration details" block for the beneficiary drawer. */
export function AgpRegistrationDetail({ r }: { r: Beneficiary }) {
  return (
    <div className="detail-section">
      <h3>AGP registration</h3>
      <dl className="dl">
        <dt>Roll code</dt><dd><strong>{r.rollCode || '—'}</strong></dd>
        <dt>Date of birth</dt><dd>{r.dob ? `${fmtDate(r.dob)} (${ageFromDob(r.dob)} yrs)` : '—'}</dd>
        <dt>Village / Centre</dt><dd>{db.locationName(r.location)}</dd>
        <dt>Panchayat · Block · District</dt><dd>{[r.panchayat, r.block, r.district].filter(Boolean).join(' · ') || '—'}</dd>
        <dt>School / College</dt><dd>{r.school || '—'}</dd>
        <dt>Class · upgraded to</dt><dd>{r.grade || '—'}{r.gradeUpgraded ? ` → ${r.gradeUpgraded}` : ''}</dd>
        <dt>Transfer certificate</dt><dd>{r.tc || '—'}</dd>
        <dt>Drop-out status</dt><dd>{r.dropoutStatus || '—'}</dd>
        <dt>Registered by</dt><dd>{r.registeredBy || '—'}{r.registeredOn ? ` on ${fmtDate(r.registeredOn)}` : ''}</dd>
      </dl>
    </div>
  );
}
