// The title screen: the first thing anybody sees. Älmhult painted in the Kuller style (Scene.tsx)
// as it is right now (the hour, the sky, snow or rain: sky.ts, from sky/environment.ts), the
// player's own figure standing in the street with their name over it, what goes on in town
// (players, the weather), and a train ticket: a guest's single ticket to fill in
// a name on and "Spela" (it asks the Worker for a join token: net/join.ts), the "Logga in" tab
// (account/SignIn.tsx: a mailed code, a passkey, Google), or a signed-in player's
// season card, who is here only when going straight into town came to nothing (Gate.tsx).
//
// The check scripts find it by `.join`, `.join input`, `.join form`, `.join button[type=submit]`
// and `.join .sign-link` (the "Logga in" tab): keep one input and one submit button here while
// signing in is closed, and the tab the only `.sign-link`.
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { toSwedish } from '@elmhood/protocol';
import { hud } from '../hudState.ts';
import { TOUCH } from '../device.ts';
import { fetchJoin, type Joined } from '../net/join.ts';
import { gameUrl } from '../net/poll.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { encodeLook } from '../kuller/lookCode.ts';
import type { makePreview } from '../kuller/Preview.ts';
import { watched } from '../version/watch.ts';
import { prefetchGame } from '../start/load.ts';
import { pressed, reached } from '../start/times.ts';
import { SignIn } from '../account/SignIn.tsx';
import { account, canSignIn, fromGoogle, isAccount, loadAccount, logout, onSignedIn } from '../account/store.ts';
import { Perks } from '../account/Perks.tsx';
import { GUEST_NOTE } from '../account/members.ts';
import { environment, forecast, shownNow, startWeather, updateEnvironment } from '../sky/environment.ts';
import { moonAt, sunAt } from '../sky/sun.ts';
import { Scene, type SceneRefs } from './Scene.tsx';
import { palette, skySpot, titleSky, weatherWord } from './sky.ts';
import { funName } from './names.ts';
import { makeFall } from './fall.ts';
// the Kuller fonts (kuller/Creator.tsx loads the same files)
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-ext-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-ext-400.css';
import '@fontsource/nunito/latin-600.css';
import { CREDITS } from '../credits.ts';
import '@fontsource/nunito/latin-ext-600.css';
import './title.css';

const TIPS = [
    'Ta en cykel från ett ställ och cykla runt i byn.',
    'Tryck T vid stationen för att se när tågen går.',
    'Rådjuren skuttar iväg om du kommer för nära.',
    'Skriv en lapp på idéväggen i kommunhuset vid Stortorget.',
    'Y sätter på radion: Möckeln FM spelar för alla samtidigt.',
    'Slå på mikrofonen (U, eller mikrofonknappen) och prata med dem som står nära dig.',
    'Vinka till folk med G, de vinkar tillbaka.',
    'Tryck M för kartan och hoppa till dina vänner.',
    'Gå fram till skärmen på Stortorget och se vad som händer i stan.',
    'Butikerna har sina riktiga öppettider.',
];

const LOGO = 'Elmhood'.split('');
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const hhmm = (ms: number) => { const m = Math.floor(toSwedish(ms) / 60_000) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export type TitleProps = { onJoin: (name: string, j: Joined) => void };

export const Title = component<TitleProps>((ctx) => {
    const form = ctx.signal({
        name: hud.name, busy: false, signIn: false, note: fromGoogle(),
        tip: Math.floor(Math.random() * TIPS.length),
        clock: '', weather: '', players: -1,
    });
    const back = !!hud.name;
    // back from Google, new here: straight to the name their account gets
    if (account.pick) form.signIn = true;
    // (Gate.tsx has asked, and lets an account straight in: here it is only when that came to nothing)
    if (!account.info) void loadAccount();
    onSignedIn((j) => ctx.props.onJoin(j.name, { kind: 'token', token: j.token, name: j.name, pid: j.pid, look: j.look }));
    ctx.onUnmounted(() => onSignedIn(null));

    let preview: ReturnType<typeof makePreview> | null = null;
    let input: HTMLInputElement | null = null;
    const go = async (e: Event) => {
        e.preventDefault();
        // an account has its name: only a guest fills one in
        const typed = isAccount() ? account.info!.name : form.name.trim().slice(0, 20);
        if (!typed) { input?.focus(); preview?.express('forvanad', 1); return; }
        if (form.busy) return;
        pressed();
        // the Worker checks the name (packages/protocol/src/names.ts) and signs who we are
        form.busy = true;
        hud.joinError = '';
        const j = await fetchJoin(isAccount() ? undefined : typed, savedLook() ? encodeLook(savedLook()!) : undefined);
        form.busy = false;
        if (j.kind === 'refused') { hud.joinError = j.error; preview?.express('trott', 1.6); return; }
        ctx.props.onJoin(j.kind === 'token' ? j.name : typed, j);
        void loadAccount();
    };
    const dice = () => {
        form.name = funName(Math.random, form.name);
        hud.joinError = '';
        preview?.play('wave', 1.4);
        preview?.express('forvanad', 0.6);
    };
    let waved = 0;
    const typing = () => {
        // a wave now and then while the name is typed
        if (performance.now() - waved > 2500) { waved = performance.now(); preview?.play('wave', 1.2); }
    };

    // ---- the figure ----
    // a file of its own, with three.js: not in the page's first download, so the words don't wait for it
    let figureEl: HTMLElement | null = null, gone = false;
    const figure = (el: HTMLElement | null) => {
        if (!el || figureEl) return;
        figureEl = el;
        void watched(() => import('../kuller/Preview.ts'))().then(({ makePreview }) => {
            if (gone) return;
            try { preview = makePreview(el, { stage: false }); } catch { return; }   // no WebGL: no figure
            preview.setLook(savedLook() ?? DEFAULT_LOOK);
            preview.play('wave', 1.8);
            el.addEventListener('click', () => { preview?.play('dance', 2.2); preview?.express('forvanad', 1.2); });
        }, () => { /* no figure: the title works without it */ });
    };

    // ---- the town as it is now ----
    const refs: SceneRefs = { sun: null, moon: null, moonShade: null };
    let root: HTMLElement | null = null, fall: ReturnType<typeof makeFall> | null = null;
    let raf = 0, last = performance.now(), nextPaint = 0, nextTip = performance.now() + 7000;
    const sun = { elevation: 0, azimuth: 0 }, moon = { elevation: 0, azimuth: 0, lit: 0 };
    const paint = () => {
        const e = environment, sky = titleSky(e);
        if (root) {
            root.style.setProperty('--sky-top', sky.top);
            root.style.setProperty('--sky-mid', sky.mid);
            root.style.setProperty('--sky-low', sky.low);
            root.style.setProperty('--night', sky.night.toFixed(3));
            root.style.setProperty('--glow', sky.glow.toFixed(3));
            root.style.setProperty('--snow', sky.snow.toFixed(3));
            root.style.setProperty('--day', sky.day.toFixed(3));
            for (const [k, v] of Object.entries(palette(sky))) root.style.setProperty(k, v);
            root.classList.toggle('leafless', e.date.slice(5, 7) < '05' || e.date.slice(5, 7) > '10');
        }
        const shown = shownNow();
        sunAt(shown, sun); moonAt(shown, moon);
        const place = (g: SVGGElement | null, el: number, az: number) => {
            if (!g) return;
            const p = skySpot(el, az);
            g.setAttribute('transform', `translate(${(p.x * 16).toFixed(1)} ${(p.y * 9).toFixed(1)})`);
            g.style.opacity = String(Math.max(0, Math.min(1, (el + 2) / 5)) * (1 - sky.grey * 0.85));
        };
        place(refs.sun, sun.elevation, sun.azimuth);
        place(refs.moon, moon.elevation, moon.azimuth);
        // the moon's phase: the dark disc slides off as it fills
        refs.moonShade?.setAttribute('cx', String(-36 * moon.lit - 2));
        form.clock = hhmm(shown);
        form.weather = forecast() ? `${Math.round(e.airTemperature)}° ${weatherWord(e)}` : '';
    };
    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const dt = Math.min((now - last) / 1000, 0.1); last = now;
        updateEnvironment(dt);
        if (now >= nextPaint) { nextPaint = now + 2000; paint(); }
        if (now >= nextTip) { nextTip = now + 7000; form.tip = (form.tip + 1) % TIPS.length; }
        fall?.update(dt, environment.snowfall, environment.rain, Math.sin(environment.windDirection * Math.PI / 180) * Math.min(1, environment.wind / 10));
    };
    const mount = (el: HTMLElement | null) => {
        if (!el || root) return;
        root = el;
        updateEnvironment(0);
        paint();
        reached('title');
        prefetchGame(); // the game's files, now that the title screen is up (start/load.ts)
        raf = requestAnimationFrame(frame);
        if (!reduced && !TOUCH) {
            // the layers drift a little with the pointer
            el.addEventListener('pointermove', (e) => {
                el.style.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
                el.style.setProperty('--py', ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
            });
        }
    };

    // what goes on in town: the weather (sky/environment.ts), how many are playing
    startWeather();
    void fetch(gameUrl('/health'), { cache: 'no-store' }).then((r) => r.ok ? r.json() : null)
        .then((h: { players?: number } | null) => { if (typeof h?.players === 'number') form.players = h.players; })
        .catch(() => undefined);

    // on a phone the street stands on top of the ticket, however tall it is now (title.css `--ground`)
    let cardSize: ResizeObserver | null = null;
    const card = (el: HTMLElement | null) => {
        if (!el || cardSize) return;
        cardSize = new ResizeObserver(() => root?.style.setProperty('--ground', `${Math.round(el.offsetHeight + 24)}px`));
        cardSize.observe(el);
    };

    ctx.onUnmounted(() => {
        cardSize?.disconnect();
        cancelAnimationFrame(raf);
        gone = true;
        preview?.dispose(); preview = null;
    });

    return () => {
        // signing in is on (elmhood.com with accounts): a guest picks a tab; an account has its card
        const signed = isAccount(), tabs = canSignIn() && !signed, signing = tabs && form.signIn;
        const named = signed ? account.info!.name : signing && account.pick ? account.pick.name.trim() : form.name.trim();
        return (
            <div class={`join title${reduced ? ' still' : ''}${signing ? ' signing' : ''}`} ref={mount}>
                <Scene refs={refs} />
                <canvas class="ti-fall" ref={(el: HTMLCanvasElement) => { if (el && !fall) fall = makeFall(el); }} />

                <div class="ti-figure" ref={figure} title="Klicka på mig!">
                    <div class={named ? 'ti-tag' : 'ti-tag empty'}>{named || 'Du'}</div>
                </div>

                <div class="ti-ui">
                    <header class="ti-brand">
                        <div class="ti-placename"><span>Välkommen till</span> Älmhult</div>
                        <h1 class="ti-logo" aria-label="Elmhood">
                            {LOGO.map((c, i) => <span style={{ animationDelay: `${i * 0.09}s` }} aria-hidden="true">{c}</span>)}
                        </h1>
                        <p class="ti-tagline">Gå, cykla och snacka dig genom hela Älmhult<span class="ti-long">, tillsammans med alla andra</span>.</p>
                    </header>

                    <ul class="ti-live" aria-label="Just nu i Älmhult">
                        <li><b>{form.clock}</b><span>i Älmhult</span></li>
                        {form.weather && <li><b>{form.weather.split(' ')[0]}</b><span>{form.weather.split(' ').slice(1).join(' ')}</span></li>}
                        {form.players >= 0 && <li class="ti-players"><i />{form.players ? <><b>{form.players}</b><span>spelare i byn</span></> : <span>Ingen i byn – bli först!</span>}</li>}
                    </ul>

                    <div class="ti-card" ref={card}>
                        <div class={signed || signing ? 'ti-ticket pass' : 'ti-ticket'}>
                            <div class="tk-head">
                                <span>{signed || signing ? 'Årskort' : 'Biljett'}</span>
                                <span>{signed ? 'Giltigt · alla enheter' : signing ? 'Samma du, överallt' : 'Enkel resa · 1 vuxen'}</span>
                            </div>
                            {tabs && <div class="tk-tabs" role="tablist">
                                <button type="button" role="tab" aria-selected={!form.signIn} class={form.signIn ? 'tk-tab' : 'tk-tab on'} onClick={() => { form.signIn = false; }}>Spela som gäst</button>
                                <button type="button" role="tab" aria-selected={form.signIn} class={form.signIn ? 'tk-tab sign-link on' : 'tk-tab sign-link'} onClick={() => { form.signIn = true; }}>Logga in</button>
                            </div>}
                            {signing ? (
                                <div class="tk-signin">
                                    <Perks class="tk-perks" />
                                    <SignIn name={form.name.trim()} />
                                </div>
                            ) : (
                                <form class="tk-form join-name" onSubmit={go}>
                                    {signed ? (
                                        <div class="tk-holder">
                                            <div><small>Kortinnehavare</small><b>{account.info!.name}</b></div>
                                            <span class="tk-stamp" aria-hidden="true">Inloggad</span>
                                        </div>
                                    ) : <>
                                        <div class="tk-route">
                                            <div><small>Från</small><b>Var du än är</b></div>
                                            <svg viewBox="0 0 48 24" aria-hidden="true"><path d="M 2 12 H 42 M 34 4 L 44 12 L 34 20" /></svg>
                                            <div><small>Till</small><b>Älmhult</b></div>
                                        </div>
                                        <div class="tk-meta">
                                            <div><small>Avgår</small><b>{form.clock || 'Nu'}</b></div>
                                            <div><small>Spår</small><b>1</b></div>
                                            <div><small>Klass</small><b>Kuller</b></div>
                                        </div>
                                    </>}
                                    <div class="tk-perf" aria-hidden="true" />
                                    {!signed && <label class="tk-name">
                                        <small>{back ? 'Välkommen tillbaka!' : 'Vad heter du?'}</small>
                                        <span class="tk-field">
                                            <input placeholder="Ditt namn" maxLength={20} model={() => form.name} onKeydown={typing}
                                                autofocus={!TOUCH} autoComplete="nickname" spellCheck={false} ref={(el: HTMLInputElement) => { input = el; }} />
                                            <button type="button" class="tk-dice" onClick={dice} title="Slumpa ett namn" aria-label="Slumpa ett namn">
                                                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="8.5" cy="8.5" r="1.6" /><circle cx="15.5" cy="15.5" r="1.6" /><circle cx="15.5" cy="8.5" r="1.6" /><circle cx="8.5" cy="15.5" r="1.6" /><circle cx="12" cy="12" r="1.6" /></svg>
                                            </button>
                                        </span>
                                    </label>}
                                    {form.note && <p class="tk-note">{form.note}</p>}
                                    {hud.joinError && <p class="error" role="alert">{hud.joinError}</p>}
                                    <button type="submit" class="tk-go" disabled={form.busy}>
                                        <span>{form.busy ? 'Kliver på…' : 'Spela'}</span>
                                        {!form.busy && <Key k="Enter" />}
                                    </button>
                                    {tabs && <p class="tk-guest">{account.info?.can.members ? GUEST_NOTE : 'Som gäst sparas du bara på den här enheten.'}</p>}
                                </form>
                            )}
                        </div>
                        {signed && <button type="button" class="ti-out" onClick={() => { void logout(); }}>Inte du? Logga ut</button>}
                    </div>

                    <p class="ti-tip" aria-live="polite"><b>Tips</b> <span>{TIPS[form.tip]}</span></p>
                </div>
                <p class="ti-credit">{CREDITS}</p>
            </div>
        );
    };
});
