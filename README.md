# Karunodaya Foundation — NGO CRM mockup

Clickable, fully working front-end mockup built with **React 18 + TypeScript + Vite**. Records you add,
edit or delete are saved in the browser's localStorage, so they persist between sessions.

> **⚠ Contains real personal data (AGP).** The AGP (Adolescent Girls Program) centres and girls' records
> (names, fathers' names, mobile numbers, villages in Gaya, Bihar) are imported from the program's
> registry spreadsheet into `src/data/agp/agp-data.json`. Keep this repository **private** and don't
> deploy it publicly. Aadhaar and bank account numbers are never imported.

Everything else is **temporary mock data**: LLP, Sambhodi and Digital Saathi (currently hidden), donors, users and
session reflections use invented names, Delhi localities and dummy `90000 xxxxx` phone numbers.
For AGP, the *Adolescent Girls Enrollment* and *8th / 10th Pass-Out* KPIs come from the real
enrolment dates and pass-out lists; the other nine AGP KPI numbers and the facilitator names are
sample values until real monthly entries are added in *Field Activities*.

## Only AGP is switched on (for now)
`ACTIVE_PROGRAMS` in `src/config/programs.ts` lists the programs the app shows — currently only `'AGP'`.
Records, centres, activities, reflections, grants, dashboards, reports and filters of the other programs
are hidden for every user (the data stays in the database). Add `'LLP'`, `'SMB'` or `'DIG'` to bring one back.

**Sign-in** follows the same list: accounts limited to switched-off programs (arjun@, olivia@, ethan@, kabir@ in the
demo) can't sign in and are greyed out in the account picker (`signInBlock` in `src/store/auth.ts`).

`HIDDEN_MODULES` in the same file switches whole modules off — currently `'donors'` (the **Fundraising**
section: Donors & Grants). It disappears from the sidebar, search, notifications, dashboards and reports
for every role, and `/donors` shows "Access restricted". Remove the key to bring it back.

## AGP data and dashboard
- **Import / refresh:** `npm run import:agp -- path/to/AGP.xlsx` rewrites `src/data/agp/agp-data.json`
  (sheets used: `MASTER_DATA`, `Enrollement_2026`, `Passout_2026`, `CENTRE_INFO`). Village spelling
  fixes (e.g. Bikaiypur → Bakaipur) are listed at the top of `scripts/import-agp.mjs`. Columns are
  found by their **header names**, so re-ordered or added columns in the sheet are fine. The script
  prints warnings for rows it can't place (no village, no date). Then use *Settings → Data & backup →
  Reset demo data* in the app so the browser loads the new dataset.
- **Student registration** (facilitators): the *Register AGP student* button on *Beneficiaries*, the *Register
  student* button on the AGP dashboard, or `/beneficiaries?program=AGP&new=1` (the form only opens on click; the
  `new=1` is removed from the address after it opens). The form follows the
  registry's MASTER_DATA columns — name, DOB (fills in age), village / centre (fills in panchayat,
  block, district), school / college with UDISE code, class and class upgraded to, father's / mother's
  name, mobile, Aadhaar, TC, status, drop-out status, date of enrolment, remarks — and
  records who registered the girl and when. **Only the last 4 digits of the Aadhaar number are saved.**
  Duplicate names at the same centre with the same father are blocked. Code:
  `src/pages/beneficiaries/agpRegistration.tsx`.
- **Roll codes (student IDs):** village code + 2-digit enrolment year + roll number, e.g. **BK2501**
  (Bakaipur, 2025, 1st girl), BK2502 … BK2510. Numbers run per village per year in register order and
  never change once assigned; girls with no enrolment date use 2025. Village codes: BK Bakaipur,
  CH Chanandih, GE Gendupur, MH Mahuari, MO Mohanpur, BE Bela, BH Bhagalpur, GO Ganokhar, GH Gehlore,
  BN Banshi Bigha, AM Amachouki — edit the `CENTRES` list in `scripts/import-agp.mjs` (logic:
  `src/lib/rollCode.ts`). Girls with no village in the sheet get no roll code until a village is set.
- **Dashboard:** sidebar *Dashboard → AGP Dashboard* (or `/dashboard?program=AGP`; AGP-only users
  land on it). It follows the AGP MIS spec: Financial Year / Month / Village / Facilitator filters, then
  a **reporting status** strip (months reported, centres that submitted the latest month, pending
  months) and three numbered sections: **1 · KPI scorecard** — the 12 KPIs in three themes (Enrolment
  & education, Learning & life skills, Family & community; `KPI_GROUPS` in `agpUtil.ts`), each with its
  total, change vs the same months last FY and an April→March sparkline; **2 · Trends** — one chosen KPI
  month by month (vs last FY) and by village; **3 · Summary tables** — Monthly (Apr–Mar), Village-wise and
  Facilitator-wise, grouped by theme, shaded by value, with a TOTAL row. Excel / PDF export.
- **Girls registry tab** (`/dashboard?program=AGP&view=registry`): Village / Class / Status / Records
  filters (Records → Real records only hides the sample girls), then five numbered sections: **1 · Registry
  overview** (registered, enrolled, dropouts, migrated, passed out with rates and share bars);
  **2 · Where the girls are** (by village and by class, stacked by status); **3 · Enrolment and outcomes
  over time** (enrolments by month, pass-outs by year); **4 · Status by centre and class** (centre table
  with target check and enrolment-rate bars, class × status table); **5 · Dropout follow-up** (the
  village-wise list with roll codes and mobiles). Every number opens the girls behind it; Excel export.
- **Program structure** (Monthly KPIs tab): targets from the program overview — 11 centres, 2 peer leaders
  per centre (22), 5 community facilitators, 15–20 students per centre (165–220) — against the records.
  The registry has no CF, peer-leader or contact details, so those are **sample values**, and **sample
  girls** (`sample: true`, tagged "sample" in lists) top each centre up to 15–20 enrolled. Use the
  registry's *Data → Real records only* filter for the real figures. Targets live in the AGP program's
  `targets` field in `src/data/seed.ts`.
- **Drill-down:** click any KPI card or table row for a detail panel — a KPI by month / village /
  facilitator (plus the girls behind the enrolment and pass-out numbers), a village's girls, classes,
  KPIs and entries, a facilitator's villages and entries, or a month's village entries. Each panel can
  apply its village / month / facilitator as a dashboard filter.
- **Centres** (*Schools & Centres*): AGP centres have their own form — centre code (2 letters, unique, locked
  once saved; it starts every roll code), panchayat, block, district, community facilitator, CF contact and peer
  leaders. The list shows live enrolled / registered counts; library and computer-lab fields are hidden for AGP.
- **Monthly entry:** *Field Activities → Add* with program Adolescent Girls Program — one entry per village per
  month with the 12 KPI numbers (a second entry for the same village and month is blocked).

## Run it
Requires Node.js 18+.

```
npm install
npm run dev        # dev server with hot reload → http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # TypeScript only
```

Fonts load from Google Fonts. Excel (SheetJS) and PDF (jsPDF) export are bundled but split into
separate chunks that only download the first time someone exports.

The original no-build HTML/JS mockup is kept in `legacy/` for reference (open `legacy/index.html`).

## Tailwind CSS
Tailwind v4 runs through the Vite plugin alongside the existing design system (`src/styles/common.css`).

- Every utility is prefixed with **`tw:`** so it can't clash with existing classes:
  `className="tw:flex tw:gap-4 tw:md:grid-cols-2 tw:hover:bg-brand-hover"`.
- Tailwind's reset (Preflight) is **not** included; `common.css` still sets the base styles.
- Theme colours map to the CSS tokens and follow the theme switcher: `brand`, `brand-soft`, `accent`,
  `ink`/`ink-2`/`ink-3`, `surface`/`surface-2`/`surface-3`, `page`, `border`, `good`/`warn`/`bad`/`info`
  (+ `-soft`), `series-1`…`8`. Plus `font-head`, `rounded-card`, `rounded-control`, `shadow-card`.
  Tailwind's standard palette (`tw:bg-blue-500` …) works too.
- Config and token mapping: `src/styles/tailwind.css`. Write class names out in full — Tailwind can't
  see names assembled at runtime (`'tw:bg-' + color`).

## Themes
Pick one from the palette icon in the top bar, the sign-in page, or *Settings → Preferences*:

| Theme | Look |
|---|---|
| **Karunodaya** | Marigold, cream and charcoal with Montserrat/Lato — matches karunodaya.in |
| **Light** | Clean teal on white |
| **Karunodaya Dark** | Website marigold on warm charcoal |
| **Dark** (default) | Teal accents on dark grey |

## Demo logins (password `demo123`, click one on the sign-in page)

| User | Role | Sees |
|---|---|---|
| admin@karunodaya.in — Aditi Kapoor | Super Admin | everything |
| elena@karunodaya.in — Elena Rossi | Program Manager | all modules; users/roles read-only |
| vikram@karunodaya.in — Vikram Choudhary | M&E Officer | program data + verifies activity entries |
| finance@karunodaya.in — James Anderson | Finance & Fundraising | donors, grants, reports |
| meera@ / arjun@ / olivia@ / ethan@ / kabir@ | Field Facilitator | only their program's data |
| board@karunodaya.in — Hannah Schmidt | Board / Viewer | dashboard + reports, read-only |

Programs: **Adolescent Girls Program** (AGP — real data), **Digital Library & Literacy Program** (LLP),
**Sambhodi** (SMB — placeholder, replaces Padho Abhiyan), **Digital Saathi** (DIG — digital literacy).

## Structure
```
index.html                      Vite entry (applies the saved theme before first paint)
vite.config.ts, tsconfig*.json  build + TypeScript config (`@/` = `src/`)
src/
  main.tsx, App.tsx, routes.tsx app bootstrap + route table (one lazy-loaded route per module)
  types/models.ts               data model (Program, School, Beneficiary, Role, User, …)
  data/seed.ts                  anonymised, deterministic demo dataset
  store/                        db.ts (localStorage DB + useDb), auth.ts (login, permissions,
                                program scope + useAuth), theme.ts (4 themes + useTheme)
  lib/                          util.ts (formatting), dateRange.ts (presets, buckets),
                                export.ts (Excel / PDF / CSV / file import)
  config/nav.ts                 sidebar groups, module labels, href()
  components/
    ui/                         Icon, Modal/Drawer, dialogs (openDialog, confirm), toast, Dropdown,
                                Form builder (useForm), DataTable (useDataTable), DateRangePicker,
                                ExportButton, display helpers (Badge, ProgramChip, KpiTiles, PageHead…)
    charts/                     ChartCard (chart | table toggle, full-screen pop-out) on Chart.js
    crud/useCrud.tsx            generic list + form + detail + import/export page logic
    layout/                     AppLayout (sidebar, topbar, search, notifications, account menu),
                                ModuleGate (permission guard + notification banner)
  pages/<module>/               one folder per screen: <Module>Page.tsx + <module>.css
    login dashboard programs beneficiaries schools activities reflections
    donors reports users roles audit settings
  styles/                       common.css (design system, themes as tokens), tailwind.css
legacy/                         original no-build HTML/JS mockup
```

### Adding a module
1. Add the key to `MODULES` in `src/types/models.ts` (and default permissions in `src/data/seed.ts`).
2. Add it to `NAV` in `src/config/nav.ts` and to `PAGES` in `src/routes.tsx`.
3. Create `src/pages/<key>/<Key>Page.tsx`. For a record list, start from
   `pages/schools/SchoolsPage.tsx`, which uses `useCrud`.

## Date ranges & full-screen charts
Every list with dates (activities, reflections, beneficiaries, schools, donors, grants, users, audit log),
the dashboard and the reports have a **date-range picker**: Today, This week, Last 7 days, This month,
Last month, Last 30 days, This quarter, Last quarter, This / Last financial year (starts in the month set
in *Settings → Organisation*), This calendar year, All time, or a **custom** from–to range.
KPI tiles follow the range and show the change vs the previous period. Trend charts group by day, week or
month depending on how long the range is.

Every chart has a **⤢ full-screen** button: a large chart with its complete data table (with totals)
underneath, plus PNG, Excel and CSV downloads.

## Access model
Roles grant **view / create / edit / delete / export** per module (edit them in *Roles & Permissions*).
Each user also has a **program scope**: facilitators only ever see records for their programs.
Hidden modules disappear from the sidebar, and opening their URL directly shows an "Access restricted" page.
Every change is written to the *Audit Log*.

*Settings → Data & backup → Reset demo data* restores the original dataset.
