/* Programs switched on in the app. Records, dashboards, reports, filters and grants of any
   other program are hidden everywhere (the data stays in the database).
   To bring a program back, add its id here: 'AGP', 'LLP', 'SMB', 'DIG'. */
export const ACTIVE_PROGRAMS: string[] = ['AGP'];

/** Modules switched off for now — hidden from the sidebar, search, notifications, dashboards and
    reports for every role, and their URLs show "Access restricted". Remove a key to bring it back. */
export const HIDDEN_MODULES: string[] = ['donors']; // Fundraising (Donors & Grants)

export const isActiveProgram = (id?: string | null) => !!id && ACTIVE_PROGRAMS.includes(id);
