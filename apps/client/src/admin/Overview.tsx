// "Översikt", the admin page's first page: how things are in town, what waits for somebody, how the
// server and (for admins) the epics and the log are. Everything here is a way to a page with more.
import { component } from 'sigx';
import { DEVELOP_PATH, LATE_MS, mb, MEM_MOST, ms, percent, sampleOf, THROTTLED_MOST, type AdminView, type DevelopView, type ReportShown } from '@elmhood/protocol';
import { Curve } from '../chart/Curve.tsx';
import { highest, type Point } from '../chart/curve.ts';
import { epicSums } from '../develop/epics.ts';
import { poll } from '../net/poll.ts';
import { call } from './api.ts';
import { head, segment } from './Head.tsx';
import { icon, type IconName } from './icons.tsx';
import { logLine } from './Log.tsx';
import { cardHash, PAGES } from './pages.ts';
import { nameOf, whyOf } from './Reports.tsx';
import { DAY, HOUR, server, serverRows, STATES } from './serverFeed.ts';
import { clock, dayOf, upper, when } from './when.ts';

const SLOT = 10 * 60_000;
const weekday = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', weekday: 'long', day: 'numeric', month: 'long' });
/** reports this new wait for somebody */
export const NEW_REPORT = DAY;
export const newReports = (list: readonly ReportShown[], now = Date.now()) => list.filter((r) => now - r.at * 1000 < NEW_REPORT);

export const Overview = component<{ view: AdminView; reports: ReportShown[]; find: (q: string) => void }>((ctx) => {
    const p = ctx.props;
    const admin = () => p.view.me.role === 'admin';
    const ui = ctx.signal({ span: DAY as number, dev: null as DevelopView | null, devError: '' });
    if (admin()) {
        const poller = poll(async () => {
            const r = await call<DevelopView>(DEVELOP_PATH);
            if (r.data) { ui.dev = r.data; ui.devError = ''; } else ui.devError = r.error;
        }, 60_000);
        ctx.onUnmounted(() => poller.stop());
    }

    const stat = (title: string, n: number | null, sub: string, href: string) => (
        <a class="ad-card ad-stat" href={href}><span>{title}</span><b>{n ?? '–'}</b><small>{sub}</small></a>
    );
    const stats = () => {
        const v = p.view, on = v.online, guests = on?.filter((x) => x.kind === 'guest').length ?? 0;
        const good = v.banned.filter((x) => (x.bannedUntil ?? 0) > 7e9).length;
        return <section class="ad-grid four" aria-label="Läget">
            {stat('I stan nu', on ? on.length : null, on ? `${on.length - guests} ${on.length - guests === 1 ? 'konto' : 'konton'}, ${guests} ${guests === 1 ? 'gäst' : 'gäster'}` : 'spelservern svarar inte', PAGES.online.hash)}
            {stat('Anmälningar', newReports(p.reports).length, 'senaste dygnet', PAGES.reports.hash)}
            {stat('Avstängda', v.banned.length, good ? `${good} av dem för gott` : 'ingen för gott', PAGES.banned.hash)}
            {stat('Lappar uppe', v.notes.length, 'på Idéväggen', PAGES.notes.hash)}
        </section>;
    };

    const people = () => {
        const long = ui.span === DAY, rows = serverRows(), now = server.now, from = now - ui.span;
        const minutes = rows.filter((s) => s.at >= from).map((s): Point => [s.at, s.players]);
        const most = Math.max(0, ...minutes.map(([, v]) => v!)), last = minutes.at(-1)?.[1];
        const said = minutes.length ? `Nu ${p.view.online?.length ?? last}, som mest ${most}` : server.error || 'Servern har inte berättat något än';
        return (
            <section class="ad-card ad-people">
                <header class="ad-cardhead"><div><h2>Spelare i stan</h2><p class="ad-sub-text">{said}</p></div>{segment('Hur långt tillbaka', [[HOUR, 'Timmen'], [DAY, 'Dygnet']], ui.span, (v) => { ui.span = v; })}</header>
                <Curve label={`Spelare i stan, senaste ${long ? 'dygnet' : 'timmen'}. ${said}.`} points={long ? highest(minutes, SLOT) : minutes} from={from} to={now} gap={long ? 2.5 * SLOT : 150_000} show={String} time={(t) => (long ? `${dayOf(t)} ${clock(t)}` : clock(t))} />
            </section>
        );
    };

    const todo = () => {
        const list: { icon: IconName; title: string; sub: string; href?: string; go?: () => void }[] = [];
        const s = server.view;
        if (s && (s.state === 'strained' || s.state === 'down')) list.push({ icon: 'server', title: STATES[s.state][0], sub: s.why[0] ?? '', href: PAGES.server.hash });
        for (const r of newReports(p.reports).slice(0, 4)) list.push({ icon: 'flag', title: `${nameOf(r.targetName, r.target)} är anmäld`, sub: `${whyOf(r.reason)}, ${when(r.at * 1000)}`, go: () => p.find(r.target) });
        const d = ui.dev;
        if (d) {
            const mine = d.cards.filter((c) => c.to?.pid === d.me.pid && c.status !== 'done'), loose = d.pulls.filter((x) => !x.epic).length;
            for (const c of mine.slice(0, 3)) list.push({ icon: 'board', title: c.title, sub: `#${c.n} är tilldelat dig`, href: cardHash(c.n) });
            if (mine.length > 3) list.push({ icon: 'board', title: `${mine.length - 3} issues till är dina`, sub: 'På tavlan', href: PAGES.dev.hash });
            if (loose) list.push({ icon: 'board', title: `${loose} ${loose === 1 ? 'pull request' : 'pull requests'} saknar epic`, sub: 'Väntar på att kopplas', href: PAGES.pulls.hash });
        }
        const inside = (x: typeof list[number]) => <><i>{icon(x.icon, 17)}</i><span><b>{x.title}</b><small>{x.sub}</small></span>{icon('next', 16)}</>;
        return (
            <section class="ad-card"><h2>Att ta tag i</h2>
                {list.length ? <ul class="ad-todo">{list.map((x) => <li>{x.href ? <a href={x.href}>{inside(x)}</a> : <button onClick={x.go}>{inside(x)}</button>}</li>)}</ul> : <p class="ad-none">Inget just nu.</p>}
            </section>
        );
    };

    const gauge = (title: string, v: number, top: number, limit: number, show: (v: number) => string, sub: string) => (
        <li><p><span>{title}</span><b>{v < 0 ? 'okänt' : show(v)}</b></p>
            <span class={v > limit ? 'ad-gauge over' : 'ad-gauge'} aria-hidden="true"><span style={`width:${Math.max(0, Math.min(100, v / top * 100))}%`} /><i style={`left:${limit / top * 100}%`} /></span>
            <small>{sub}</small></li>
    );
    const health = () => {
        const v = server.view, t = v?.stats, s = t && sampleOf(t.now), limit = t && t.memLimit > 0 ? t.memLimit : 0;
        return (
            <section class="ad-card"><header class="ad-cardhead"><h2>{v ? STATES[v.state][0] : 'Servern'}</h2><a href={PAGES.server.hash}>Alla siffror</a></header>
                {s && t ? <ul class="ad-gauges">
                    {limit > 0 && gauge('Minne', s.mem, limit, limit * MEM_MOST, mb, `gräns ${mb(limit * MEM_MOST)} av ${mb(limit)}`)}
                    {gauge('Bromsad processor', t.unseen ? -1 : s.throttled, 2.5 * THROTTLED_MOST, THROTTLED_MOST, percent, `gräns ${percent(THROTTLED_MOST)} av tiden`)}
                    {gauge('Längsta paus', s.gap, 1.5 * LATE_MS, LATE_MS, ms, `gräns ${ms(LATE_MS)}`)}
                </ul> : <p class="ad-none">{server.error || (v ? 'Servern har inte berättat något än.' : 'Ett ögonblick …')}</p>}
            </section>
        );
    };
    const epics = () => {
        const d = ui.dev, list = d ? epicSums(d).filter((e) => e.epic.status !== 'done') : [];
        return (
            <section class="ad-card"><header class="ad-cardhead"><h2>Epics</h2><a href={PAGES.epics.hash}>Alla epics</a></header>
                {list.length ? <ul class="ad-gauges">{list.slice(0, 4).map((e) => <li key={e.epic.n}><p><span>{e.epic.title}</span><b>{e.done}/{e.total}</b></p><span class="ad-gauge epic" aria-hidden="true"><span style={`width:${e.share * 100}%`} /></span><small>{e.said}</small></li>)}</ul>
                    : <p class="ad-none">{ui.devError || (d ? 'Inga epics.' : 'Ett ögonblick …')}</p>}
            </section>
        );
    };
    const log = () => (
        <section class="ad-card"><header class="ad-cardhead"><h2>Senast i loggen</h2><a href={PAGES.log.hash}>Hela loggen</a></header>
            {p.view.log?.length ? <ul class="ad-log">{p.view.log.slice(0, 4).map((l) => logLine(l, true))}</ul> : <p class="ad-none">Inget har hänt än.</p>}
        </section>
    );

    return () => <>
        {head({ page: 'home', admin: admin(), sub: upper(weekday.format(Date.now())), beside: findBox(p.find) })}
        {stats()}
        <div class="ad-grid wide">{people()}{todo()}</div>
        <div class={admin() ? 'ad-grid three' : 'ad-grid'}>{health()}{admin() && epics()}{admin() && log()}</div>
    </>;
});

/** Looking for a player, from the top of a page. */
export const findBox = (find: (q: string) => void) => (
    <form class="ad-find" role="search" onSubmit={(e: Event) => { e.preventDefault(); const f = (e.target as HTMLFormElement).elements.namedItem('q') as HTMLInputElement; if (f.value.trim()) find(f.value.trim()); }}>
        {icon('search')}<input type="search" name="q" placeholder="Sök namn eller spelar-id" aria-label="Sök spelare" />
    </form>
);
