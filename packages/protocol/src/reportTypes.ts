// Reporting a player (docs/design/accounts-and-profiles.md 7.2): what the page and the Worker share.
// The handlers are in report.ts (not exported from index.ts, as admin.ts).

export const REPORT_PATH = '/api/report';
/** The reports, for staff: a path under /api/admin, behind the same sign-in (section 35). */
export const REPORTS_ADMIN_PATH = '/api/admin/reports';

export type ReportReason = 'harassment' | 'name' | 'cheating' | 'tag' | 'other';
/** The reasons in the order the page offers them, in its words. */
export const REASONS: { value: ReportReason; label: string }[] = [
    { value: 'harassment', label: 'Trakasserier' },
    { value: 'name', label: 'Olämpligt namn' },
    { value: 'cheating', label: 'Fusk' },
    { value: 'tag', label: 'Tagg på väggen' },
    { value: 'other', label: 'Annat' },
];
/** Whether what a page sent is one of them. */
export const isReason = (x: unknown): x is ReportReason => REASONS.some((r) => r.value === x);

/** At most this many reports by one player an hour. */
export const REPORTS_AN_HOUR = 10;
/** The longest note, in characters (cleaned as a chat line is). */
export const NOTE_MOST = 500;
/** Who stood near the reporter: within this (m), in the last NEARBY_S seconds, at most NEARBY_MOST of them. */
export const NEARBY_M = 50;
export const NEARBY_S = 300;
export const NEARBY_MOST = 40;
/** A report is kept a year (s), then the daily cron deletes it. */
export const REPORT_KEEP_S = 365 * 24 * 3600;

/** POST /api/report. `nearby`: the public ids of those who stood near in the last 5 minutes. */
export type ReportRequest = { target_pid: string; reason: ReportReason; note?: string; nearby?: string[] };

/** A report as staff see it: names as they are now ('' for a player who is gone); `reporter` is null
 *  once the reporter has deleted their account. `at`: unix s. */
export type ReportShown = {
    id: number; at: number; reason: ReportReason; note: string; nearby: string[];
    reporter: string | null; reporterName: string; target: string; targetName: string;
};
