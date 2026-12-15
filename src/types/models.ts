/* Data model for the mock CRM database (persisted to localStorage). */

export const MODULES = [
  'dashboard', 'programs', 'beneficiaries', 'schools', 'activities', 'reflections',
  'donors', 'reports', 'users', 'roles', 'audit', 'settings',
] as const;
export type ModuleKey = (typeof MODULES)[number];

export const ACTIONS = ['view', 'create', 'edit', 'delete', 'export'] as const;
export type Action = (typeof ACTIONS)[number];
export type Permission = Record<Action, boolean>;
export type PermissionMap = Record<ModuleKey, Permission>;

export interface Indicator {
  key: string;
  label: string;
  kind: 'count' | 'metric';
  max?: number;
  [extra: string]: unknown;
}

export interface Program {
  id: string;
  name: string;
  full: string;
  slot: number;
  lead: string;
  start: string;
  end: string;
  status: string;
  district: string;
  locationType: string;
  description: string;
  facilitators: string[];
  indicators: Indicator[];
  [extra: string]: unknown;
}

export interface School {
  id: string;
  name: string;
  type: string;
  program: string;
  block: string;
  village: string;
  district: string;
  head: string;
  contact: string;
  students: number | string;
  library: string;
  computerLab: string;
  status: string;
  since: string;
  panchayat?: string;
  /** AGP village code used in roll codes, e.g. BK */
  code?: string;
  /** AGP centres: community facilitator (CF) and the 2 peer leaders */
  facilitator?: string;
  peerLeaders?: string[];
  /** field names whose values are sample (dummy) data */
  sampleFields?: string[];
}

export interface Beneficiary {
  id: string;
  name: string;
  gender: string;
  age: number | string;
  program: string;
  location: string;
  grade: string;
  status: string;
  community: string;
  father: string;
  mother: string;
  mobile: string;
  aadhaarLast4: string;
  enrolledOn: string;
  remarks: string;
  /** true for dummy records added to fill program targets (AGP) */
  sample?: boolean;
  /** AGP unique student ID: village code + enrolment year + roll number, e.g. BK2501 */
  rollCode?: string;
  /* AGP registration fields (MASTER_DATA layout) */
  panchayat?: string;
  block?: string;
  district?: string;
  /** school / college with UDISE code */
  school?: string;
  dob?: string;
  gradeUpgraded?: string;
  /** transfer certificate: Yes / No */
  tc?: string;
  /** bank account: Yes / No */
  bankAccount?: string;
  /** Re-Enrolled / Drop-out / Migrated */
  dropoutStatus?: string;
  registeredBy?: string;
  registeredOn?: string;
  [extra: string]: unknown;
}

export interface Activity {
  id: string;
  date: string;
  program: string;
  location: string;
  facilitator: string;
  values: Record<string, number>;
  status: string;
  remarks: string;
  createdBy: string;
  [extra: string]: unknown;
}

export interface Reflection {
  id: string;
  date: string;
  program: string;
  location: string;
  facilitator: string;
  agenda: string;
  activity: string;
  hmPresent: string;
  nodalPresent: string;
  students: number | string;
  grades: string;
  condition: string;
  booksArranged: string;
  lendingActive: string;
  happened: string;
  quote: string;
  followUp: string;
  [extra: string]: unknown;
}

export interface Donor {
  id: string;
  name: string;
  type: string;
  contact: string;
  email: string;
  phone: string;
  city: string;
  since: string;
  status: string;
  notes: string;
  [extra: string]: unknown;
}

export interface Grant {
  id: string;
  title: string;
  donor: string;
  program: string;
  amount: number;
  received: number;
  utilised: number;
  start: string;
  end: string;
  status: string;
  frequency: string;
  nextReport: string;
  [extra: string]: unknown;
}

export interface Role {
  id: string;
  name: string;
  system: boolean;
  description: string;
  permissions: PermissionMap;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  /** program ids the user may see; empty = all programs */
  programs: string[];
  designation: string;
  status: string;
  password: string;
  lastLogin: string;
  created: string;
  [extra: string]: unknown;
}

export interface AuditEntry {
  id: string;
  at: string;
  user: string;
  action: string;
  module: string;
  record: string;
  detail: string;
}

export interface Org {
  name: string;
  short: string;
  tagline: string;
  regNo: string;
  pan: string;
  reg12A: string;
  reg80G: string;
  fcra: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  fyStart: string;
  currency: string;
  [extra: string]: unknown;
}

export interface Masters {
  blocks: string[];
  agendas: string[];
  activityTypes: string[];
  grades: string[];
  conditions: string[];
  communities: string[];
  donorTypes: string[];
  [extra: string]: string[];
}

export interface SavedReport {
  id: string;
  name: string;
  [extra: string]: unknown;
}

export interface DB {
  version: number;
  org: Org;
  masters: Masters;
  programs: Program[];
  schools: School[];
  beneficiaries: Beneficiary[];
  activities: Activity[];
  reflections: Reflection[];
  donors: Donor[];
  grants: Grant[];
  roles: Role[];
  users: User[];
  audit: AuditEntry[];
  savedReports: SavedReport[];
}

/** Collections that hold arrays of records with an `id`. */
export type Collection = {
  [K in keyof DB]: DB[K] extends Array<{ id: string }> ? K : never;
}[keyof DB];
export type RecordOf<C extends Collection> = DB[C][number];
