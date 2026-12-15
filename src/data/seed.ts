/* ==========================================================================
   Seed data. Deterministic so every reset produces the same dataset.
   - AGP (Adolescent Girls Program): REAL centres and girls' records imported from the AGP
     registry spreadsheet (src/data/agp/agp-data.json, made by `npm run import:agp`).
     The "Adolescent Girls Enrollment" and "8th / 10th Pass-Out" KPIs come from the
     real enrolment dates and pass-out lists; the other AGP KPI numbers, the
     facilitators and the session reflections are SAMPLE data until real monthly
     entries are added in Field Activities.
   - LLP, Sambhodi, DIG, donors, users: invented mock data (Delhi locality names,
     dummy 90000-xxxxx phones).
   ========================================================================== */
// @ts-nocheck — generated demo data; the public API below is typed.
import type { DB } from '@/types/models';
import { MODULES } from '@/types/models';
import agpData from './agp/agp-data.json';
import { nextRollCode } from '@/lib/rollCode';

function generate() {

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = rng(7340112);
  const pick = (a) => a[Math.floor(R() * a.length)];
  const int = (min, max) => Math.floor(R() * (max - min + 1)) + min;
  const weighted = (pairs) => { let s = pairs.reduce((a, p) => a + p[1], 0), r = R() * s; for (const p of pairs) { if ((r -= p[1]) <= 0) return p[0]; } return pairs[0][0]; };
  const pad = (n, l = 3) => String(n).padStart(l, '0');
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  // Obviously-dummy numbers (90000 xxxxx) so no real person is ever contacted
  const phone = () => '90000' + String(int(10000, 99999));

  function perms(spec) {
    // spec: { module: 'vced x' letters } v=view c=create e=edit d=delete x=export ; '*' = all
    const out = {};
    MODULES.forEach((m) => {
      const s = spec['*'] !== undefined && spec[m] === undefined ? spec['*'] : (spec[m] || '');
      out[m] = { view: s.includes('v'), create: s.includes('c'), edit: s.includes('e'), delete: s.includes('d'), export: s.includes('x') };
    });
    return out;
  }

  const programs = [
    {
      id: 'AGP', name: 'Adolescent Girls Program', full: 'Adolescent Girls Program (AGP)', slot: 1, lead: 'Elena Rossi', start: '2025-04-01', end: '2028-03-31',
      status: 'Active', district: `${agpData.district} (Bihar)`, locationType: 'Community Centre',
      description: `Village community centres for adolescent girls in ${agpData.block} block, ${agpData.district}: learning support, library, sports, exposure visits, parent orientation, school re-enrolment and scheme linkages.`,
      // 5 community facilitators (CFs) — sample names
      facilitators: ['Meera Nair', 'Sara Thompson', 'Ishita Rao', 'Fatima Khan', 'Ananya Iyer'],
      // program structure (from the program overview): 11 centres × 2 peer leaders, 5 CFs, 15–20 students per centre
      targets: { centres: 11, peerLeadersPerCentre: 2, facilitators: 5, studentsPerCentre: [15, 20] },
      // the 12 KPIs from the AGP MIS requirements specification (one number each per village per month)
      indicators: [
        { key: 'baseline', label: 'Baseline Survey', kind: 'count', max: 15 },
        { key: 'orientation', label: 'Orientation to Adolescent Groups', kind: 'count', max: 2 },
        { key: 'sports', label: 'Sports Event', kind: 'count', max: 1 },
        { key: 'library', label: 'Library Session', kind: 'count', max: 8 },
        { key: 'hem', label: 'Hindi-English-Math', kind: 'count', max: 12 },
        { key: 'parenting', label: 'Parents Orientation on Positive Parenting', kind: 'count', max: 1 },
        { key: 'exposure', label: 'Exposure Visit (Govt. Offices, Panchayat Meetings and SMC)', kind: 'count', max: 1 },
        { key: 'reenroll', label: 'Dropout Re-enrollment', kind: 'count', max: 2 },
        { key: 'schemes', label: 'Access to Relevant Schemes', kind: 'count', max: 3 },
        { key: 'enrollment', label: 'Adolescent Girls Enrollment', kind: 'count', max: 10 },
        { key: 'pass8', label: '8th Pass-Out Students', kind: 'count', max: 10 },
        { key: 'pass10', label: '10th Pass-Out Students', kind: 'count', max: 10 },
      ],
    },
    {
      id: 'LLP', name: 'Digital Library & Literacy Program', full: 'Digital Library & Literacy Program (LLP)', slot: 2, lead: 'Elena Rossi', start: '2025-01-01', end: '2027-12-31',
      status: 'Active', district: 'South West Delhi', locationType: 'School',
      description: 'Reading corners in government schools with book lending, reading clubs and teacher coaching (mock program).',
      facilitators: ['Arjun Malhotra', 'Daniel Weber', 'Kabir Sethi', 'Tara Menon', 'Lucas Martin'],
      indicators: [
        { key: 'periods', label: 'Reading Periods Held', kind: 'count', max: 8 },
        { key: 'issued', label: 'Books Issued', kind: 'count', max: 45 },
        { key: 'added', label: 'New Books Added', kind: 'count', max: 12 },
        { key: 'clubs', label: 'Reading Club Meetings', kind: 'count', max: 3 },
        { key: 'stories', label: 'Storytelling Sessions', kind: 'count', max: 4 },
        { key: 'coaching', label: 'Teacher Coaching Visits', kind: 'count', max: 2 },
        { key: 'audit', label: 'Reading Corner Audits', kind: 'count', max: 1 },
      ],
    },
    {
      id: 'SMB', name: 'Sambhodi', full: 'Sambhodi Program', slot: 3, lead: 'Vikram Choudhary', start: '2026-03-01', end: '2027-02-28',
      status: 'Active', district: 'East Delhi', locationType: 'School',
      description: 'Placeholder program — indicators, locations and numbers are mock data until Sambhodi’s real details are added.',
      facilitators: ['Olivia Brown', 'Rohan Bhatia', 'Mateo Garcia', 'Sneha Kulkarni'],
      indicators: [
        { key: 'circles', label: 'Reading Circles', kind: 'count', max: 6 },
        { key: 'volunteer', label: 'Volunteer Hours', kind: 'count', max: 14 },
        { key: 'assessed', label: 'Children Assessed', kind: 'count', max: 18 },
        { key: 'events', label: 'Community Reading Events', kind: 'count', max: 1 },
        { key: 'books', label: 'Books Read', kind: 'metric', max: 35 },
        { key: 'points', label: 'Reading Points', kind: 'metric', max: 3500 },
      ],
    },
    {
      id: 'DIG', name: 'Digital Saathi', full: 'Digital Literacy Program', slot: 4, lead: 'Vikram Choudhary', start: '2025-10-01', end: '2027-09-30',
      status: 'Active', district: 'South Delhi', locationType: 'School',
      description: 'Basic computer, internet-safety and coding clubs in school labs (mock program).',
      facilitators: ['Ethan Walker', 'Kabir Sethi', 'Tara Menon', 'Nikhil Joshi'],
      indicators: [
        { key: 'lab', label: 'Lab Sessions', kind: 'count', max: 8 },
        { key: 'trained', label: 'Students Trained', kind: 'count', max: 25 },
        { key: 'devices', label: 'Devices Installed', kind: 'count', max: 2 },
        { key: 'teachers', label: 'Teacher Workshops', kind: 'count', max: 1 },
        { key: 'safety', label: 'Online Safety Sessions', kind: 'count', max: 2 },
        { key: 'coding', label: 'Coding Club Meetings', kind: 'count', max: 2 },
      ],
    },
  ];

  const masters = {
    blocks: [agpData.block, 'Najafgarh', 'Dwarka', 'Kapashera', 'Shahdara', 'Mayur Vihar', 'Seelampur', 'Mehrauli', 'Saket', 'Hauz Khas'],
    agendas: ['Orientation', 'Classroom Session', 'Community Meeting', 'Assessment', 'Teacher Support', 'Parent Meeting', 'Review Visit', 'Event', 'Other'],
    activityTypes: ['Group Discussion', 'Storytelling', 'Quiz', 'Role Play', 'Art & Craft', 'Game-based Learning', 'Demonstration', 'Hands-on Practice', 'Presentation'],
    grades: ['Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Graduate'],
    conditions: ['Poor', 'Fair', 'Good', 'Excellent'],
    communities: ['SC', 'ST', 'OBC', 'General', 'Other'],
    donorTypes: ['CSR', 'Foundation', 'Individual', 'Government', 'International'],
  };

  /* ---------- locations (schools & centres) ---------- */
  const locDefs = {
    LLP: { type: null, district: 'South West Delhi', blocks: ['Najafgarh', 'Dwarka', 'Kapashera'], names: ['GMS Najafgarh', 'GMS Dhansa', 'GMS Jharoda Kalan', 'GMS Kakrola', 'GMS Chhawla', 'GMS Dichaon Kalan', 'GMS Palam', 'GMS Bijwasan', 'GMS Kapashera', 'GMS Samalka', 'GMS Mahipalpur', 'GPS Goyla Dairy', 'GPS Ujwa', 'GPS Nangli Sakrawati'] },
    SMB: { type: null, district: 'East Delhi', blocks: ['Shahdara', 'Mayur Vihar', 'Seelampur'], names: ['PS Kondli', 'PS Trilokpuri', 'UPS Khichripur', 'PS Kalyanpuri', 'PS Mandawali', 'UPS Seelampur', 'PS Welcome', 'PS Gokulpuri', 'PS Karawal Nagar', 'UPS Mustafabad'] },
    DIG: { type: null, district: 'South Delhi', blocks: ['Mehrauli', 'Saket', 'Hauz Khas'], names: ['GMS Mehrauli', 'GMS Chhatarpur', 'GMS Saidulajab', 'GPS Lado Sarai', 'GMS Fatehpur Beri', 'GPS Aya Nagar', 'GMS Sangam Vihar', 'GPS Tughlakabad', 'GPS Madangir'] },
  };
  const hmNames = ['Kartik Malik', 'Ira Chauhan', 'Gaurav Dahiya', 'Kavita Saini', 'Mohit Tyagi', 'Madhavi Rathee', 'Vikram Bhati', 'Shalmali Nagar', 'Deepak Kadian', 'Swati Gahlot', 'Harish Tanwar', 'Vrinda Dhankar', 'Maria Fernandes', 'Thomas George'];
  const schools = [];
  let sc = 1;
  // AGP: the 11 real community centres from the registry. The source has no CF, peer-leader or contact
  // details, so those are SAMPLE values: centres are split across the 5 CFs, 2 peer leaders each.
  const agpCfs = programs[0].facilitators;
  const peerFirst = ['Khushi', 'Muskan', 'Anjali', 'Pooja', 'Sonam', 'Kiran', 'Rinki', 'Puja', 'Shivani', 'Nisha', 'Laxmi', 'Rekha', 'Sapna', 'Komal', 'Priti', 'Manisha', 'Suman', 'Babita', 'Guddi', 'Arti', 'Jyoti', 'Mamta'];
  let peerIdx = 0;
  agpData.centres.forEach((c, i) => {
    const cf = agpCfs[Math.floor((i * agpCfs.length) / agpData.centres.length)];
    schools.push({
      id: 'LOC' + pad(sc++), name: c.name, type: 'Community Centre', program: 'AGP', block: c.block,
      village: c.name, code: c.code, panchayat: c.panchayat || 'Gehlore', district: c.district,
      head: cf, contact: phone(), facilitator: cf,
      peerLeaders: [0, 1].map(() => `${peerFirst[peerIdx++ % peerFirst.length]} Kumari`),
      students: 0, // set below from the girls' records
      library: 'Set up', computerLab: 'No',
      status: 'Active',
      since: '2025-04-01',
      sampleFields: ['head', 'contact', 'facilitator', 'peerLeaders'],
    });
  });
  Object.entries(locDefs).forEach(([pid, def]) => {
    def.names.forEach((n) => {
      const type = def.type || (/^(GMS|MS|UPS)\s/.test(n) ? 'Middle School' : 'Primary School');
      const block = pick(def.blocks);
      schools.push({
        id: 'LOC' + pad(sc++), name: n, type, program: pid, block, village: n.replace(/^(GMS|GPS|MS|PS|UPS)\s/, ''), district: def.district,
        head: pick(hmNames), contact: phone(),
        students: type === 'Community Centre' ? int(20, 60) : int(120, 600),
        library: weighted([['Functional', 4], ['Set up', 3], ['Not started', 2]]),
        computerLab: pid === 'DIG' ? weighted([['Yes', 3], ['No', 1]]) : 'No',
        status: weighted([['Active', 9], ['Inactive', 1]]),
        since: iso(pick([2024, 2025, 2026]), int(4, 12), int(1, 28)).replace(/^2026-(1[0-2])/, '2026-05'),
      });
    });
  });
  const locsOf = (pid) => schools.filter((s) => s.program === pid);

  /* ---------- beneficiaries ---------- */
  const girls = ['Aanya', 'Ishika', 'Kritika', 'Ojasvi', 'Nandini', 'Rhea', 'Avni', 'Sakshi', 'Tanya', 'Vanshika', 'Yashika', 'Diya', 'Tamanna', 'Mahi', 'Pari', 'Inaya', 'Anushka', 'Jiya', 'Mitali', 'Palak', 'Sneha', 'Tanu', 'Nikita', 'Bhavna', 'Chahat', 'Himani', 'Keya', 'Sophia', 'Maya', 'Emma', 'Aisha', 'Zara', 'Leila', 'Hannah'];
  const boys = ['Advait', 'Vivaan', 'Kabir', 'Arjun', 'Ishaan', 'Reyansh', 'Dhruv', 'Yash', 'Harsh', 'Kunal', 'Veer', 'Mohit', 'Daniel', 'Leo', 'Omar', 'Samir', 'Noah', 'Adam'];
  const surnames = ['Bhardwaj', 'Yadav', 'Chauhan', 'Saini', 'Rathi', 'Oberoi', 'Bhati', 'Tyagi', 'Gahlot', 'Dagar', 'Khan', 'Qureshi', 'Malik', 'Verma', 'Singh', 'Joseph', 'Thomas', 'Gupta'];
  const fathers = ['Hemant', 'Sunil', 'Tarun', 'Mukesh', 'Rajbir', 'Satish', 'Imran', 'Joseph', 'Jatin', 'Naresh', 'Vinod', 'Ashok', 'Peter', 'Farhan'];
  const mothers = ['Madhavi', 'Kamlesh', 'Swati', 'Anita', 'Jasleen', 'Mary', 'Shabnam', 'Geeta', 'Harleen', 'Meenu', 'Nirmala', 'Sarah'];
  const beneficiaries = [];
  let bc = 1;
  function addBen(pid, count) {
    const locs = locsOf(pid);
    for (let i = 0; i < count; i++) {
      const isAgp = pid === 'AGP';
      const gender = isAgp ? 'Female' : weighted([['Female', 1], ['Male', 1]]);
      const first = gender === 'Female' ? pick(girls) : pick(boys);
      const sur = pick(surnames);
      const gIdx = isAgp ? int(3, 9) : int(0, 7);
      const status = isAgp
        ? weighted([['Enrolled', 60], ['Re-enrolled', 12], ['Dropout', 10], ['Migrated', 6], ['Passed Out', 12]])
        : weighted([['Enrolled', 72], ['Re-enrolled', 5], ['Dropout', 8], ['Migrated', 5], ['Passed Out', 10]]);
      const m = int(4, 9);
      beneficiaries.push({
        id: 'BEN' + pad(bc++, 4), name: first + ' ' + sur, gender,
        age: isAgp ? int(11, 18) : int(8, 16), program: pid, location: pick(locs).id,
        grade: masters.grades[gIdx], status, community: weighted([['SC', 3], ['OBC', 4], ['General', 3], ['ST', 1], ['Other', 1]]),
        father: pick(fathers) + ' ' + sur, mother: pick(mothers) + ' ' + sur, mobile: R() < 0.8 ? phone() : '', aadhaarLast4: R() < 0.7 ? String(int(1000, 9999)) : '',
        enrolledOn: iso(m > 6 && R() < .5 ? 2025 : 2026, m, int(1, 28)).replace(/^2026-0([7-9])/, (s, x) => `2026-0${Math.min(+x, 8)}`),
        remarks: status === 'Dropout' ? pick(['Family relocated', 'Needed at home', 'Long travel distance', 'Health reasons', 'Lost interest – follow-up planned', '']) : '',
      });
    }
  }
  // AGP: the real girls' registry (no Aadhaar / bank details are imported)
  const agpLoc = Object.fromEntries(locsOf('AGP').map((l) => [l.name, l.id]));
  const agpCentre = Object.fromEntries(locsOf('AGP').map((l) => [l.name, l]));
  const agpCentreById = Object.fromEntries(locsOf('AGP').map((l) => [l.id, l]));
  agpData.girls.forEach((g) => {
    beneficiaries.push({
      id: 'BEN' + pad(bc++, 4), name: g.name, gender: 'Female', age: g.age, program: 'AGP', location: agpLoc[g.village] || '',
      grade: g.grade, status: g.status, community: g.community, father: g.father, mother: g.mother, mobile: g.mobile, aadhaarLast4: '',
      enrolledOn: g.enrolledOn, remarks: g.remarks,
      // registration fields; block / district / panchayat default from the centre
      panchayat: g.panchayat || agpCentre[g.village]?.panchayat || '', block: g.block || agpCentre[g.village]?.block || '',
      district: g.district || agpCentre[g.village]?.district || '', school: g.school, dob: g.dob, gradeUpgraded: g.gradeUpgraded,
      tc: g.tc, bankAccount: g.bankAccount, dropoutStatus: g.dropoutStatus, registeredBy: 'AGP registry import', registeredOn: '',
    });
  });
  // SAMPLE girls: top each centre up to its 15–20 enrolled-student target (program structure).
  // They are flagged `sample: true` and labelled in the UI so they're never mistaken for real records.
  const sampleFirst = ['Aarti', 'Bharti', 'Chanda', 'Deepa', 'Gita', 'Hema', 'Indu', 'Juhi', 'Kajal', 'Lalita', 'Mala', 'Neelam', 'Pinki', 'Rupa', 'Sarita', 'Tara', 'Usha', 'Vandana', 'Anita', 'Bindu', 'Champa', 'Durga', 'Gauri', 'Kavita', 'Leela', 'Meena', 'Nandini', 'Parvati', 'Radha', 'Sita'];
  const sampleFathers = ['Ramesh', 'Suresh', 'Mahesh', 'Dinesh', 'Rajesh', 'Mukesh', 'Naresh', 'Umesh', 'Ganesh', 'Kamlesh'];
  const [minS, maxS] = programs[0].targets.studentsPerCentre;
  locsOf('AGP').forEach((loc) => {
    const enrolled = beneficiaries.filter((b) => b.location === loc.id && b.status === 'Enrolled').length;
    const target = int(minS, maxS);
    for (let k = enrolled; k < target; k++) {
      beneficiaries.push({
        id: 'BEN' + pad(bc++, 4), name: `${pick(sampleFirst)} Kumari`, gender: 'Female', age: int(11, 16), program: 'AGP', location: loc.id,
        grade: pick(['Class 6', 'Class 7', 'Class 8', 'Class 9']), status: 'Enrolled', community: pick(['SC', 'OBC', 'General']),
        father: `${pick(sampleFathers)} ${pick(['Ravidas', 'Manjhi', 'Paswan', 'Chaudhary', 'Yadav'])}`, mother: '', mobile: phone(), aadhaarLast4: '',
        enrolledOn: '', remarks: 'Sample record (dummy data)', sample: true,
        panchayat: loc.panchayat, block: loc.block, district: loc.district, school: '', dob: '', gradeUpgraded: '', tc: '', bankAccount: '', dropoutStatus: '', registeredBy: 'Sample data', registeredOn: '',
      });
    }
    loc.students = beneficiaries.filter((b) => b.location === loc.id && b.status === 'Enrolled').length;
  });
  // AGP roll codes (BK2501, BK2502 …): per village + enrolment year, in register order — real girls first, then sample girls
  {
    const used = [];
    beneficiaries.filter((b) => b.program === 'AGP' && b.location).forEach((b) => {
      b.rollCode = nextRollCode(agpCentreById[b.location].code, b.enrolledOn, used);
      used.push(b.rollCode);
    });
  }
  addBen('LLP', 84); addBen('SMB', 62); addBen('DIG', 48);

  /* ---------- field activities (monthly entry) ---------- */
  const months = [4, 5, 6, 7, 8, 9];
  const monthWeight = { 4: .8, 5: 1, 6: .7, 7: 1.1, 8: 1, 9: .6 };
  const activities = [];
  let ac = 1;
  const statusFor = (m) => (m === 9 ? weighted([['Submitted', 5], ['Draft', 2], ['Verified', 2]]) : weighted([['Verified', 9], ['Submitted', 1]]));
  programs.forEach((p) => {
    if (p.id === 'AGP') return; // AGP has its own monthly village entries below
    const locs = locsOf(p.id);
    const perMonth = { LLP: 9, SMB: 7, DIG: 6 }[p.id];
    months.forEach((m) => {
      const n = Math.max(1, Math.round(perMonth * monthWeight[m]));
      for (let i = 0; i < n; i++) {
        const values = {};
        p.indicators.forEach((ind) => {
          const w = monthWeight[m];
          if (ind.kind === 'metric') values[ind.key] = Math.round(ind.max * (0.55 + R() * 0.45));
          else values[ind.key] = R() < 0.25 ? 0 : Math.max(0, Math.round(int(0, ind.max) * (w > 1 ? 1 : w + 0.2)));
        });
        if (p.id === 'SMB') values.points = values.books * 85 + 40;
        const loc = pick(locs);
        const facilitator = pick(p.facilitators);
        activities.push({
          id: 'ACT' + pad(ac++, 4), date: iso(2026, m, m === 9 ? int(1, 18) : int(1, 28)), program: p.id, location: loc.id,
          facilitator, values, status: statusFor(m),
          remarks: pick(['', '', 'Good participation', 'Session shortened due to weather', 'Parents joined the session', 'Materials restocked', '']),
          createdBy: facilitator,
        });
      }
    });
  });

  /* AGP — one monthly entry per active village (Apr 2025 – Sep 2026), as in the AGP MIS spec.
     Real: Adolescent Girls Enrollment (dated enrolments), 8th / 10th Pass-Out (pass-out lists,
     counted in April of the pass-out year). Sample: the other nine KPIs. */
  {
    const agp = programs.find((p) => p.id === 'AGP');
    const centres = locsOf('AGP').filter((l) => l.status === 'Active');
    const ym = [];
    for (let y = 2025, m = 4; y < 2026 || m <= 9; m === 12 ? (y++, m = 1) : m++) ym.push([y, m]);
    const countWhere = (list, fn) => list.filter(fn).length;
    centres.forEach((loc) => {
      const facilitator = loc.facilitator; // the centre's CF
      const size = Math.min(1, loc.students / 20); // scale sample activity to centre size
      ym.forEach(([y, m]) => {
        const key = `${y}-${String(m).padStart(2, '0')}`;
        const fyStart = m === 4 || m === 5;
        const n = (max, p = 1) => (R() < p ? Math.round(int(0, max) * (0.4 + 0.6 * size)) : 0);
        const values = {
          baseline: fyStart ? Math.max(1, Math.round(int(4, 15) * (0.4 + 0.6 * size))) : 0,
          orientation: fyStart ? int(1, 2) : n(1, 0.25),
          sports: n(1, 0.35),
          library: Math.max(1, n(8)),
          hem: Math.max(2, n(12)),
          parenting: n(1, 0.3),
          exposure: n(1, 0.25),
          reenroll: n(2, 0.3),
          schemes: n(3, 0.4),
          enrollment: countWhere(agpData.enrolments, (e) => e.village === loc.name && e.month === key),
          pass8: m === 4 ? countWhere(agpData.passouts, (p) => p.village === loc.name && p.year === y && p.cls === 'Class 8') : 0,
          pass10: m === 4 ? countWhere(agpData.passouts, (p) => p.village === loc.name && p.year === y && p.cls === 'Class 10') : 0,
        };
        const latest = y === 2026 && m === 9;
        activities.push({
          id: 'ACT' + pad(ac++, 4), date: iso(y, m, latest ? int(10, 18) : int(24, 28)), program: 'AGP', location: loc.id,
          facilitator, values,
          status: latest ? weighted([['Submitted', 5], ['Draft', 2], ['Verified', 2]]) : y === 2026 && m === 8 ? weighted([['Verified', 4], ['Submitted', 1]]) : 'Verified',
          remarks: 'Sample numbers except enrolment and pass-outs (real).',
          createdBy: facilitator,
        });
      });
    });
  }
  activities.sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- session reflections ---------- */
  const happened = ['Group discussion on goal-setting; most participants shared ideas.', 'Quiz round held; two teams tied for first place.', 'Assessment conducted for newly registered participants.', 'Volunteers led the session independently.', 'Parents attended and asked about next steps.', 'Hands-on practice with worksheets and games.', 'Short role play on everyday problem-solving.', 'Art corner set up; children displayed their work.', 'Online safety demo followed by Q&A.', 'Reviewed last month\'s action points with the group.'];
  const quotes = ['Coordinator appreciated the progress and requested more sessions.', 'Head teacher asked for extra materials next term.', 'Supportive; would like weekly updates.', 'Teacher offered to co-facilitate on Fridays.', 'Local leader offered space for community events.', 'Head teacher welcomed a partner visit next month.', 'Staff report better attendance since the sessions began.', ''];
  const agpQuotes = ['Ward member appreciated the sessions and offered the panchayat bhawan for meetings.', 'Parents asked for more sessions before the board exams.', 'Anganwadi worker will help trace girls who stopped coming.', 'Mothers want a session on health and hygiene next month.', 'Mukhiya promised help with scheme applications.', 'Group leader says girls now speak up more in meetings.', 'Parents agreed to let girls attend the exposure visit.', 'Community wants the centre to stay open on Sundays.'];
  const reflections = [];
  let rc = 1;
  programs.forEach((p) => {
    const locs = locsOf(p.id);
    const count = { AGP: 30, LLP: 32, SMB: 26, DIG: 24 }[p.id];
    for (let i = 0; i < count; i++) {
      const m = weighted([[4, 3], [5, 3], [6, 1], [7, 3], [8, 3], [9, 2]]);
      reflections.push({
        id: 'REF' + pad(rc++, 4), date: iso(2026, m, m === 9 ? int(1, 18) : int(1, 28)), program: p.id, location: pick(locs).id,
        facilitator: pick(p.facilitators), agenda: pick(masters.agendas),
        activity: pick(masters.activityTypes),
        hmPresent: weighted([['Yes', 3], ['No', 1]]), nodalPresent: weighted([['Yes', 2], ['No', 1]]),
        students: int(10, 38), grades: pick(p.id === 'AGP' ? ['Class 7', 'Class 8', 'Class 9', 'Class 10'] : ['Class 3', 'Class 4', 'Class 5', 'Class 3–5', 'Class 6–8']),
        condition: weighted([['Poor', 1], ['Fair', 2], ['Good', 4], ['Excellent', 2]]), booksArranged: weighted([['Yes', 3], ['Partial', 2], ['No', 1]]),
        lendingActive: weighted([['Yes', 1], ['No', 1]]), happened: pick(happened), quote: pick(p.id === 'AGP' ? agpQuotes : quotes),
        followUp: R() < 0.22 ? 'Yes' : 'No',
      });
    }
  });
  reflections.sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- donors & grants ---------- */
  const donors = [
    { id: 'DNR001', name: 'Northbridge Foundation', type: 'Foundation', contact: 'Charlotte Evans', email: 'grants@northbridge.example.org', phone: '9000010101', city: 'New Delhi', since: '2023-04-01', status: 'Active', notes: 'Primary funder for the Digital Library & Literacy Program. Quarterly reports due.' },
    { id: 'DNR002', name: 'Brightpath Reading Trust', type: 'Foundation', contact: 'Rahul Bansal', email: 'programs@brightpath.example.org', phone: '9000010202', city: 'New Delhi', since: '2026-04-15', status: 'Active', notes: 'Funds the Padho Abhiyan reading campaign in East Delhi.' },
    { id: 'DNR003', name: 'Sunrise Industries CSR', type: 'CSR', contact: 'Kavya Reddy', email: 'csr@sunrise.example.com', phone: '9000010303', city: 'Delhi', since: '2024-06-01', status: 'Active', notes: 'Supports the Adolescent Girls Program — girls re-enrolment.' },
    { id: 'DNR004', name: 'Horizon Tech CSR', type: 'CSR', contact: 'Michael Chen', email: 'csr@horizontech.example.com', phone: '9000010404', city: 'New Delhi', since: '2025-06-20', status: 'Active', notes: 'Computer labs and UPS for Digital Saathi.' },
    { id: 'DNR005', name: 'Yamuna Education Trust', type: 'Foundation', contact: 'Tarun Khurana', email: 'office@yamunatrust.example.org', phone: '9000010505', city: 'Delhi', since: '2022-11-01', status: 'Active', notes: 'Books and stationery grants.' },
    { id: 'DNR006', name: 'Kindred Giving Circle', type: 'Individual', contact: 'Isabella Moore', email: 'isabella@example.com', phone: '9000010606', city: 'New Delhi', since: '2025-01-10', status: 'Active', notes: 'Monthly individual giving pool.' },
    { id: 'DNR007', name: 'State Education Department (MoU)', type: 'Government', contact: 'Programme Cell', email: 'mou.cell@example.gov.in', phone: '9000010707', city: 'Delhi', since: '2024-08-01', status: 'Active', notes: 'MoU for school access; in-kind support.' },
    { id: 'DNR008', name: 'Lumen Foundation', type: 'International', contact: 'Oliver Hughes', email: 'oliver@lumen.example.org', phone: '9000010808', city: 'London', since: '2026-07-01', status: 'Prospect', notes: 'Proposal for Adolescent Girls Program scale-up under review.' },
    { id: 'DNR009', name: 'Seva Networks', type: 'CSR', contact: 'Charu Pillai', email: 'impact@seva.example.com', phone: '9000010909', city: 'Delhi', since: '2023-02-01', status: 'Lapsed', notes: 'Last grant closed Mar 2025.' },
    { id: 'DNR010', name: 'Anonymous Individual Donor', type: 'Individual', contact: 'Donor (anonymous)', email: 'donor.anon@example.com', phone: '9000011010', city: 'New Delhi', since: '2025-10-02', status: 'Active', notes: 'Sponsors 20 girls annually.' },
  ];
  const grants = [
    { id: 'GRT001', title: 'School Libraries 2026-27', donor: 'DNR001', program: 'LLP', amount: 4800000, received: 2400000, utilised: 1860000, start: '2026-04-01', end: '2027-03-31', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-15' },
    { id: 'GRT002', title: 'Community Reading Campaign', donor: 'DNR002', program: 'SMB', amount: 3200000, received: 1600000, utilised: 1210000, start: '2026-05-01', end: '2027-04-30', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-31' },
    { id: 'GRT003', title: 'Girls Re-enrolment Drive', donor: 'DNR003', program: 'AGP', amount: 2750000, received: 2062500, utilised: 1725000, start: '2025-10-01', end: '2026-09-30', status: 'Active', frequency: 'Half-yearly', nextReport: '2026-09-30' },
    { id: 'GRT004', title: 'Digital Labs – Phase 2', donor: 'DNR004', program: 'DIG', amount: 1850000, received: 925000, utilised: 610000, start: '2025-07-01', end: '2027-06-30', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-10' },
    { id: 'GRT005', title: 'Books & Stationery Support', donor: 'DNR005', program: 'LLP', amount: 600000, received: 600000, utilised: 540000, start: '2026-01-01', end: '2026-12-31', status: 'Active', frequency: 'Annual', nextReport: '2026-12-31' },
    { id: 'GRT006', title: 'Sponsor-a-Girl 2026', donor: 'DNR006', program: 'AGP', amount: 480000, received: 320000, utilised: 290000, start: '2026-01-01', end: '2026-12-31', status: 'Active', frequency: 'Annual', nextReport: '2026-12-31' },
    { id: 'GRT007', title: 'Adolescent Girls Program Scale-up (Proposal)', donor: 'DNR008', program: 'AGP', amount: 6500000, received: 0, utilised: 0, start: '2027-01-01', end: '2029-12-31', status: 'Proposal', frequency: 'Quarterly', nextReport: '' },
    { id: 'GRT008', title: 'Library Pilot 2023-25', donor: 'DNR009', program: 'LLP', amount: 1500000, received: 1500000, utilised: 1500000, start: '2023-04-01', end: '2025-03-31', status: 'Closed', frequency: 'Quarterly', nextReport: '' },
    { id: 'GRT009', title: 'Girls Sponsorship FY26', donor: 'DNR010', program: 'AGP', amount: 240000, received: 240000, utilised: 150000, start: '2025-10-01', end: '2026-09-30', status: 'Active', frequency: 'Annual', nextReport: '2026-09-30' },
  ];

  /* ---------- roles & users ---------- */
  const roles = [
    { id: 'super_admin', name: 'Super Admin', system: true, description: 'Full access to every module, users, roles and settings.', permissions: perms({ '*': 'vcedx' }) },
    { id: 'program_manager', name: 'Program Manager', system: true, description: 'Manages programs, field data and reports. Can view users and audit log.', permissions: perms({ '*': 'vcedx', users: 'v', roles: 'v', audit: 'vx', settings: 'v', donors: 'vx' }) },
    { id: 'me_officer', name: 'M&E Officer', system: false, description: 'Monitors data quality — verifies activity entries and builds reports.', permissions: perms({ dashboard: 'vx', programs: 'vx', beneficiaries: 'vcex', schools: 'vcex', activities: 'vcex', reflections: 'vcex', reports: 'vx', audit: 'v' }) },
    { id: 'facilitator', name: 'Field Facilitator', system: false, description: 'Enters field activities, reflections and beneficiary records for assigned programs.', permissions: perms({ dashboard: 'v', beneficiaries: 'vce', schools: 'v', activities: 'vce', reflections: 'vce' }) },
    { id: 'finance', name: 'Finance & Fundraising', system: false, description: 'Manages donors, grants and utilisation; exports financial reports.', permissions: perms({ dashboard: 'vx', programs: 'v', donors: 'vcedx', reports: 'vx' }) },
    { id: 'viewer', name: 'Board / Viewer', system: false, description: 'Read-only access to dashboard and reports.', permissions: perms({ dashboard: 'vx', programs: 'v', reports: 'vx' }) },
  ];
  const U = (id, name, email, role, programs, designation, lastLogin, created, status = 'Active') => ({ id, name, email, phone: '90000' + id.slice(-5).replace(/\D/g, '0').padStart(5, '0'), role, programs, designation, status, password: 'demo123', lastLogin, created });
  const users = [
    U('USR001', 'Aditi Kapoor', 'admin@karunodaya.in', 'super_admin', [], 'Executive Director', '2026-09-19T09:12:00', '2024-04-01'),
    U('USR002', 'Elena Rossi', 'elena@karunodaya.in', 'program_manager', [], 'Program Manager – Education', '2026-09-18T17:40:00', '2024-04-10'),
    U('USR003', 'Vikram Choudhary', 'vikram@karunodaya.in', 'me_officer', [], 'M&E Officer', '2026-09-19T08:05:00', '2024-06-15'),
    U('USR004', 'James Anderson', 'finance@karunodaya.in', 'finance', [], 'Finance & Fundraising Lead', '2026-09-17T11:22:00', '2024-05-02'),
    U('USR005', 'Meera Nair', 'meera@karunodaya.in', 'facilitator', ['AGP'], 'Community Facilitator', '2026-09-18T15:10:00', '2025-01-05'),
    U('USR006', 'Arjun Malhotra', 'arjun@karunodaya.in', 'facilitator', ['LLP'], 'Library Facilitator', '2026-09-19T07:45:00', '2025-04-01'),
    U('USR007', 'Olivia Brown', 'olivia@karunodaya.in', 'facilitator', ['SMB'], 'Block Facilitator – Shahdara', '2026-09-16T16:30:00', '2026-04-20'),
    U('USR008', 'Ethan Walker', 'ethan@karunodaya.in', 'facilitator', ['DIG'], 'Digital Facilitator', '2026-09-15T12:00:00', '2025-07-01'),
    U('USR009', 'Kabir Sethi', 'kabir@karunodaya.in', 'facilitator', ['LLP', 'DIG'], 'Library Facilitator', '2026-09-18T10:05:00', '2025-04-01'),
    U('USR010', 'Hannah Schmidt', 'board@karunodaya.in', 'viewer', [], 'Trustee', '2026-09-01T19:00:00', '2024-04-01'),
    U('USR011', 'Nikhil Joshi', 'nikhil@karunodaya.in', 'facilitator', ['LLP'], 'Library Facilitator', '2026-05-30T13:00:00', '2025-04-01', 'Inactive'),
  ];

  /* ---------- audit log ---------- */
  const audit = [];
  const auditUsers = ['Aditi Kapoor', 'Elena Rossi', 'Vikram Choudhary', 'Meera Nair', 'Arjun Malhotra', 'Olivia Brown', 'James Anderson', 'Kabir Sethi'];
  const auditActs = [['Created', 'activities', 'Field activity'], ['Updated', 'beneficiaries', 'Beneficiary'], ['Created', 'reflections', 'Session reflection'], ['Verified', 'activities', 'Field activity'], ['Exported', 'reports', 'Monthly Progress Report'], ['Login', 'auth', 'Signed in'], ['Updated', 'donors', 'Grant'], ['Created', 'beneficiaries', 'Beneficiary'], ['Deleted', 'reflections', 'Session reflection']];
  for (let i = 0; i < 48; i++) {
    const a = pick(auditActs);
    const d = new Date(2026, 8, 19, 9, 30); d.setMinutes(d.getMinutes() - i * int(40, 260));
    audit.push({ id: 'AUD' + pad(i + 1, 5), at: d.toISOString(), user: pick(auditUsers), action: a[0], module: a[1], record: a[1] === 'auth' ? '—' : (a[1] === 'activities' ? 'ACT' : a[1] === 'beneficiaries' ? 'BEN' : a[1] === 'reflections' ? 'REF' : a[1] === 'donors' ? 'GRT' : 'RPT') + pad(int(1, 240), 4), detail: a[2] });
  }

  const org = {
    name: 'Karunodaya Foundation', short: 'KF', tagline: 'Quality Education & Adolescent Empowerment', regNo: 'DL/2012/0000000', pan: 'AAATX0000X',
    reg12A: 'Yes', reg80G: 'Yes', fcra: 'Applied', address: 'Sector 6, Dwarka, New Delhi – 110075', email: 'info@karunodaya.in', phone: '011-00000000',
    website: 'www.karunodaya.in', fyStart: 'April', currency: 'INR',
  };

  return { version: 3, org, masters, programs, schools, beneficiaries, activities, reflections, donors, grants, roles, users, audit, savedReports: [] };
}

const SEED = generate();

/** A fresh deep copy of the deterministic demo dataset. */
export function buildSeed(): DB {
  return JSON.parse(JSON.stringify(SEED)) as DB;
}
