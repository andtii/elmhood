// The admin page (/admin/): an overview, the players and what staff may do to them, reports, notes,
// the server, and for admins load tests, the develop board (src/develop/Develop.tsx), the staff and
// what has been done. Design: docs/design/admin.md. Every rule is the server's
// (packages/protocol/src/admin.ts); here it only decides which buttons there are.
// The menu is Menu.tsx, the pages and their addresses pages.ts, the colours theme.ts and admin.css.
import { component } from 'sigx';
import { REPORTS_ADMIN_PATH, type AdminPlayer, type AdminView, type Note, type ReportShown, type Tag } from '@elmhood/protocol';
import { poll } from '../net/poll.ts';
import { act, call, get, passkeySignIn } from './api.ts';
import { Develop } from '../develop/Develop.tsx';
import { HalsningAdmin } from '../halsning/HalsningAdmin.tsx';
import { TagPicture } from '../graffiti/TagPicture.tsx';
import { Gate } from './Gate.tsx';
import { head } from './Head.tsx';
import { Load } from './Load.tsx';
import { log } from './Log.tsx';
import { Menu, type Counts } from './Menu.tsx';
import { findBox, newReports, Overview } from './Overview.tsx';
import { pageOf, PAGES, type Page } from './pages.ts';
import { kindOf, PlayerPanel, PlayerTable, type TableKind } from './Players.tsx';
import { Plays } from './Plays.tsx';
import { reports } from './Reports.tsx';
import { Server } from './Server.tsx';
import { startServerFeed } from './serverFeed.ts';
import { when } from './when.ts';

const EVERY = 10_000, SELDOM = 60_000;

export const Admin = component((ctx) => {
    const ui = ctx.signal({
        view: null as AdminView | null,
        /** why there is no view: sign in, not staff, or no answer */
        gate: '' as '' | 'sign-in' | 'no', gateText: '',
        page: 'home' as Page,
        reports: [] as ReportShown[], reportsError: '', reportsCame: false,
        query: '', found: null as AdminPlayer[] | null,
        busy: false, error: '', note: '',
        /** the player whose panel is open (pid) */
        picked: '',
        /** the note about to be taken down */
        taking: '',
        /** to do again once the passkey has been shown */
        again: null as null | { path: string; body: object; said: string },
    });
    const admin = () => ui.view?.me.role === 'admin';

    const load = async () => {
        const r = await get<AdminView>();
        if (r.data) {
            const first = !ui.view;
            ui.view = r.data; ui.gate = '';
            // (what waited for somebody to be let in)
            if (first) { go(); for (const p of polls) p.refresh(EVERY); }
            return;
        }
        if (r.code === 'sign-in') ui.gate = 'sign-in';
        else if (r.status === 403 || r.status === 404) ui.gate = 'no';
        else if (ui.view) { ui.error = r.error; return; }
        ui.view = null;
        ui.gateText = r.error;
    };
    const lost = () => void load();
    const loadReports = async () => {
        const r = await call<{ reports: ReportShown[] }>(REPORTS_ADMIN_PATH);
        if (r.data) { ui.reports = r.data.reports; ui.reportsError = ''; ui.reportsCame = true; } else if (r.code === 'sign-in') lost(); else ui.reportsError = r.error;
    };
    const look = async () => {
        const r = await get<{ players: AdminPlayer[] }>(`/players?q=${encodeURIComponent(ui.query)}`);
        if (r.data) ui.found = r.data.players; else ui.error = r.error;
    };

    const shut = () => { ui.picked = ''; ui.taking = ''; };
    /** the page the address says */
    const go = () => {
        const to = pageOf(location.hash, admin());
        if (to === ui.page) return;
        shut();
        ui.page = to; ui.note = ''; ui.error = '';
        document.title = `${PAGES[to].title}: Elmhood admin`;
        scrollTo(0, 0);
    };
    const polls = [
        // (as soon as one is let in, then now and then: they are few)
        poll(async () => { if (ui.view) await loadReports(); }, () => (!ui.view ? Infinity : ui.reportsCame ? SELDOM : EVERY)),
        startServerFeed(() => (!ui.view ? Infinity : ui.page === 'home' || ui.page === 'server' ? EVERY : SELDOM), lost),
    ];
    // asks at once, and is what lets one in
    const viewing = poll(async () => { if (!ui.gate && !ui.busy) await load(); }, EVERY);
    addEventListener('hashchange', go);
    ctx.onUnmounted(() => { for (const p of [viewing, ...polls]) p.stop(); removeEventListener('hashchange', go); });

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
    const confirm = () => void work(async () => {
        const a = ui.again!;
        ui.error = await passkeySignIn();
        if (ui.error) return;
        ui.again = null;
        await send(a.path, a.body, a.said);
    });
    /** looks for a player, by name or public id, and shows them when there is only one */
    const find = (q: string) => void work(async () => {
        ui.query = q; ui.found = null;
        location.hash = PAGES.search.hash;
        await look();
        const got = ui.found as AdminPlayer[] | null;
        ui.picked = got?.length === 1 ? got[0]!.pid : '';
    });

    const table = (kind: TableKind, list: AdminPlayer[], none: string) => {
        const picked = list.find((p) => p.pid === ui.picked), beside = kind === 'online' || kind === 'found';
        return (
            <div class={beside && list.length ? 'ad-grid wide top' : 'ad-grid'}>
                <PlayerTable kind={kind} list={list} none={none} me={ui.view!.me} picked={ui.picked} busy={ui.busy} pick={(pid) => { ui.picked = ui.picked === pid ? '' : pid; ui.error = ''; }} tell={tell} />
                {picked ? <PlayerPanel key={picked.pid} player={picked} me={ui.view!.me} busy={ui.busy} error={ui.error} reported={ui.reports.filter((r) => r.target === picked.pid).length} beside={beside} tell={tell} shut={shut} />
                    : beside && list.length > 0 && <section class="ad-card ad-nobody"><p class="ad-none">Välj en spelare för att se mer.</p></section>}
            </div>
        );
    };

    /** What players have put up, a card each with whose it is, when, and taking it away (in two presses: `ui.taking`). */
    const putUp = (list: { id: string; by: string; at: number; shows: unknown; take: string; what: string; go: () => unknown }[], none: string) => list.length ? (
        <ul class="ad-grid notes">{list.map((n) => (
            <li class="ad-card ad-lapp" key={n.id}>
                <b>{n.by}</b><small>{when(n.at)}</small>{n.shows}
                <div class="ad-row">
                    {ui.taking === n.id
                        ? <><button class="ad-btn red" disabled={ui.busy} onClick={n.go}>{n.take} för gott</button><button class="ad-btn" onClick={() => { ui.taking = ''; }}>Avbryt</button></>
                        : <button class="ad-btn" aria-label={`${n.take} ${n.what} av ${n.by}`} onClick={() => { ui.taking = n.id; }}>{n.take}</button>}
                </div>
            </li>
        ))}</ul>
    ) : <section class="ad-card"><p class="ad-none">{none}</p></section>;
    const notes = (list: Note[]) => putUp(list.map((n) => ({
        id: n.id, by: n.author, at: n.at, shows: <p class="ad-text">{n.text}</p>, take: 'Ta ner', what: 'lappen', go: () => tell('/note', { id: n.id }, 'Lappen är borta.'),
    })), 'Inga lappar.');
    const tags = (list: Tag[]) => putUp(list.map((t) => ({
        id: `tag-${t.id}`, by: t.name, at: t.at * 1000, shows: <TagPicture cls="ad-tagg" parts={t.parts} />, take: 'Sudda', what: 'taggen', go: () => tell('/tag', { id: t.id }, 'Taggen är borta.'),
    })), 'Inga taggar.');

    const online = (v: AdminView) => {
        const on = v.online, guests = on?.filter((p) => kindOf(p) === 'gäst').length ?? 0;
        return !on ? 'Spelservern svarar inte' : `${on.length} spelare är inne: ${on.length - guests} ${on.length - guests === 1 ? 'konto' : 'konton'} och ${guests} ${guests === 1 ? 'gäst' : 'gäster'}`;
    };
    const body = (v: AdminView, counts: Counts) => {
        const top = (sub: string, beside = true) => head({ page: ui.page, admin: admin(), sub, counts, beside: beside ? findBox(find) : undefined });
        switch (ui.page) {
            case 'home': return <Overview view={v} reports={ui.reports} find={find} />;
            case 'online': return <>{top(online(v))}{messages()}{v.online ? table('online', v.online, 'Ingen är inne just nu.') : <section class="ad-card"><p class="ad-none">Spelservern svarar inte.</p></section>}</>;
            case 'search': return <>{top('Hitta en spelare, också den som inte är inne just nu', false)}
                <form class="ad-search" role="search" onSubmit={(e: Event) => { e.preventDefault(); shut(); void work(look); }}>
                    <input type="search" name="q" placeholder="Namn eller spelar-id" aria-label="Namn eller spelar-id" value={ui.query} onInput={(e: Event) => { ui.query = (e.target as HTMLInputElement).value; }} />
                    <button class="ad-btn main" type="submit" disabled={ui.busy}>Sök</button>
                </form>
                {messages()}
                {ui.found && <>{ui.found.length > 0 && <h2>{ui.found.length} spelare{ui.found.length === 50 ? ', de senaste som var inne' : ''}</h2>}{table('found', ui.found, 'Ingen heter så.')}</>}
            </>;
            case 'banned': return <>{top(v.banned.length ? `${v.banned.length} spelare får inte komma in just nu` : 'Alla får komma in')}{messages()}{table('banned', v.banned, 'Ingen är avstängd.')}
                <p class="ad-sub-text ad-foot-text">En moderator stänger av i högst sju dygn. Bara en admin stänger av för gott, och kan ändra en avstängning som någon annan har gjort.</p></>;
            case 'reports': return <>{top('Det spelare har anmält, det nyaste först. Sparas i ett år.')}{messages()}{ui.reportsError && <p class="ad-error" role="alert">{ui.reportsError}</p>}{ui.reportsCame ? reports(ui.reports, find) : !ui.reportsError && <p class="ad-none">Hämtar …</p>}</>;
            case 'notes': return <>{top(`${v.notes.length} ${v.notes.length === 1 ? 'lapp' : 'lappar'} sitter uppe på Idéväggen`)}{messages()}{notes(v.notes)}</>;
            case 'tags': return <>{top(`${(v.tags ?? []).length} ${v.tags?.length === 1 ? 'tagg' : 'taggar'} på graffitiväggen. Var och en är borta efter en vecka.`)}{messages()}{tags(v.tags ?? [])}</>;
            case 'server': return <Server admin={admin()} />;
            case 'load': return <>{top('Låt testspelare gå runt i stan och se vad servern klarar', false)}{messages()}<Load online={v.online ?? []} busy={ui.busy} send={(path, body, said) => work(() => send(path, body, said))} lost={lost} /></>;
            // (one component for the three, so a card opened or a filter set stays between them)
            case 'dev': case 'epics': case 'pulls': return <Develop page={ui.page} lost={lost} />;
            case 'halsning': return <HalsningAdmin />;
            case 'plays': return <>{top('Hur många gånger varje låt har spelats i minst 30 sekunder. Bara antal, inget om vem som lyssnade.', false)}<Plays lost={lost} /></>;
            case 'staff': {
                const staff = v.staff ?? [];
                return <>{top(`${staff.length} ${staff.length === 1 ? 'person' : 'personer'} håller ordning i stan`, false)}{messages()}
                    <div class="ad-grid wide top">{table('staff', staff, 'Ingen.')}
                        <div class="ad-stack">
                            <section class="ad-card"><h2>En moderator kan</h2><ul class="ad-lines"><li>Stänga av i högst sju dygn</li><li>Ta bort namn</li><li>Ta ner lappar och sudda taggar</li></ul></section>
                            <section class="ad-card"><h2>En admin kan också</h2><ul class="ad-lines"><li>Stänga av för gott</li><li>Ge och ta bort roller</li><li>Se loggen, köra test och använda Dev</li></ul></section>
                        </div>
                    </div>
                    <p class="ad-sub-text ad-foot-text">Ge någon en roll genom att söka upp spelaren under <a href={PAGES.search.hash}>Sök</a>. Du bekräftar med din passkey.</p></>;
            }
            case 'log': return <>{top('Det som personalen har gjort. Sparas i ett år.', false)}{log(v.log ?? [])}</>;
        }
    };
    const messages = () => <>
        {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
        {ui.error && !ui.picked && !ui.again && <p class="ad-error" role="alert">{ui.error}</p>}
    </>;

    return () => {
        const v = ui.view;
        if (!v) return <Gate title="Ordning i stan" who="För moderatorer och admins." state={{ gate: ui.gate, text: ui.gateText }} load={load} />;
        const counts: Counts = { online: v.online?.length, banned: v.banned.length, reports: newReports(ui.reports).length, notes: v.notes.length, tags: v.tags?.length };
        return (
            <div class="ad-app">
                <Menu page={ui.page} me={v.me} owner={!!v.staff?.some((p) => p.pid === v.me.pid && p.owner)} counts={counts} />
                <main class="ad-main">{body(v, counts)}</main>
                {ui.again && <div class="ad-modal"><section class="ad-card ad-again" role="dialog" aria-modal="true" aria-label="Bekräfta att det är du">
                    <h2>Bekräfta att det är du</h2>
                    <p>Det här går inte att göra av misstag: visa din passkey en gång till.</p>
                    {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                    <div class="ad-row"><button class="ad-btn main" disabled={ui.busy} onClick={confirm}>Bekräfta med passkey</button><button class="ad-btn" onClick={() => { ui.again = null; ui.error = ''; }}>Avbryt</button></div>
                </section></div>}
            </div>
        );
    };
});
