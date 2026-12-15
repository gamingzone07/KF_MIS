/* ==========================================================================
   Seed data — TEMPORARY MOCK DATA for the mockup only.
   Every program, indicator, person, place, number and note below is invented
   (Delhi locality names, dummy 90000-xxxxx phones). Deterministic so every
   reset produces the same demo dataset.
   ========================================================================== */
(function () {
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
  const MODULES = ['dashboard', 'programs', 'beneficiaries', 'schools', 'activities', 'reflections', 'donors', 'reports', 'users', 'roles', 'audit', 'settings'];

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
      id: 'AGP', name: 'Kishori Shakti', full: 'Adolescent Girls Empowerment Program', slot: 1, lead: 'Elena Rossi', start: '2024-07-01', end: '2027-06-30',
      status: 'Active', district: 'North West Delhi', locationType: 'Community Centre',
      description: 'Weekly life-skills, health and career sessions for adolescent girls at village community centres (mock program).',
      facilitators: ['Meera Nair', 'Sara Thompson', 'Ishita Rao', 'Fatima Khan', 'Ananya Iyer', 'Grace Miller'],
      indicators: [
        { key: 'lifeskills', label: 'Life-skills Sessions', kind: 'count', max: 6 },
        { key: 'health', label: 'Health & Hygiene Workshops', kind: 'count', max: 3 },
        { key: 'career', label: 'Career Guidance Sessions', kind: 'count', max: 2 },
        { key: 'remedial', label: 'Remedial Learning Classes', kind: 'count', max: 16 },
        { key: 'parents', label: 'Parent Meetings', kind: 'count', max: 3 },
        { key: 'newgirls', label: 'Girls Newly Registered', kind: 'count', max: 4 },
        { key: 'backtoschool', label: 'Girls Back to School', kind: 'count', max: 3 },
        { key: 'linkages', label: 'Welfare Scheme Linkages', kind: 'count', max: 4 },
        { key: 'arts', label: 'Sports & Arts Participants', kind: 'count', max: 30 },
      ],
    },
    {
      id: 'LLP', name: 'Pustak Mitra', full: 'School Library & Literacy Program', slot: 2, lead: 'Elena Rossi', start: '2025-01-01', end: '2027-12-31',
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
      id: 'RDC', name: 'Padho Abhiyan', full: 'Community Reading Campaign', slot: 3, lead: 'Vikram Choudhary', start: '2026-03-01', end: '2027-02-28',
      status: 'Active', district: 'East Delhi', locationType: 'School',
      description: 'Volunteer-led reading circles tracking books read and reading points per school (mock program).',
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
    blocks: ['Narela', 'Burari', 'Kanjhawala', 'Najafgarh', 'Dwarka', 'Kapashera', 'Shahdara', 'Mayur Vihar', 'Seelampur', 'Mehrauli', 'Saket', 'Hauz Khas'],
    agendas: ['Orientation', 'Classroom Session', 'Community Meeting', 'Assessment', 'Teacher Support', 'Parent Meeting', 'Review Visit', 'Event', 'Other'],
    activityTypes: ['Group Discussion', 'Storytelling', 'Quiz', 'Role Play', 'Art & Craft', 'Game-based Learning', 'Demonstration', 'Hands-on Practice', 'Presentation'],
    grades: ['Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'],
    conditions: ['Poor', 'Fair', 'Good', 'Excellent'],
    communities: ['SC', 'ST', 'OBC', 'General', 'Other'],
    donorTypes: ['CSR', 'Foundation', 'Individual', 'Government', 'International'],
  };

  /* ---------- locations (schools & centres) ---------- */
  const locDefs = {
    AGP: { type: 'Community Centre', district: 'North West Delhi', blocks: ['Narela', 'Burari', 'Kanjhawala'], names: ['Bawana', 'Narela', 'Burari', 'Holambi Kalan', 'Bakhtawarpur', 'Kanjhawala', 'Qutubgarh', 'Pooth Khurd', 'Auchandi', 'Ladpur'] },
    LLP: { type: null, district: 'South West Delhi', blocks: ['Najafgarh', 'Dwarka', 'Kapashera'], names: ['GMS Najafgarh', 'GMS Dhansa', 'GMS Jharoda Kalan', 'GMS Kakrola', 'GMS Chhawla', 'GMS Dichaon Kalan', 'GMS Palam', 'GMS Bijwasan', 'GMS Kapashera', 'GMS Samalka', 'GMS Mahipalpur', 'GPS Goyla Dairy', 'GPS Ujwa', 'GPS Nangli Sakrawati'] },
    RDC: { type: null, district: 'East Delhi', blocks: ['Shahdara', 'Mayur Vihar', 'Seelampur'], names: ['PS Kondli', 'PS Trilokpuri', 'UPS Khichripur', 'PS Kalyanpuri', 'PS Mandawali', 'UPS Seelampur', 'PS Welcome', 'PS Gokulpuri', 'PS Karawal Nagar', 'UPS Mustafabad'] },
    DIG: { type: null, district: 'South Delhi', blocks: ['Mehrauli', 'Saket', 'Hauz Khas'], names: ['GMS Mehrauli', 'GMS Chhatarpur', 'GMS Saidulajab', 'GPS Lado Sarai', 'GMS Fatehpur Beri', 'GPS Aya Nagar', 'GMS Sangam Vihar', 'GPS Tughlakabad', 'GPS Madangir'] },
  };
  const hmNames = ['Kartik Malik', 'Ira Chauhan', 'Gaurav Dahiya', 'Kavita Saini', 'Mohit Tyagi', 'Madhavi Rathee', 'Vikram Bhati', 'Shalmali Nagar', 'Deepak Kadian', 'Swati Gahlot', 'Harish Tanwar', 'Vrinda Dhankar', 'Maria Fernandes', 'Thomas George'];
  const schools = [];
  let sc = 1;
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
  addBen('AGP', 118); addBen('LLP', 84); addBen('RDC', 62); addBen('DIG', 48);

  /* ---------- field activities (monthly entry) ---------- */
  const months = [4, 5, 6, 7, 8, 9];
  const monthWeight = { 4: .8, 5: 1, 6: .7, 7: 1.1, 8: 1, 9: .6 };
  const activities = [];
  let ac = 1;
  const statusFor = (m) => (m === 9 ? weighted([['Submitted', 5], ['Draft', 2], ['Verified', 2]]) : weighted([['Verified', 9], ['Submitted', 1]]));
  programs.forEach((p) => {
    const locs = locsOf(p.id);
    const perMonth = { AGP: 8, LLP: 9, RDC: 7, DIG: 6 }[p.id];
    months.forEach((m) => {
      const n = Math.max(1, Math.round(perMonth * monthWeight[m]));
      for (let i = 0; i < n; i++) {
        const values = {};
        p.indicators.forEach((ind) => {
          const w = monthWeight[m];
          if (ind.kind === 'metric') values[ind.key] = Math.round(ind.max * (0.55 + R() * 0.45));
          else values[ind.key] = R() < 0.25 ? 0 : Math.max(0, Math.round(int(0, ind.max) * (w > 1 ? 1 : w + 0.2)));
        });
        if (p.id === 'RDC') values.points = values.books * 85 + 40;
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
  activities.sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- session reflections ---------- */
  const happened = ['Group discussion on goal-setting; most participants shared ideas.', 'Quiz round held; two teams tied for first place.', 'Assessment conducted for newly registered participants.', 'Volunteers led the session independently.', 'Parents attended and asked about next steps.', 'Hands-on practice with worksheets and games.', 'Short role play on everyday problem-solving.', 'Art corner set up; children displayed their work.', 'Online safety demo followed by Q&A.', 'Reviewed last month\'s action points with the group.'];
  const quotes = ['Coordinator appreciated the progress and requested more sessions.', 'Head teacher asked for extra materials next term.', 'Supportive; would like weekly updates.', 'Teacher offered to co-facilitate on Fridays.', 'Local leader offered space for community events.', 'Head teacher welcomed a partner visit next month.', 'Staff report better attendance since the sessions began.', ''];
  const reflections = [];
  let rc = 1;
  programs.forEach((p) => {
    const locs = locsOf(p.id);
    const count = { AGP: 30, LLP: 32, RDC: 26, DIG: 24 }[p.id];
    for (let i = 0; i < count; i++) {
      const m = weighted([[4, 3], [5, 3], [6, 1], [7, 3], [8, 3], [9, 2]]);
      reflections.push({
        id: 'REF' + pad(rc++, 4), date: iso(2026, m, m === 9 ? int(1, 18) : int(1, 28)), program: p.id, location: pick(locs).id,
        facilitator: pick(p.facilitators), agenda: pick(masters.agendas),
        activity: pick(masters.activityTypes),
        hmPresent: weighted([['Yes', 3], ['No', 1]]), nodalPresent: weighted([['Yes', 2], ['No', 1]]),
        students: int(10, 38), grades: pick(p.id === 'AGP' ? ['Class 7', 'Class 8', 'Class 9', 'Class 10'] : ['Class 3', 'Class 4', 'Class 5', 'Class 3–5', 'Class 6–8']),
        condition: weighted([['Poor', 1], ['Fair', 2], ['Good', 4], ['Excellent', 2]]), booksArranged: weighted([['Yes', 3], ['Partial', 2], ['No', 1]]),
        lendingActive: weighted([['Yes', 1], ['No', 1]]), happened: pick(happened), quote: pick(quotes),
        followUp: R() < 0.22 ? 'Yes' : 'No',
      });
    }
  });
  reflections.sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- donors & grants ---------- */
  const donors = [
    { id: 'DNR001', name: 'Northbridge Foundation', type: 'Foundation', contact: 'Charlotte Evans', email: 'grants@northbridge.example.org', phone: '9000010101', city: 'New Delhi', since: '2023-04-01', status: 'Active', notes: 'Primary funder for Pustak Mitra. Quarterly reports due.' },
    { id: 'DNR002', name: 'Brightpath Reading Trust', type: 'Foundation', contact: 'Rahul Bansal', email: 'programs@brightpath.example.org', phone: '9000010202', city: 'New Delhi', since: '2026-04-15', status: 'Active', notes: 'Funds the Padho Abhiyan reading campaign in East Delhi.' },
    { id: 'DNR003', name: 'Sunrise Industries CSR', type: 'CSR', contact: 'Kavya Reddy', email: 'csr@sunrise.example.com', phone: '9000010303', city: 'Delhi', since: '2024-06-01', status: 'Active', notes: 'Supports Kishori Shakti — girls re-enrolment.' },
    { id: 'DNR004', name: 'Horizon Tech CSR', type: 'CSR', contact: 'Michael Chen', email: 'csr@horizontech.example.com', phone: '9000010404', city: 'New Delhi', since: '2025-06-20', status: 'Active', notes: 'Computer labs and UPS for Digital Saathi.' },
    { id: 'DNR005', name: 'Yamuna Education Trust', type: 'Foundation', contact: 'Tarun Khurana', email: 'office@yamunatrust.example.org', phone: '9000010505', city: 'Delhi', since: '2022-11-01', status: 'Active', notes: 'Books and stationery grants.' },
    { id: 'DNR006', name: 'Kindred Giving Circle', type: 'Individual', contact: 'Isabella Moore', email: 'isabella@example.com', phone: '9000010606', city: 'New Delhi', since: '2025-01-10', status: 'Active', notes: 'Monthly individual giving pool.' },
    { id: 'DNR007', name: 'State Education Department (MoU)', type: 'Government', contact: 'Programme Cell', email: 'mou.cell@example.gov.in', phone: '9000010707', city: 'Delhi', since: '2024-08-01', status: 'Active', notes: 'MoU for school access; in-kind support.' },
    { id: 'DNR008', name: 'Lumen Foundation', type: 'International', contact: 'Oliver Hughes', email: 'oliver@lumen.example.org', phone: '9000010808', city: 'London', since: '2026-07-01', status: 'Prospect', notes: 'Proposal for Kishori Shakti scale-up under review.' },
    { id: 'DNR009', name: 'Seva Networks', type: 'CSR', contact: 'Charu Pillai', email: 'impact@seva.example.com', phone: '9000010909', city: 'Delhi', since: '2023-02-01', status: 'Lapsed', notes: 'Last grant closed Mar 2025.' },
    { id: 'DNR010', name: 'Anonymous Individual Donor', type: 'Individual', contact: 'Donor (anonymous)', email: 'donor.anon@example.com', phone: '9000011010', city: 'New Delhi', since: '2025-10-02', status: 'Active', notes: 'Sponsors 20 girls annually.' },
  ];
  const grants = [
    { id: 'GRT001', title: 'School Libraries 2026-27', donor: 'DNR001', program: 'LLP', amount: 4800000, received: 2400000, utilised: 1860000, start: '2026-04-01', end: '2027-03-31', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-15' },
    { id: 'GRT002', title: 'Community Reading Campaign', donor: 'DNR002', program: 'RDC', amount: 3200000, received: 1600000, utilised: 1210000, start: '2026-05-01', end: '2027-04-30', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-31' },
    { id: 'GRT003', title: 'Girls Re-enrolment Drive', donor: 'DNR003', program: 'AGP', amount: 2750000, received: 2062500, utilised: 1725000, start: '2025-10-01', end: '2026-09-30', status: 'Active', frequency: 'Half-yearly', nextReport: '2026-09-30' },
    { id: 'GRT004', title: 'Digital Labs – Phase 2', donor: 'DNR004', program: 'DIG', amount: 1850000, received: 925000, utilised: 610000, start: '2025-07-01', end: '2027-06-30', status: 'Active', frequency: 'Quarterly', nextReport: '2026-10-10' },
    { id: 'GRT005', title: 'Books & Stationery Support', donor: 'DNR005', program: 'LLP', amount: 600000, received: 600000, utilised: 540000, start: '2026-01-01', end: '2026-12-31', status: 'Active', frequency: 'Annual', nextReport: '2026-12-31' },
    { id: 'GRT006', title: 'Sponsor-a-Girl 2026', donor: 'DNR006', program: 'AGP', amount: 480000, received: 320000, utilised: 290000, start: '2026-01-01', end: '2026-12-31', status: 'Active', frequency: 'Annual', nextReport: '2026-12-31' },
    { id: 'GRT007', title: 'Kishori Shakti Scale-up (Proposal)', donor: 'DNR008', program: 'AGP', amount: 6500000, received: 0, utilised: 0, start: '2027-01-01', end: '2029-12-31', status: 'Proposal', frequency: 'Quarterly', nextReport: '' },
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
    U('USR007', 'Olivia Brown', 'olivia@karunodaya.in', 'facilitator', ['RDC'], 'Block Facilitator – Shahdara', '2026-09-16T16:30:00', '2026-04-20'),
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

  window.Seed = {
    MODULES,
    build() {
      return JSON.parse(JSON.stringify({ version: 3, org, masters, programs, schools, beneficiaries, activities, reflections, donors, grants, roles, users, audit, savedReports: [] }));
    },
  };
})();
