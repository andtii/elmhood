// Reporting a player (docs/design/accounts-and-profiles.md 7.2): POST /api/report from an account,
// at most REPORTS_AN_HOUR an hour; the reports listed for staff at /api/admin/reports. Kept by the
// Worker in D1 (deploy/cloudflare/src/players.ts) and in dev in a file (vite.config.ts
// `devAccounts`). Pure but for its store, tested (report.test.ts). What the page shares with it:
// reportTypes.ts.
import { jsonReply } from './api.ts';
import type { PlayerStore } from './accounts.ts';
import { staffOf } from './admin.ts';
import { cleanChat } from './chat.ts';
import { bodyOf, BROKEN, memberOf, refusal as refuse } from './member.ts';
import { isReason, NEARBY_MOST, NOTE_MOST, REPORTS_AN_HOUR, type ReportReason, type ReportRequest, type ReportShown } from './reportTypes.ts';
import type { AccountStore } from './signin.ts';

export const REPORT_MEMBERS = 'Att anmäla är för medlemmar. Skapa ett konto först.';

/** A report as it is stored: both public ids, the cleaned note, who stood near; `at` unix s. */
export type ReportRow = { reporter: string; target: string; reason: ReportReason; note: string; nearby: string[]; at: number };

/** Where reports live: D1 on elmhood.com, memory in the tests and in dev. */
export interface ReportStore {
    /** whether there is a player with this public id */
    known(pid: string): Promise<boolean>;
    /** how many reports `reporter` has made since then (unix s) */
    countSince(reporter: string, since: number): Promise<number>;
    add(r: ReportRow): Promise<void>;
    /** the newest first, at most `n` */
    list(n: number): Promise<ReportShown[]>;
}

const PID = /^p_[A-Za-z0-9]{10}$/;
/** How many reports the staff's list shows. */
const SHOWN = 200;

/** The whole of POST /api/report. `now` in ms. */
export async function handleReport(req: Request, players: PlayerStore, store: ReportStore, cfg: { contact?: string } = {}, now = Date.now()): Promise<Response> {
    if (req.method !== 'POST') return refuse(405, 'Fel metod.');
    const sec = Math.floor(now / 1000);
    const m = await memberOf(req, players, REPORT_MEMBERS, sec, cfg.contact);
    if (m instanceof Response) return m;
    const { p } = m;
    const body = await bodyOf<ReportRequest>(req, 8192);
    if (body instanceof Response) return body;
    const { target_pid: target, reason, note, nearby: stood } = body;
    if (typeof target !== 'string' || !PID.test(target) || !isReason(reason) || (note !== undefined && typeof note !== 'string')
        || (stood !== undefined && !Array.isArray(stood))) return BROKEN();
    if (target === p.pid) return refuse(400, 'Det är du.');
    if (!(await store.known(target))) return refuse(404, 'Hittar inte den spelaren.');
    if ((await store.countSince(p.pid, sec - 3600)) >= REPORTS_AN_HOUR) return refuse(429, 'Du har anmält många nyss. Vänta en stund.');
    const nearby = [...new Set((stood ?? []).filter((x): x is string => typeof x === 'string' && PID.test(x) && x !== p.pid))].slice(0, NEARBY_MOST);
    await store.add({ reporter: p.pid, target, reason, note: cleanChat(note ?? '', NOTE_MOST), nearby, at: sec });
    return jsonReply({ ok: true });
}

/** GET /api/admin/reports: the newest reports, for moderators and admins (signed in as for /api/admin). */
export async function handleReportList(req: Request, staff: Pick<AccountStore, 'session'>, store: ReportStore, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET') return refuse(405, 'Fel metod.');
    const s = await staffOf(req, staff, Math.floor(now / 1000));
    if (s instanceof Response) return s;
    return jsonReply({ reports: await store.list(SHOWN) });
}

/** Reports in memory, over a player store's rows (the tests; the dev middleware saves `rows`). */
export function memoryReportStore(people: () => { pid: string; name: string }[], rows: (ReportRow & { id: number })[] = []) {
    const nameOf = (pid: string | null) => people().find((x) => x.pid === pid)?.name ?? '';
    const store: ReportStore & { rows: typeof rows } = {
        rows,
        known: async (pid) => people().some((x) => x.pid === pid),
        countSince: async (reporter, since) => rows.filter((r) => r.reporter === reporter && r.at >= since).length,
        add: async (r) => { rows.push({ ...r, id: (rows.at(-1)?.id ?? 0) + 1 }); },
        list: async (n) => rows.slice(-n).reverse().map((r) => ({
            id: r.id, at: r.at, reason: r.reason, note: r.note, nearby: r.nearby,
            reporter: r.reporter || null, reporterName: nameOf(r.reporter), target: r.target, targetName: nameOf(r.target),
        })),
    };
    return store;
}
