// "Belastningstest" on the admin page: an admin sets up a test with players of its own, starts it,
// watches what it does to the server and stops it. Everything comes from /api/admin/load
// (packages/load/src/api.ts). Design: docs/design/load-test.md.
import { component } from 'sigx';
import { arriveOf, beside, clockOf, costText, estimate, loadReport, MOST, most, OWN_MOST, PACES, PLACES, readSetup, sentText, SETTLE, STRAIN, whereText, whyText, type LoadView, type Place, type Row, type Run, type RunHead, type Setup } from '@elmhood/load';
import { LATE_MS, mb, ms, percent, rate, type AdminPlayer } from '@elmhood/protocol';
import { Curve } from '../chart/Curve.tsx';
import { niceTop, type Point } from '../chart/curve.ts';
import { copy } from '../copy.ts';
import { poll } from '../net/poll.ts';
import { get, type Got } from './api.ts';

const EVERY = 5000;
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export type LoadProps = {
    online: AdminPlayer[];
    busy: boolean;
    /** does it, and says so or what is wrong; asks for the passkey first when it must */
    send: (path: string, body: object, said: string) => Promise<void>;
    lost: (r: Got<unknown>) => void;
};

export const Load = component<LoadProps>((ctx) => {
    const ui = ctx.signal({ view: null as LoadView | null, error: '', now: Date.now(), /** runs ticked to be looked at, and those fetched */ picked: [] as string[], open: [] as Run[], copied: '' });
    // the first test suggested is a small one
    const f = ctx.signal({ name: 'Första testet', players: 15, minutes: 5, pace: 10, at: 'spread' as Place, pid: '', guard: true });
    const load = async () => {
        const r = await get<LoadView>('/load');
        if (!r.data) { if (r.code === 'sign-in' || r.status === 403) ctx.props.lost(r); else ui.error = r.error ?? ''; return; }
        ui.error = ''; ui.now = Date.now(); ui.view = r.data;
    };
    const poller = poll(load, EVERY);
    ctx.onUnmounted(() => poller.stop());
    const send = async (path: string, body: object, said: string) => { await ctx.props.send(path, body, said); await load(); };

    const setup = (keeping = false) => readSetup({ name: f.name, players: f.players, minutes: f.minutes, arrive: arriveOf(f.players, f.pace), at: f.at, pid: f.pid, guard: f.guard }, keeping);
    const use = (s: Setup) => {
        Object.assign(f, { name: s.name, players: s.players, minutes: s.minutes, pace: PACES.find(([p]) => arriveOf(s.players, p) === s.arrive)?.[0] ?? 0, at: s.at, pid: '', guard: s.guard });
    };
    const value = (e: Event) => (e.target as HTMLInputElement).value;

    const form = (saved: Setup[]) => {
        const s = setup(), why = typeof s === 'string' ? s : '', cost = typeof s === 'string' ? null : estimate(s);
        return <>
            {saved.length > 0 && <section class="ad-card">
                <h3>Sparade test</h3>
                <ul class="ad-saved">{saved.map((o) => (
                    <li key={o.name}><span><b>{o.name}</b> {o.players} spelare i {o.minutes} min, {whereText(o.at)}</span>
                        <span class="ad-row"><button class="ad-btn" onClick={() => use(o)}>Välj</button><button class="ad-btn" disabled={ctx.props.busy} aria-label={`Ta bort ${o.name}`} onClick={() => void send('/load/forget', { name: o.name }, `${o.name} är borttaget.`)}>Ta bort</button></span></li>
                ))}</ul>
            </section>}
            <form class="ad-card ad-form ad-load" onSubmit={(e: Event) => { e.preventDefault(); if (typeof s !== 'string') void send('/load/start', { setup: s }, 'Testet är startat.'); }}>
                <label>Vad ska testet heta?<input name="name" maxLength={40} value={f.name} onInput={(e: Event) => { f.name = value(e); }} /></label>
                <label>Antal testspelare<input name="players" type="number" inputMode="numeric" min={1} max={MOST.players} value={String(f.players)} onInput={(e: Event) => { f.players = Number(value(e)); }} /></label>
                <label>Hur många minuter?<input name="minutes" type="number" inputMode="numeric" min={1} max={MOST.minutes} value={String(f.minutes)} onInput={(e: Event) => { f.minutes = Number(value(e)); }} /></label>
                <label>Hur fort ska de komma?
                    <select name="pace" value={String(f.pace)} onChange={(e: Event) => { f.pace = Number(value(e)); }}>{PACES.map(([p, label]) => <option value={String(p)} selected={p === f.pace}>{label}</option>)}</select>
                </label>
                <label>Var ska de vara?
                    <select name="at" value={f.at} onChange={(e: Event) => { f.at = value(e) as Place; }}>
                        <option value="spread" selected={f.at === 'spread'}>Spridda i Älmhult</option>
                        {(['torget', 'station'] as const).map((p) => <option value={p} selected={p === f.at}>{`Vid ${PLACES[p].name}`}</option>)}
                        <option value="player" selected={f.at === 'player'}>Vid en spelare som är inne</option>
                    </select>
                </label>
                {f.at === 'player' && (ctx.props.online.length
                    ? <label>Vilken spelare? De samlas där spelaren är när testet startar.
                        <select name="pid" value={f.pid} onChange={(e: Event) => { f.pid = value(e); }}><option value="" selected={!f.pid}>Välj</option>{ctx.props.online.map((p) => <option value={p.pid} selected={p.pid === f.pid}>{p.name}</option>)}</select>
                    </label>
                    : <p>Ingen är inne just nu.</p>)}
                <label class="ad-tick"><input type="checkbox" name="guard" checked={f.guard} onChange={(e: Event) => { f.guard = (e.target as HTMLInputElement).checked; }} />Stanna av sig själv om servern blir för ansträngd</label>
                <p class="ad-cost">Kryssa ur det för att se hela testet också när servern inte hinner med. Låt dem komma 10 i minuten för att se vid hur många det händer.</p>
                {cost ? <p class="ad-cost">{costText(cost)}</p> : <p class="ad-why" role="status">{why}</p>}
                <div class="ad-row">
                    <button class="ad-btn yellow" type="submit" disabled={ctx.props.busy || !!why}>{ctx.props.busy ? 'Ett ögonblick …' : 'Starta testet'}</button>
                    <button class="ad-btn" type="button" disabled={ctx.props.busy || typeof setup(true) === 'string'} onClick={() => { const k = setup(true); if (typeof k !== 'string') void send('/load/keep', { setup: k }, `${k.name} är sparat.`); }}>Spara till en annan gång</button>
                </div>
                <details><summary>Vad händer?</summary><p>Testspelarna ansluter som vanliga spelare och går, springer och cyklar i stan. Alla som är inne ser dem. De heter ”Test” och ett nummer, pratar inte och räknas inte som spelare. Testet stannar när tiden är ute, när du stoppar det och innan servern startas om. Det stannar också av sig själv om i {STRAIN.seconds} sekunder var femte uppdatering är sen, det spelarna får veta kommer mer än {STRAIN.snapshots} ms sent eller minnet är fullt till {percent(STRAIN.memory)}.</p></details>
            </form>
        </>;
    };

    const pick = (id: string) => { ui.picked = ui.picked.includes(id) ? ui.picked.filter((x) => x !== id) : [...ui.picked, id].slice(-2); ui.open = []; };
    const look = async () => {
        const got = await Promise.all(ui.picked.map((id) => get<Run>(`/load?run=${encodeURIComponent(id)}`))), bad = got.find((g) => !g.data);
        ui.error = bad?.error ?? '';
        if (!bad) ui.open = got.map((g) => g.data!).sort((a, b) => a.started - b.started);
    };
    const earlier = (runs: RunHead[]) => (
        <section class="ad-card">
            <h2 class="ad-h2">Tidigare test</h2>
            <p class="ad-sub">Kryssa för ett test för att se det igen, eller två för att jämföra dem.</p>
            <ul class="ad-saved">{runs.map((r) => (
                <li key={r.id}><label class="ad-tick"><input type="checkbox" checked={ui.picked.includes(r.id)} onChange={() => pick(r.id)} />
                    <span><b>{r.setup.name}</b> {day.format(r.started)}<br />{r.setup.players} spelare, {whereText(r.setup.at)}. {r.first ? `Ansträngd med ${r.first.here} inne` : 'Aldrig ansträngd'}, {whyText(r)}.</span></label></li>
            ))}</ul>
            <div class="ad-row"><button class="ad-btn yellow" disabled={!ui.picked.length} onClick={() => void look()}>{ui.picked.length === 2 ? 'Jämför' : 'Visa'}</button></div>
        </section>
    );
    const take = async (key: string, runs: Run[]) => {
        ui.copied = `${key}${await copy(loadReport(runs)) ? 'Kopierat' : 'Gick inte'}`;
        setTimeout(() => { ui.copied = ''; }, 2000);
    };
    const copier = (runs: Run[]) => {
        const key = runs.map((r) => r.id).join() + ' ';
        return <div class="ad-row"><button class="ad-btn" onClick={() => void take(key, runs)}>{ui.copied.startsWith(key) ? ui.copied.slice(key.length) : 'Kopiera rapport'}</button></div>;
    };
    const compare = (a: Run, b: Run) => {
        const long = Math.max(a.rows.at(-1)?.at ?? 1, b.rows.at(-1)?.at ?? 1, 1);
        const pair = (title: string, v: (x: Row, r: Run) => number, show: (v: number) => string) => {
            const top = niceTop(Math.max(...[a, b].map((r) => most(r.rows, (x) => v(x, r)))));
            return (
                <section class="ad-card" key={title}><h3>{title}</h3>{[a, b].map((r, i) => <>
                    <p class="ad-sub">{i + 1}. {r.setup.name}</p>
                    <Curve label={`${title}, ${r.setup.name}.`} points={r.rows.map((x): Point => [x.at * 1000, v(x, r) < 0 ? null : v(x, r)])} from={0} to={long * 1000} gap={4 * EVERY} show={show} time={(t) => clockOf(t / 1000)} top={top} />
                </>)}</section>
            );
        };
        return <>
            <section class="ad-card ad-beside">
                <h2 class="ad-h2">Två test bredvid varandra</h2>
                <div class="ad-scroll"><table>
                    <thead><tr><th></th>{[a, b].map((r, i) => <th>{i + 1}. {r.setup.name}<br />{day.format(r.started)}</th>)}</tr></thead>
                    <tbody>{beside(a, b).map((x) => <tr key={x.label} class={x.same ? '' : 'differs'}><th scope="row">{x.label}</th><td>{x.a}</td><td>{x.b}</td></tr>)}</tbody>
                </table></div>
                <p class="ad-sub">Det som skiljer är i fetstil. De första {SETTLE} sekunderna räknas inte i det som är ”som mest”.</p>
                {copier([a, b])}
            </section>
            <div class="ad-cards">
                {pair('Testspelare inne', (x) => x.here, String)}
                {pair('Så sent får spelarna veta', (x) => x.late, ms)}
                {pair('Längsta paus mellan två uppdateringar', (x) => x.gap, ms)}
                {pair('Arbete per uppdatering', (x) => x.work, ms)}
            </div>
        </>;
    };

    const result = (r: Run, going: boolean) => {
        const at = (x: Row) => r.started + x.at * 1000, now = r.rows.at(-1), full = going ? Math.max(60, now?.at ?? 0) : Math.max(1, now?.at ?? 1);
        const known = (v: number | undefined, show: (v: number) => string) => (v === undefined || v < 0 ? 'okänt' : show(v));
        const card = (title: string, pick: (x: Row) => number, show: (v: number) => string, sub: string, limit?: { at: number; label: string }, top?: number) => {
            const points: Point[] = r.rows.map((x) => [at(x), pick(x) < 0 ? null : pick(x)]), peak = most(r.rows, pick);
            const big = going ? known(now && pick(now), show) : known(peak, show);
            return (
                <section class="ad-card" key={title}>
                    <h3>{title}</h3><p class="ad-num">{going ? big : `som mest ${big}`}</p><p class="ad-sub">{sub}</p>
                    <Curve label={`${title} under testet, ${going ? 'nu' : 'som mest'} ${big}.`} points={points} from={r.started} to={r.started + full * 1000} gap={4 * EVERY} show={show} time={(t) => clockOf((t - r.started) / 1000)} limit={limit} top={top ?? niceTop(Math.max(limit?.at ?? 0, peak))} />
                </section>
            );
        };
        const left = r.setup.minutes * 60 - (ui.now - r.started) / 1000, lost = r.rows.reduce((a, x) => a + x.lost, 0);
        const curves = () => (
            <div class="ad-cards">
                {card('Testspelare inne', (x) => x.here, String, `riktiga spelare samtidigt: ${known(now?.real, String)}`, undefined, Math.max(r.setup.players, 4))}
                {card('Så sent får spelarna veta', (x) => x.late, ms, 'för en av tjugo uppdateringar, serverns klocka mot testets', { at: STRAIN.snapshots, label: `gräns ${STRAIN.snapshots} ms` })}
                {card('Längsta paus mellan två uppdateringar', (x) => x.gap, ms, 'servern, senaste minuten', { at: LATE_MS, label: `gräns ${LATE_MS} ms` })}
                {card('Arbete per uppdatering', (x) => x.work, ms, `som längst ${known(Math.max(...r.rows.map((x) => x.workMax)), ms)}`)}
                {card('Till varje testspelare', (x) => x.down, rate, `${rate(now?.up ?? 0)} från var och en`)}
                {r.rows.some((x) => x.cpu >= 0) && card('Processor', (x) => (x.cpu < 0 ? -1 : r.cpuLimit > 0 ? x.cpu / r.cpuLimit : x.cpu), percent, r.cpuLimit > 0 ? 'av det servern har' : 'av en hel kärna')}
                {r.rows.some((x) => x.throttled >= 0) && card('Bromsad processor', (x) => x.throttled, percent, 'av tiden')}
                {r.rows.some((x) => x.mem >= 0) && card('Minne', (x) => x.mem, mb, r.memLimit > 0 ? `av ${mb(r.memLimit)}` : 'gränsen är okänd', undefined, r.memLimit > 0 ? r.memLimit : undefined)}
                {card('Testets egen försening', (x) => x.own, ms, 'är den liten mäter testet servern, inte sig självt', { at: OWN_MOST, label: `gräns ${OWN_MOST} ms` })}
            </div>
        );
        return <>
            <section class={`ad-card ad-state ${going ? 'yellow' : r.why === 'time' || r.why === 'asked' ? 'green' : 'red'}`} role="status">
                <h2><i aria-hidden="true" />{going ? (r.why ? 'Testet stannar' : `${r.setup.name} är i gång`) : `${r.setup.name} är klart`}</h2>
                <p>{r.setup.players} testspelare i {r.setup.minutes} min, {whereText(r.setup.at)}.</p>
                {going && !r.why && <p>{now ? `${now.here} av ${r.setup.players} är inne.` : 'De är på väg in.'} {clockOf(Math.max(0, left))} kvar.</p>}
                {r.text && <p>{r.text}</p>}
                {r.first && <p>Servern blev ansträngd efter {clockOf(r.first.at)}, med {r.first.here} testspelare inne: {r.first.text}.</p>}
                {!going && !r.first && r.rows.length > 0 && <p>Servern blev aldrig ansträngd.</p>}
                {r.slow && <p>Testet hann inte med: dess egna spelare var mer än {OWN_MOST} ms sena. Lita inte på siffrorna.</p>}
                {lost > 0 && <p>{lost} testspelare tappade anslutningen.</p>}
                {!going && r.left > 0 && <p>{r.left} testspelare var kvar på servern. De försvinner när deras anslutningar har tagit slut.</p>}
                {going && !r.why && <div class="ad-row"><button class="ad-btn red" disabled={ctx.props.busy} onClick={() => void send('/load/stop', {}, 'Testet är stoppat och alla testspelare har gått.')}>Stoppa testet</button></div>}
            </section>
            {r.rows.length > 0 && (going ? curves() : <details class="ad-card ad-curves"><summary>Kurvorna</summary>{curves()}</details>)}
            {!going && <p class="ad-sub">Version {r.commit || 'okänd'}. Servern skickade {sentText(r.sent)} till testet.{r.errors > 0 ? ` Servern sa nej ${r.errors} gånger: ${r.error}` : ''}</p>}
            {r.rows.length > 0 && copier([r])}
        </>;
    };

    return () => {
        const v = ui.view;
        if (!v) return <p class="ad-none">{ui.error || 'Ett ögonblick …'}</p>;
        return (
            <div class="ad-server">
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                {v.going ? result(v.run!, true) : <>{v.run && <>{result(v.run, false)}<h2 class="ad-h2">Nytt test</h2></>}{form(v.setups)}
                    {v.runs.length > 0 && earlier(v.runs)}
                    {ui.open.length === 1 && result(ui.open[0]!, false)}
                    {ui.open.length === 2 && compare(ui.open[0]!, ui.open[1]!)}</>}
            </div>
        );
    };
});
