/* ==========================================================================
   AGP data import — turns the AGP registry spreadsheet (.xlsx) into
   src/data/agp/agp-data.json, which the seed uses for the AGP program.

     npm run import:agp -- path/to/AGP.xlsx

   Reads these sheets (names as in the source file):
     MASTER_DATA       girls' registry          → beneficiaries
     Enrollement_2026  new enrolments (dated)   → beneficiaries + "Adolescent Girls Enrollment" KPI
     Passout_2026      8th / 10th pass-outs     → beneficiaries + "8th / 10th Pass-Out" KPIs
     CENTRE_INFO       centre / village list    → community centres
   Aadhaar and bank account columns are NOT imported.
   After re-importing, use Settings → Data & backup → Reset demo data in the app
   (or clear site data) so the browser picks up the new dataset.
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/data/agp/agp-data.json');
const file = process.argv[2];
if (!file) { console.error('Usage: npm run import:agp -- path/to/AGP.xlsx'); process.exit(1); }

/* ---- the 11 AGP centres and their village codes (roll code = CODE + YY + NN, e.g. BK2501) ----
   `aliases` are other spellings found in the sheets (lower-case). Edit here if a village is added. */
const CENTRES = [
  { name: 'Bakaipur', code: 'BK', aliases: ['bikaipur', 'bikaiypur'] },
  { name: 'Chanandih', code: 'CH', aliases: [] },
  { name: 'Gendupur', code: 'GE', aliases: ['gendopur'] },
  { name: 'Mahuari', code: 'MH', aliases: [] },
  { name: 'Mohanpur', code: 'MO', aliases: [] },
  { name: 'Bela', code: 'BE', aliases: ['bela sc', 'bela h/s'] },
  { name: 'Bhagalpur', code: 'BH', aliases: ['bhaglpur'] },
  { name: 'Ganokhar', code: 'GO', aliases: ['ganoukhar'] },
  { name: 'Gehlore', code: 'GH', aliases: ['galhore'] },
  { name: 'Banshi Bigha', code: 'BN', aliases: ['banshibigha'] },
  { name: 'Amachouki', code: 'AM', aliases: ['ama chowki', 'amachowki'] },
];
const VILLAGE_FIX = Object.fromEntries(CENTRES.flatMap((c) => [[c.name.toLowerCase(), c.name], ...c.aliases.map((a) => [a, c.name])]));
const DISTRICT = 'Gaya';
const BLOCK = 'Mohra'; // मोहड़ा

const wb = XLSX.read(readFileSync(file), { type: 'buffer', cellDates: false });
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const key = (s) => clean(s).toLowerCase();

/** Read a sheet by its header row, so columns can be re-ordered or added in the spreadsheet.
    `cols` maps our field → regex matched against the header text. Returns one object per data row. */
function table(name, cols, required = ['name']) {
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`Sheet "${name}" not found in ${file}`);
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  const hi = aoa.findIndex((r) => r.some((c) => cols.name.test(clean(c))));
  if (hi < 0) throw new Error(`Sheet "${name}": no header row found`);
  const idx = Object.fromEntries(Object.entries(cols).map(([f, re]) => [f, aoa[hi].findIndex((c) => re.test(clean(c)))]));
  const missing = required.filter((f) => idx[f] < 0);
  if (missing.length) throw new Error(`Sheet "${name}": missing column(s) ${missing.join(', ')}`);
  return aoa.slice(hi + 1).map((r) => Object.fromEntries(Object.entries(idx).map(([f, i]) => [f, i < 0 ? '' : r[i]])));
}

const village = (s) => { const v = clean(s); return VILLAGE_FIX[key(v)] || v; };
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
function grade(raw) {
  const s = clean(raw);
  const roman = s.match(/^Grade\s+([IVX]+)$/i);
  if (roman && ROMAN[roman[1].toUpperCase()]) return `Class ${ROMAN[roman[1].toUpperCase()]}`;
  const ord = s.match(/^(?:Class\s+)?(\d{1,2})(st|nd|rd|th)?$/i);
  if (ord && +ord[1] >= 1 && +ord[1] <= 12) return `Class ${+ord[1]}`;
  if (/^b\.?\s*a/i.test(s)) return 'Graduate';
  return '';
}
const excelDate = (v) => {
  if (typeof v === 'number' && v > 30000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const m = String(v ?? '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // dd/mm/yyyy
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};
const mobile = (v) => { const d = String(v ?? '').replace(/\D/g, ''); return d.length === 10 ? d : ''; };
const age = (v) => (Number(v) > 0 && Number(v) < 40 ? Number(v) : '');
/** the "DOB" column sometimes holds an age instead of a date */
const dobOrAge = (v) => { const d = excelDate(v); return d ? { dob: d, age: '' } : { dob: '', age: age(v) }; };
const ageFromDob = (d) => {
  if (!d) return '';
  const b = new Date(d), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a > 0 && a < 40 ? a : '';
};
const yesNo = (v) => ({ yes: 'Yes', y: 'Yes', no: 'No', n: 'No' }[key(v)] || ''); // the template's "Yes/No" placeholder → ''
const community = (v) => ({ sc: 'SC', st: 'ST', obc: 'OBC', gen: 'General', general: 'General' }[key(v)] || '');
const school = (v) => clean(v).replace(/\(\s*UDISE CODE\s*\)/i, '').trim(); // drop the template placeholder text
const STATUS = { enrolled: 'Enrolled', 'drop-out': 'Dropout', dropout: 'Dropout', migrated: 'Migrated', 're-enrolled': 'Re-enrolled', 'passed out': 'Passed Out' };
const DROP_STATUS = { 're-enrolled': 'Re-Enrolled', 'drop-out': 'Drop-out', dropout: 'Drop-out', migrated: 'Migrated' };

const girls = [];
const byNameVillage = new Map(); // name|village → records (common names repeat, so keep a list)
const nameKey = (name, v) => `${key(name)}|${key(v)}`;
const addGirl = (g) => { girls.push(g); const k = nameKey(g.name, g.village); byNameVillage.set(k, [...(byNameVillage.get(k) || []), g]); };
/** A record from an EARLIER sheet with this name + village that no row of `sheetName` has matched yet.
    Rows within one sheet are never merged with each other (two "Anju Kumari" rows in different classes are two girls). */
const claim = (name, v, sheetName) => {
  const g = (byNameVillage.get(nameKey(name, v)) || []).find((x) => x.source !== sheetName && !(x._claimed || []).includes(sheetName));
  if (g) g._claimed = [...(g._claimed || []), sheetName];
  return g;
};
const warnings = [];
const blank = { panchayat: '', block: '', district: '', school: '', dob: '', gradeUpgraded: '', tc: '', bankAccount: '', dropoutStatus: '' };

/* MASTER_DATA — the girls' register (old and new column layouts both work; Aadhaar / account NUMBERS are never read) */
const master = table('MASTER_DATA', {
  name: /^student name$/i, village: /^village/i, panchayat: /^panch/i, block: /^block/i, district: /^district/i, school: /^school/i,
  grade: /^grades?$/i, upgraded: /^grades? upgraded/i, dob: /^(dob|date of birth|age)$/i, father: /^father/i, mother: /^mother/i,
  tc: /^tc\b/i, account: /^account yes/i, mobile: /^mobile/i, status: /^status$/i, dropStatus: /^drop-?out status/i, enrolled: /^date of enrol/i,
}, ['name', 'village', 'status']);
for (const r of master) {
  const name = clean(r.name);
  if (!name) continue;
  const st = STATUS[key(r.status)];
  if (!st) warnings.push(`MASTER_DATA: unknown status "${r.status}" for ${name}`);
  const { dob, age: a } = dobOrAge(r.dob);
  addGirl({
    ...blank, name, village: village(r.village), status: st || 'Enrolled',
    panchayat: clean(r.panchayat), block: clean(r.block), district: clean(r.district), school: school(r.school),
    grade: grade(r.upgraded) || grade(r.grade), gradeUpgraded: grade(r.upgraded), dob, age: a || ageFromDob(dob),
    father: clean(r.father), mother: clean(r.mother), mobile: mobile(r.mobile), tc: yesNo(r.tc), bankAccount: yesNo(r.account),
    dropoutStatus: DROP_STATUS[key(r.dropStatus)] || '', community: '', enrolledOn: excelDate(r.enrolled), remarks: '', source: 'MASTER_DATA',
  });
}

/* Enrollement_2026 — dated new enrolments */
const enrolments = [];
const centrePanchayat = {};
const enrol = table('Enrollement_2026', {
  name: /^stud/i, date: /^date$/i, father: /^father/i, dob: /^(dob|age)$/i, cls: /^class$/i, school: /^school/i,
  block: /^block/i, district: /^district/i, panchayat: /^panch/i, village: /^village/i, phone: /^phone/i, tc: /^tc$/i,
});
for (const r of enrol) {
  const name = clean(r.name);
  if (!name) continue;
  const v = village(r.village) || clean(r.panchayat); // blank village → panchayat
  const date = excelDate(r.date);
  if (clean(r.panchayat) && v) centrePanchayat[v] = centrePanchayat[v] || clean(r.panchayat);
  if (date) enrolments.push({ village: v, month: date.slice(0, 7) });
  else warnings.push(`Enrollement_2026: no usable date for ${name} (${v}) — not counted in the monthly KPI`);
  const existing = claim(name, v, 'Enrollement_2026');
  const { dob, age: a } = dobOrAge(r.dob);
  if (existing) {
    existing.enrolledOn = existing.enrolledOn || date;
    existing.school = existing.school || school(r.school);
    existing.panchayat = existing.panchayat || clean(r.panchayat);
    continue;
  }
  addGirl({
    ...blank, name, village: v, status: 'Enrolled', grade: grade(r.cls), dob, age: a || ageFromDob(dob), father: clean(r.father), mother: '',
    panchayat: clean(r.panchayat), school: school(r.school), tc: yesNo(r.tc),
    mobile: mobile(r.phone), community: '', enrolledOn: date, remarks: '', source: 'Enrollement_2026',
  });
}

/* Passout_2026 — 8th / 10th pass-outs (blank year = 2026) */
const passouts = [];
const pass = table('Passout_2026', {
  name: /^students? name/i, qual: /^qualification/i, community: /^community/i, age: /^age/i, mother: /^mother/i, father: /^father/i, village: /^village/i, year: /^year/i,
});
for (const r of pass) {
  const name = clean(r.name);
  if (!name) continue;
  const v = village(r.village);
  const cls = grade(r.qual);
  const year = Number(r.year) || 2026;
  passouts.push({ village: v, year, cls });
  const existing = claim(name, v, 'Passout_2026');
  if (existing) {
    existing.remarks = [existing.remarks, `Passed ${cls || clean(r.qual)} (${year})`].filter(Boolean).join(' · ');
    existing.community = existing.community || community(r.community);
    continue;
  }
  addGirl({
    ...blank, name, village: v, status: 'Passed Out', grade: cls, age: age(r.age), father: clean(r.father), mother: clean(r.mother),
    mobile: '', community: community(r.community), enrolledOn: '', remarks: `Passed ${cls || clean(r.qual)} (${year})`, source: 'Passout_2026',
  });
}
girls.forEach((g) => { delete g._claimed; });
const noVillage = girls.filter((g) => !g.village).length;
if (noVillage) warnings.push(`${noVillage} records have no village — they appear under "No centre"`);

/* Centres: the 11 AGP centres configured above (with village codes) */
const centres = CENTRES.map((c) => ({ name: c.name, code: c.code, panchayat: centrePanchayat[c.name] || '', block: BLOCK, district: DISTRICT }));
const unknown = [...new Set(girls.map((g) => g.village).filter((v) => v && !CENTRES.some((c) => c.name === v)))];
if (unknown.length) warnings.push(`Villages not in the centre list (girls appear under "No centre" — add them to CENTRES if they are centres): ${unknown.join(', ')}`);

const out = {
  note: 'Generated by scripts/import-agp.mjs from the AGP registry spreadsheet. Contains real personal data — do not publish.',
  importedAt: new Date().toISOString(),
  district: DISTRICT, block: BLOCK,
  centres, girls, enrolments, passouts,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote ${OUT}`);
console.log(`  centres ${centres.length} · girls ${girls.length} · dated enrolments ${enrolments.length} · pass-outs ${passouts.length}`);
if (warnings.length) console.log('Warnings:\n  ' + warnings.join('\n  '));
