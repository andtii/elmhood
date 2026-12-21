import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAIN, SESSION_COOKIE, type Role } from './accounts.ts';
import { memoryAdminStore } from './admin.ts';
import { sha256Hex, type PlayerKind } from './jointoken.ts';
import { nameKey } from './names.ts';
import { handleReport, handleReportList, memoryReportStore, REPORT_MEMBERS } from './report.ts';
import { NEARBY_MOST, NOTE_MOST, REPORT_PATH, REPORTS_ADMIN_PATH, REPORTS_AN_HOUR, type ReportRequest, type ReportShown } from './reportTypes.ts';
import type { Via } from './signin.ts';

const ORIGIN = 'https://elmhood.com';
const T0 = 1_800_000_000;
const pid = (name: string) => `p_${name.padEnd(10, '0')}`;

async function town(...who: [string, PlayerKind, Role?, Via?][]) {
    const store = memoryAdminStore();
    for (const [name, kind, role = '', via = ''] of who) {
        await store.create({ id: `id-${name}`, pid: pid(name), kind, name, nameKey: nameKey(name), look: '', ...PLAIN, role }, await sha256Hex(`secret-${name}`), T0);
        if (via) {
            await store.dropSession(await sha256Hex(`secret-${name}`));
            await store.addSession(`id-${name}`, await sha256Hex(`secret-${name}`), T0, via);
        }
    }
    const reports = memoryReportStore(() => store.rows.players);
    let now = T0 * 1000;
    const report = async (as: string, body: Partial<ReportRequest> | string) => {
        const res = await handleReport(new Request(`${ORIGIN}${REPORT_PATH}`, {
            method: 'POST', headers: { cookie: `${SESSION_COOKIE}=secret-${as}`, origin: ORIGIN, 'content-type': 'application/json' },
            body: typeof body === 'string' ? body : JSON.stringify(body),
        }), store, reports, {}, now);
        return { status: res.status, body: (await res.json()) as { ok?: true; error?: string; code?: string } };
    };
    const list = async (as: string) => {
        const res = await handleReportList(new Request(`${ORIGIN}${REPORTS_ADMIN_PATH}`, { headers: { cookie: `${SESSION_COOKIE}=secret-${as}` } }), store, reports, now);
        return { status: res.status, body: (await res.json()) as { reports: ReportShown[]; error?: string } };
    };
    return { report, list, reports, later: (s: number) => { now += s * 1000; } };
}

test('report: an account reports a player; the note is cleaned and cut, the nearby are public ids', async () => {
    const t = await town(['ann', 'account'], ['bo', 'guest'], ['mod', 'account', 'moderator', 'passkey']);
    const note = `hen\u202e skriver\n\n  elaka saker ${'x'.repeat(NOTE_MOST)}`;
    const nearby = [pid('bo'), pid('ann'), 'nonsense', pid('bo'), ...Array.from({ length: 60 }, (_, i) => `p_${String(i).padStart(10, '0')}`)];
    const r = await t.report('ann', { target_pid: pid('bo'), reason: 'name', note, nearby });
    assert.deepEqual(r, { status: 200, body: { ok: true } });
    const row = t.reports.rows[0]!;
    assert.equal(row.reporter, pid('ann'));
    assert.equal(row.target, pid('bo'));
    assert.equal(row.reason, 'name');
    assert.ok(row.note.startsWith('hen skriver elaka saker x'));
    assert.equal([...row.note].length, NOTE_MOST);
    assert.equal(row.nearby.length, NEARBY_MOST);
    assert.equal(row.nearby[0], pid('bo'));
    assert.ok(!row.nearby.includes(pid('ann')));
    assert.equal(row.at, T0);
    // staff see it, with names
    const l = await t.list('mod');
    assert.equal(l.status, 200);
    assert.equal(l.body.reports[0]!.targetName, 'bo');
    assert.equal(l.body.reports[0]!.reporterName, 'ann');
});

test('report: guests, strangers, oneself, unknown players and bad requests are refused', async () => {
    const t = await town(['ann', 'account'], ['bo', 'guest']);
    assert.deepEqual(await t.report('bo', { target_pid: pid('ann'), reason: 'other' }), { status: 403, body: { error: REPORT_MEMBERS, code: 'guest' } });
    assert.equal((await t.report('nobody', { target_pid: pid('ann'), reason: 'other' })).status, 401);
    assert.equal((await t.report('ann', { target_pid: pid('ann'), reason: 'other' })).status, 400);
    assert.equal((await t.report('ann', { target_pid: pid('cy'), reason: 'other' })).status, 404);
    for (const body of ['{', '[]', { target_pid: pid('bo') }, { target_pid: pid('bo'), reason: 'voice' as 'other' }, { target_pid: 'bo', reason: 'other' as const }, { target_pid: pid('bo'), reason: 'other' as const, note: 4 as unknown as string }]) {
        assert.equal((await t.report('ann', body)).status, 400, JSON.stringify(body));
    }
    assert.equal(t.reports.rows.length, 0);
});

test('report: at most REPORTS_AN_HOUR an hour', async () => {
    const t = await town(['ann', 'account'], ['bo', 'account']);
    for (let i = 0; i < REPORTS_AN_HOUR; i++) assert.equal((await t.report('ann', { target_pid: pid('bo'), reason: 'harassment' })).status, 200);
    assert.equal((await t.report('ann', { target_pid: pid('bo'), reason: 'harassment' })).status, 429);
    t.later(3601);
    assert.equal((await t.report('ann', { target_pid: pid('bo'), reason: 'harassment' })).status, 200);
});

test('report: only staff signed in with a passkey see the list', async () => {
    const t = await town(['ann', 'account'], ['mod', 'account', 'moderator', 'email']);
    assert.equal((await t.list('ann')).status, 401);
    assert.equal((await t.list('mod')).status, 401);
});
