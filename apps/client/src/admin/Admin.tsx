// The admin page (/admin/): who is in town, putting someone out, names, notes, and for admins the
// staff and what has been done. Design: docs/design/admin.md. Every rule is the server's
// (packages/protocol/src/admin.ts); here it only decides which buttons there are.
import { component } from 'sigx';
import { mayAct, mayChangeBan, MODERATOR_BAN, THROW_OUT, WHY, type AdminPlayer, type AdminView, type LogEntry, type Note, type Role } from '@elmhood/protocol';
import { act, get, passkeySignIn } from './api.ts';
import { Load } from './Load.tsx';
import { Server } from './Server.tsx';
import { Setup } from './Setup.tsx';

type Tab = 'online' | 'server' | 'load' | 'search' | 'banned' | 'notes' | 'staff' | 'log';
const TABS: [Tab, string][] = [['online', 'I stan nu'], ['search', 'Sök'], ['banned', 'Avstängda'], ['notes', 'Lappar'], ['server', 'Servern'], ['load', 'Belastningstest'], ['staff', 'Personal'], ['log', 'Logg']];
/** how long to ban for; null: for good */
const SPANS: [minutes: number | null, label: string][] = [[THROW_OUT, 'Släng ut (10 minuter)'], [60, '1 timme'], [24 * 60, '1 dygn'], [3 * 24 * 60, '3 dygn'], [MODERATOR_BAN, '7 dygn'], [30 * 24 * 60, '30 dygn'], [null, 'För gott']];
const ACTS: Record<LogEntry['act'], string> = { ban: 'stängde av', unban: 'släppte in', rename: 'bytte namn på', note: 'tog ner en lapp av', role: 'ändrade rollen för', load: 'startade belastningstestet', 'load-stop': 'stoppade belastningstestet' };
const ROLES = { '': '', moderator: 'moderator', admin: 'admin' } as const;
const EVERY = 10_000;

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const when = (sec: number) => day.format(sec * 1000);

export const Admin = component((ctx) => {
    const ui = ctx.signal({
        view: null as AdminView | null,
        /** why there is no view: sign in, not staff, or no answer */
        gate: '' as '' | 'sign-in' | 'no', gateText: '',
        /** making a passkey, to get in with; `missed`: signing in with one came to nothing */
        setup: false, missed: false,
        tab: 'online' as Tab,
        query: '', found: null as AdminPlayer[] | null,
        busy: false, error: '', note: '',
        /** the player a form is open for, and which */
        open: '', form: '' as '' | 'ban' | 'rename' | 'role',
        minutes: THROW_OUT as number | null, why: '',
        /** the note about to be taken down */
        taking: '',
        /** to do again once the passkey has been shown */
        again: null as null | { path: string; body: object; said: string },
    });

    const load = async () => {
        const r = await get<AdminView>();
        if (r.data) { ui.view = r.data; ui.gate = ''; return; }
        if (r.code === 'sign-in') ui.gate = 'sign-in';
        else if (r.status === 403 || r.status === 404) ui.gate = 'no';
        else if (ui.view) { ui.error = r.error; return; }
        ui.view = null;
        ui.gateText = r.error;
    };
    const look = async () => {
        const r = await get<{ players: AdminPlayer[] }>(`/players?q=${encodeURIComponent(ui.query)}`);
        if (r.data) ui.found = r.data.players; else ui.error = r.error;
    };
    void load();
    const timer = setInterval(() => { if (!document.hidden && ui.view && !ui.busy) void load(); }, EVERY);
    ctx.onUnmounted(() => clearInterval(timer));

    const shut = () => { ui.open = ''; ui.form = ''; ui.taking = ''; ui.why = ''; ui.minutes = THROW_OUT; };
    const work = async (fn: () => Promise<void>) => {
        if (ui.busy) return;
        ui.busy = true; ui.error = ''; ui.note = '';
        await fn();
        ui.busy = false;
    };
    /** does it, says so, and shows how things are now */
    const send = async (path: string, body: object, said: string) => {
        const r = await act(path, body);
        if (!r.data) {
            if (r.code === 'reauth') { ui.again = { path, body, said }; return; }
            if (r.code === 'sign-in') { await load(); return; }
            ui.error = r.error;
            return;
        }
        shut();
        ui.note = r.data.dropped ? said : `${said} Men spelservern svarade inte, så spelaren kan vara kvar i spelet. Försök igen om en stund.`;
        await load();
        if (ui.found) await look();
    };
    const tell = (path: string, body: object, said: string) => void work(() => send(path, body, said));
    const signIn = () => void work(async () => {
        ui.setup = false;
        ui.error = await passkeySignIn();
        ui.missed = !!ui.error;
        if (!ui.error) await load();
    });
    const made = () => { ui.setup = false; ui.missed = false; ui.error = ''; ui.note = 'Klart, din passkey är sparad. Logga nu in med den.'; };
    const confirm = () => void work(async () => {
        const a = ui.again!;
        ui.error = await passkeySignIn();
        if (ui.error) return;
        ui.again = null;
        await send(a.path, a.body, a.said);
    });

    const now = () => Date.now() / 1000;
    const spans = () => SPANS.filter(([m]) => ui.view!.me.role === 'admin' || (m !== null && m <= MODERATOR_BAN));

    const form = (p: AdminPlayer) => {
        if (ui.open !== p.pid) return null;
        if (ui.form === 'ban') return (
            <form class="ad-form" onSubmit={(e: Event) => { e.preventDefault(); tell('/ban', { pid: p.pid, minutes: ui.minutes, why: ui.why }, `${p.name} är avstängd.`); }}>
                <label>Hur länge?
                    <select value={String(ui.minutes)} onChange={(e: Event) => { const v = (e.target as HTMLSelectElement).value; ui.minutes = v === 'null' ? null : Number(v); }}>
                        {spans().map(([m, label]) => <option value={String(m)} selected={m === ui.minutes}>{label}</option>)}
                    </select>
                </label>
                <label>Orsak, som spelaren får läsa
                    <input name="why" required minLength={WHY.min} maxLength={WHY.max} value={ui.why} onInput={(e: Event) => { ui.why = (e.target as HTMLInputElement).value; }} />
                </label>
                <div class="ad-row"><button class="ad-btn red" type="submit" disabled={ui.busy}>Stäng av {p.name}</button><button class="ad-btn" type="button" onClick={shut}>Avbryt</button></div>
            </form>
        );
        if (ui.form === 'rename') return (
            <div class="ad-form">
                <p>{p.name} får heta ”Namnlös” och ett nummer, och kan sedan välja vad som helst utom det här namnet.</p>
                <div class="ad-row"><button class="ad-btn red" disabled={ui.busy} onClick={() => tell('/rename', { pid: p.pid }, `${p.name} har fått ett nytt namn.`)}>Ta bort namnet</button><button class="ad-btn" onClick={shut}>Avbryt</button></div>
            </div>
        );
        const to = (role: Role, label: string, said: string) => p.role === role ? null
            : <button class={role ? 'ad-btn red' : 'ad-btn'} disabled={ui.busy} onClick={() => tell('/role', { pid: p.pid, role }, said)}>{label}</button>;
        return (
            <div class="ad-form">
                <p>En moderator stänger av spelare i högst sju dygn, tar bort namn och tar ner lappar. En admin gör allt det, och stänger av för gott, ger och tar roller och ser loggen.</p>
                <div class="ad-row">
                    {to('moderator', 'Gör till moderator', `${p.name} är moderator.`)}
                    {to('admin', 'Gör till admin', `${p.name} är admin.`)}
                    {to('', 'Ta bort rollen', `${p.name} har ingen roll längre.`)}
                    <button class="ad-btn" onClick={shut}>Avbryt</button>
                </div>
            </div>
        );
    };
    const show = (p: AdminPlayer, what: typeof ui.form) => { const same = ui.open === p.pid && ui.form === what; shut(); if (!same) { ui.open = p.pid; ui.form = what; } };

    const player = (p: AdminPlayer) => {
        const me = ui.view!.me;
        const may = mayAct(me, p), ban = may && mayChangeBan(me, p, now());
        return (
            <li class="ad-item" key={p.pid}>
                <div class="ad-who">
                    <b>{p.name}</b>
                    {p.role && <span class="ad-tag yellow">{p.owner ? 'ägare' : ROLES[p.role]}</span>}
                    {p.bannedUntil && <span class="ad-tag red">avstängd</span>}
                    <small>{p.kind === 'guest' ? 'gäst' : 'konto'} · {p.online ? 'inne nu' : `sågs ${when(p.lastSeen)}`}{p.pid === me.pid ? ' · du' : ''}</small>
                    {p.bannedUntil && <small>{p.bannedUntil > 7e9 ? 'för gott' : `till ${when(p.bannedUntil)}`}: {p.bannedWhy}</small>}
                </div>
                {may && <div class="ad-row">
                    {ban && p.bannedUntil && <button class="ad-btn" disabled={ui.busy} onClick={() => tell('/unban', { pid: p.pid }, `${p.name} får komma in igen.`)}>Släpp in</button>}
                    {ban && <button class="ad-btn" onClick={() => show(p, 'ban')}>{p.bannedUntil ? 'Ändra' : 'Stäng av'}</button>}
                    <button class="ad-btn" onClick={() => show(p, 'rename')}>Ta bort namnet</button>
                    {me.role === 'admin' && (p.kind === 'account' || p.role) && <button class="ad-btn" onClick={() => show(p, 'role')}>Roll</button>}
                </div>}
                {form(p)}
            </li>
        );
    };
    const players = (list: AdminPlayer[], none: string) => list.length ? <ul class="ad-list">{list.map(player)}</ul> : <p class="ad-none">{none}</p>;

    const notes = (list: Note[]) => list.length ? (
        <ul class="ad-list">{list.map((n) => (
            <li class="ad-item" key={n.id}>
                <div class="ad-who"><b>{n.author}</b><small>{when(n.at / 1000)}</small><p class="ad-text">{n.text}</p></div>
                <div class="ad-row">
                    {ui.taking === n.id
                        ? <><button class="ad-btn red" disabled={ui.busy} onClick={() => tell('/note', { id: n.id }, 'Lappen är borta.')}>Ta ner den för gott</button><button class="ad-btn" onClick={shut}>Avbryt</button></>
                        : <button class="ad-btn" onClick={() => { shut(); ui.taking = n.id; }}>Ta ner</button>}
                </div>
            </li>
        ))}</ul>
    ) : <p class="ad-none">Inga lappar.</p>;

    const body = (v: AdminView) => {
        switch (ui.tab) {
            case 'online': return v.online ? players(v.online, 'Ingen är inne just nu.') : <p class="ad-none">Spelservern svarar inte.</p>;
            case 'search': return <>
                <form class="ad-search" onSubmit={(e: Event) => { e.preventDefault(); void work(look); }}>
                    <input type="search" name="q" placeholder="Namn eller spelar-id" aria-label="Namn eller spelar-id" value={ui.query} onInput={(e: Event) => { ui.query = (e.target as HTMLInputElement).value; }} />
                    <button class="ad-btn yellow" type="submit" disabled={ui.busy}>Sök</button>
                </form>
                {ui.found && players(ui.found, 'Ingen heter så.')}
            </>;
            case 'banned': return players(v.banned, 'Ingen är avstängd.');
            case 'notes': return notes(v.notes);
            // (signed out meanwhile: `load` says so)
            case 'server': return <Server lost={() => void load()} />;
            case 'load': return <Load online={v.online ?? []} busy={ui.busy} send={(path, body, said) => work(() => send(path, body, said))} lost={() => void load()} />;
            case 'staff': return players(v.staff ?? [], 'Ingen.');
            case 'log': return v.log?.length ? (
                <ul class="ad-list">{v.log.map((l) => (
                    <li class="ad-item"><div class="ad-who"><span><b>{l.byName}</b> {ACTS[l.act]} <b>{l.name}</b></span><small>{when(l.at)}</small>{l.detail && <p class="ad-text">{l.detail}</p>}</div></li>
                ))}</ul>
            ) : <p class="ad-none">Inget har hänt än.</p>;
        }
    };

    return () => {
        const v = ui.view;
        if (!v) return (
            <main class="ad-page ad-gate">
                <h1>Ordning i stan</h1>
                {ui.gate === 'sign-in' && <>
                    <p>För moderatorer och admins. Logga in med din passkey.</p>
                    {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                    {!ui.setup && <button class="ad-btn yellow" disabled={ui.busy} onClick={signIn}>Logga in med passkey</button>}
                    {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                    {ui.missed && !ui.setup && <p>Visades en QR-kod? Då finns ingen passkey på den här enheten. Läs av koden med enheten som har den, eller skapa en här.</p>}
                    {ui.setup ? <><Setup done={made} /><button class="ad-btn" onClick={() => { ui.setup = false; }}>Jag har redan en passkey</button></> : <button class="ad-btn" onClick={() => { ui.setup = true; ui.error = ''; ui.note = ''; }}>Ingen passkey än? Skapa en</button>}
                </>}
                {ui.gate === 'no' && <p>{ui.gateText}</p>}
                {!ui.gate && (ui.gateText ? <><p>{ui.gateText}</p><button class="ad-btn" onClick={() => void load()}>Försök igen</button></> : <p>Ett ögonblick …</p>)}
                {ui.error && ui.gate !== 'sign-in' && <p class="ad-error" role="alert">{ui.error}</p>}
                <p><a href="/">Till Älmhult</a></p>
            </main>
        );
        const count: Partial<Record<Tab, number>> = { online: v.online?.length, banned: v.banned.length, notes: v.notes.length };
        return (
            <main class="ad-page">
                <header class="ad-head"><h1>Ordning i stan</h1><span>{v.me.name}, {ROLES[v.me.role]}</span><a href="/">Till Älmhult</a>{v.me.role === 'admin' && <a class="ad-foto" href="/foto/">Fotojobb</a>}</header>
                <nav class="ad-tabs" aria-label="Delar">
                    {TABS.filter(([t]) => v.me.role === 'admin' || (t !== 'staff' && t !== 'log' && t !== 'load')).map(([t, label]) => (
                        <button class={ui.tab === t ? 'on' : ''} aria-current={ui.tab === t ? 'page' : undefined} onClick={() => { shut(); ui.tab = t; ui.note = ''; ui.error = ''; }}>{label}{count[t] ? <i>{count[t]}</i> : null}</button>
                    ))}
                </nav>
                {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                {ui.again && <div class="ad-form ad-again">
                    <p>Det här går inte att göra av misstag: bekräfta att det är du.</p>
                    <div class="ad-row"><button class="ad-btn yellow" disabled={ui.busy} onClick={confirm}>Bekräfta med passkey</button><button class="ad-btn" onClick={() => { ui.again = null; }}>Avbryt</button></div>
                </div>}
                {body(v)}
            </main>
        );
    };
});
