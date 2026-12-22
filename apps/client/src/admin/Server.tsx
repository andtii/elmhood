// "Servern" on the admin page: how the game server is doing, now and over the last hour or day.
// Everything comes from /api/admin/server (packages/protocol/src/serverKeep.ts); the rule on top is
// `strains` in serverStats.ts. Design: docs/design/admin.md, "Servern".
import { component } from 'sigx';
import { cores, decimals, FEED_FAILS, LATE_MS, mb, MEM_MOST, ms, percent, rate, sampleOf, THROTTLED_MOST, type Feed, type Sample, type ServerView, type Start } from '@elmhood/protocol';
import { Curve } from '../chart/Curve.tsx';
import { highest, type Point } from '../chart/curve.ts';
import { head, segment } from './Head.tsx';
import { DAY, HOUR, server, serverRows, STATES } from './serverFeed.ts';
import { ago, startsToday, testSpans } from './serverText.ts';
import { clock, when } from './when.ts';

/** A day's curves have a point for every so long: the highest minute there. */
const SLOT = 5 * 60_000;
/** What was heard longer ago than this is told with its time. */
const OLD = 45_000;
const WHY: Record<Start['why'], string> = { version: 'ny version', secret: 'ändrad hemlighet', sleep: 'vaknade', crash: 'kraschade', unknown: 'okänt varför' };

export const Server = component<{ admin: boolean }>((ctx) => {
    const ui = ctx.signal({ span: HOUR as number });

    /** a number that may be unknown */
    const known = (v: number, show: (v: number) => string) => (v < 0 ? 'okänt' : show(v));

    const card = (title: string, now: string, sub: string, pick: (s: Sample) => number, show: (v: number) => string, scale: { limit?: { at: number; label: string }; top?: number; unit?: number } = {}) => {
        const minutes: Point[] = serverRows().map((s) => { const v = pick(s); return [s.at, v < 0 ? null : v]; });
        const long = ui.span === DAY, points = long ? highest(minutes, SLOT) : minutes;
        return (
            <section class="ad-card" key={title}>
                <h2>{title}</h2>
                <p class="ad-num">{now}</p>
                <p class="ad-sub-text">{sub}</p>
                <Curve label={`${title}, ${ui.span === HOUR ? 'senaste timmen' : 'senaste dygnet'}. Nu ${now}.`} points={points} from={server.now - ui.span} to={server.now} gap={long ? 2.5 * SLOT : 150_000}
                    show={show} time={(at) => (long ? when(at) : clock(at))} marks={testSpans(serverRows())} limit={scale.limit} top={scale.top} unit={scale.unit} />
            </section>
        );
    };
    const facts = (title: string, list: [string, string][]) => (
        <section class="ad-card"><h2>{title}</h2><dl class="ad-facts">{list.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
    );
    const feed = (f: Feed) => (
        <tr key={f.name}><td>{f.name}</td><td>{f.ok ? ago(server.now - f.ok) : 'inte än'}</td><td>{f.failed ? <span class={f.failed >= FEED_FAILS ? 'ad-tag red' : 'ad-tag yellow'}>{f.failed === 1 ? '1 miss' : `${f.failed} missar i rad`}</span> : 'svarar'}</td></tr>
    );

    const body = (v: ServerView) => {
        const t = v.stats;
        if (!t) return <p class="ad-none">Servern har inte berättat något än.</p>;
        const s = sampleOf(t.now), up = v.state !== 'asleep' && v.state !== 'down';
        const per = (n: number) => n / (s.span / 1000);
        const share = (x: Sample) => (x.cpu < 0 ? -1 : t.cpuLimit > 0 ? x.cpu / t.cpuLimit : x.cpu);
        const ins = (x: Sample) => (x.inStatesSize + x.inRestSize) / (x.span / 1000);
        const outs = (x: Sample) => (x.outSnapsSize + x.outCarsSize + x.outMatchSize + x.outRestSize) / (x.span / 1000);
        const kinds: [string, number, number][] = [
            ['Ut: var spelarna är', s.outSnaps, s.outSnapsSize], ['Ut: bilar', s.outCars, s.outCarsSize], ['Ut: matcher', s.outMatch, s.outMatchSize], ['Ut: övrigt', s.outRest, s.outRestSize],
            ['In: var spelaren är', s.inStates, s.inStatesSize], ['In: övrigt', s.inRest, s.inRestSize],
        ];
        const own = t.memFrom === 'process' || t.cpuFrom === 'process';
        const last = serverRows().slice(-60).reverse();
        return <>
            {ui.span === DAY && <p class="ad-sub-text">Kurvorna visar den högsta minuten av var femte.</p>}
            {testSpans(serverRows()).some(([, to]) => to > server.now - ui.span) && <p class="ad-sub-text">Det gula i kurvorna är belastningstest.</p>}
            <div class="ad-cards">
                {card('Minne', known(s.mem, mb), t.memLimit > 0 ? `av ${mb(t.memLimit)}` : 'gränsen är okänd', (x) => x.mem, mb, t.memLimit > 0 ? { top: t.memLimit, limit: { at: t.memLimit * MEM_MOST, label: `gräns ${mb(t.memLimit * MEM_MOST)}` } } : { unit: 1024 * 1024 })}
                {card('Processor', known(share(s), percent), t.cpuLimit > 0 ? `av serverns ${cores(t.cpuLimit)}` : 'av en hel kärna, gränsen är okänd', share, percent)}
                {card('Bromsad processor', known(t.unseen ? -1 : s.throttled, percent), t.unseen ? 'gränsen syns inte inifrån servern' : 'av tiden', (x) => (t.unseen ? -1 : x.throttled), percent, { limit: { at: THROTTLED_MOST, label: `gräns ${percent(THROTTLED_MOST)}` } })}
                {card('Anslutna', known(s.sockets, String), `${s.players} i stan${s.tests > 0 ? `, ${s.tests} testspelare` : ''}`, (x) => x.sockets, String)}
                {card('Längsta paus mellan två uppdateringar', known(s.gap, ms), `67 ms är i tid, ${s.late} sena senaste minuten`, (x) => x.gap, ms, { limit: { at: LATE_MS, label: `gräns ${ms(LATE_MS)}` } })}
                {card('Arbete per uppdatering', known(s.work, ms), `som längst ${ms(s.workMax)}`, (x) => x.work, ms)}
                {card('Skickar', rate(outs(s)), `${decimals(per(s.outSnaps + s.outCars + s.outMatch + s.outRest))} meddelanden i sekunden`, outs, rate, { unit: 1024 })}
                {card('Tar emot', rate(ins(s)), `${decimals(per(s.inStates + s.inRest))} meddelanden i sekunden`, ins, rate, { unit: 1024 })}
            </div>
            <div class="ad-cards">
                {facts('I stan', [['Spelare', String(s.players)], ['Matcher', s.matches ? `${s.matches}, med ${s.inMatches} spelare` : '0'], ['Bilar', String(s.cars)], ['Cyklar ute', String(s.bikes)], ['Chattar', String(s.chats)]])}
                {facts('Anslutningar, senaste minuten', [['Nya', String(s.made)], ['Avslutade', String(s.ended)], ['Nekade', String(s.refused)]])}
                {facts('Servern', [
                    ['Version', v.commit || 'okänd'], ['Startade', when(t.started)], ...(up ? [['Har varit i gång', ago(server.now - t.started, true)] as [string, string]] : []),
                    ['Står i', [t.city, t.country, t.region].filter(Boolean).join(', ') || 'okänt'], ['Dirigeras från', v.colo ?? 'okänt'], ['Storlek', v.size],
                    ['Minnet har tagit slut', known(s.oom, (n) => `${n} gånger`)],
                ])}
                <section class="ad-card">
                    <h2>Starter i dag: {startsToday(v.starts, server.now).length}</h2>
                    {v.starts.length ? <ul class="ad-starts">{v.starts.slice(-6).reverse().map((x) => <li key={x.at}><span>{when(x.at)}</span> {WHY[x.why]}{x.code !== null ? ` (kod ${x.code})` : ''}</li>)}</ul> : <p class="ad-sub-text">Ingen start är noterad.</p>}
                </section>
            </div>
            <section class="ad-card">
                <h2>Källor</h2>
                <div class="ad-scroll"><table><thead><tr><th>Källa</th><th>Svarade senast</th><th>Läge</th></tr></thead><tbody>{[...t.feeds, ...v.feeds].map(feed)}</tbody></table></div>
                <p class="ad-sub-text">De flesta frågas bara medan någon spelar.</p>
            </section>
            <section class="ad-card">
                <h2>Meddelanden efter sort</h2>
                <div class="ad-scroll"><table><thead><tr><th>Sort</th><th>I sekunden</th><th>Storlek</th></tr></thead><tbody>{kinds.map(([k, n, b]) => <tr key={k}><td>{k}</td><td>{decimals(per(n))}</td><td>{rate(per(b))}</td></tr>)}</tbody></table></div>
            </section>
            <details class="ad-card">
                <summary>Siffrorna minut för minut, senaste timmen</summary>
                <div class="ad-scroll"><table>
                    <thead><tr><th>Tid</th><th>Minne</th><th>Processor</th><th>Bromsad</th><th>Anslutna</th><th>Längsta paus</th><th>Arbete</th><th>Skickar</th><th>Tar emot</th></tr></thead>
                    <tbody>{last.map((x) => <tr key={x.at}><td>{clock(x.at)}</td><td>{known(x.mem, mb)}</td><td>{known(share(x), percent)}</td><td>{known(x.throttled, percent)}</td><td>{x.sockets}</td><td>{ms(x.gap)}</td><td>{ms(x.work)}</td><td>{rate(outs(x))}</td><td>{rate(ins(x))}</td></tr>)}</tbody>
                </table></div>
            </details>
            {own && <p class="ad-sub-text">Behållarens egna siffror går inte att läsa här: minnet och processorn är spelserverns egna.</p>}
        </>;
    };

    return () => {
        const v = server.view, t = v?.stats;
        const top = head({
            page: 'server', admin: ctx.props.admin, sub: v && t && v.state !== 'asleep' && v.state !== 'down' ? `Har varit i gång ${ago(server.now - t.started, true)}` : undefined,
            beside: segment('Hur långt tillbaka', [[HOUR, 'Senaste timmen'], [DAY, 'Senaste dygnet']], ui.span, (x) => { ui.span = x; }),
        });
        if (!v) return <>{top}<p class={server.error ? 'ad-error' : 'ad-none'}>{server.error || 'Ett ögonblick …'}</p></>;
        const [word, tag] = STATES[v.state];
        // a server nobody uses isn't asked, or it would never fall asleep
        const resting = (v.state === 'good' || v.state === 'strained') && v.heard !== null && server.now - v.heard > OLD;
        return <>
            {top}
            {server.error && <p class="ad-error" role="alert">{server.error}</p>}
            <section class={`ad-card ad-state ${tag}`} role="status">
                <h2><i aria-hidden="true" />{word}</h2>
                {v.why.map((w) => <p key={w}>{w}</p>)}
                {resting && <p>Ingen är inne, så servern får vara i fred och somnar snart.</p>}
                {v.heard !== null && (resting || v.state === 'asleep' || v.state === 'down') && <p>Siffrorna är från {when(v.heard)}.</p>}
                <details><summary>Regeln</summary><p>Ansträngd: minnet är över {percent(MEM_MOST)} av gränsen eller har tagit slut, processorn bromsas mer än {percent(THROTTLED_MOST)} av tiden, det går mer än {LATE_MS} ms mellan två uppdateringar av stan, eller en källa har missat {FEED_FAILS} gånger i rad. Nere: servern är i gång men svarar inte, eller har stannat av sig själv. Annars mår den bra.</p></details>
            </section>
            {body(v)}
        </>;
    };
});
