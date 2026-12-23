// The billboard's prompt and its full-screen events view. Standing in front of the screen on
// Stortorget (place.ts `canOpen`) shows one prompt at the bottom centre (the HUD's zone E):
// "Öppna evenemang", O, the gamepad's B, or a tap. The view opens by growing out of the screen's
// rectangle on the page into full screen, lists what is on today, this week and later, grouped by
// day, with filters by when and by category; picking an event shows it whole with a link out to
// its official page (a new tab). Esc, the close button, O or B close it; the player stands still
// while it is open (player/Player.tsx).
import { fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import type { TownEvent } from '@elmhood/protocol';
import { hud } from '../state.ts';
import { serverNow } from '../trains/timetable.ts';
import { byDay, groups, isOn, longDate, styleOf, timeLabel, topCategories, whenOf, WHEN_LABEL, parts, shortDay, shortMonth, styleOfCategory, statusOf, type When } from './format.ts';
import { currentEvents, eventsData, eventsUi, pictureUrl } from './store.ts';
import { closeEvents, openEvents, zoomFrom as from } from './actions.ts';
import './events.css';

const Calendar = () => (
    <svg class="ev-ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 2v4M16 2v4M8 14h2M14 14h2M8 17h2" />
    </svg>
);

function DateTile(props: { e: TownEvent; now: number }) {
    const t = Math.max(props.e.start, props.now);
    return (
        <span class="ev-date" aria-hidden="true">
            <small>{shortDay(t)}</small><b>{parts(t).d}</b><small>{shortMonth(t)}</small>
        </span>
    );
}

/** The one prompt (zone E), in front of the screen; on a touch screen not while the pick-up
 *  button holds that place. */
const prompt = () => eventsUi.near && !eventsUi.open && !(fingers() && hud.carry) && (
    <button class={fingers() ? 'ev-prompt touch' : 'ev-prompt chip'} aria-label="Öppna evenemang" onClick={openEvents} onPointerDown={(e: Event) => e.stopPropagation()}>
        <Calendar /><span>Öppna evenemang</span><Key k="O" />
    </button>
);

export const EventsView = component((ctx) => {
    const ui = ctx.signal({ when: 'all' as 'all' | When, cat: '', sel: '', narrow: window.innerWidth < 760 });
    const onKey = (e: KeyboardEvent) => {
        if (!eventsUi.open) return;
        if (e.code === 'Escape') { e.preventDefault(); if (ui.narrow && ui.sel) ui.sel = ''; else closeEvents(); }
    };
    const onResize = () => { ui.narrow = window.innerWidth < 760; };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); });

    const detail = (e: TownEvent, now: number) => {
        const s = styleOf(e);
        const sample = eventsData.source === 'sample';
        return (
            <article class="ev-detail" style={`--c:${s.colour}`} aria-label={e.title}>
                {ui.narrow && <button class="ev-back" onClick={() => { ui.sel = ''; }}>‹ Alla evenemang</button>}
                {pictureUrl(e) && <img class="ev-hero" src={pictureUrl(e)} alt="" decoding="async" />}
                <div class="ev-detail-top">
                    <DateTile e={e} now={now} />
                    <div>
                        <p class="ev-cat">{s.icon} {e.categories.join(' · ') || 'Evenemang'}</p>
                        <h2>{e.title}</h2>
                    </div>
                </div>
                <dl class="ev-facts">
                    <dt>När</dt><dd>{isOn(e, now) && <span class="ev-live">Pågår nu</span>}{longDate(e.start)}, {timeLabel(e)}</dd>
                    {e.place && <><dt>Var</dt><dd>{e.place}{e.address && <small>{e.address}</small>}</dd></>}
                </dl>
                {e.description && e.description.split('\n\n').map((p) => <p class="ev-text">{p}</p>)}
                {sample && <p class="ev-note">Exempel: det här evenemanget är påhittat. Riktiga evenemang finns i kommunens kalender.</p>}
                {e.url && (
                    <a class="ev-link" href={e.url} target="_blank" rel="noopener noreferrer">
                        {sample ? 'Till evenemangskalendern' : `Läs mer hos ${eventsData.from}`} <span aria-hidden="true">↗</span>
                    </a>
                )}
            </article>
        );
    };

    return () => {
        if (!eventsUi.open) return prompt() || null;
        const now = serverNow();
        const all = currentEvents(now);
        const cats = topCategories(all);
        const counts = { all: all.length, today: 0, week: 0, later: 0 } as Record<string, number>;
        for (const g of groups(all, now)) counts[g.when] = g.events.length;
        const shown = all.filter((e) => (ui.when === 'all' || whenOf(e, now) === ui.when) && (!ui.cat || e.categories.includes(ui.cat)));
        const sel = shown.find((e) => e.id === ui.sel) ?? (ui.narrow ? undefined : shown[0]);
        const days = byDay(shown, now);
        const st = statusOf(eventsData.source, eventsData.from);
        const style = `--t:${from.t}px;--r:${from.r}px;--b:${from.b}px;--l:${from.l}px`;
        let n = 0;
        return (
            <section class={`ev-view${from.has ? ' from-screen' : ''}${ui.narrow ? ' narrow' : ''}${ui.narrow && sel ? ' reading' : ''}`} style={style}
                role="dialog" aria-modal="true" aria-label="Evenemang i Älmhult" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="ev-head">
                    <div class="ev-title">
                        <small>Stortorget · Älmhult</small>
                        <h1>På gång i Älmhult</h1>
                        <p class={st.kind === 'live' || st.kind === 'loading' ? 'ev-src' : 'ev-src warn'}>{st.line}</p>
                    </div>
                    <button class="ev-close" aria-label="Stäng" title="Stäng (Esc)" onClick={closeEvents}>
                        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        <Key k="Esc" />
                    </button>
                </header>
                <nav class="ev-filters" aria-label="Visa">
                    {(['all', 'today', 'week', 'later'] as const).map((w) => (
                        <button class={ui.when === w ? 'on' : ''} aria-pressed={ui.when === w} disabled={w !== 'all' && !counts[w]}
                            onClick={() => { ui.when = w; ui.sel = ''; }}>
                            {w === 'all' ? 'Alla' : WHEN_LABEL[w]}<span>{counts[w]}</span>
                        </button>
                    ))}
                    {cats.length > 1 && <i class="ev-sep" />}
                    {cats.length > 1 && cats.map((c) => (
                        <button class={ui.cat === c ? 'cat on' : 'cat'} aria-pressed={ui.cat === c} style={`--c:${styleOfCategory(c).colour}`}
                            onClick={() => { ui.cat = ui.cat === c ? '' : c; ui.sel = ''; }}>{c}</button>
                    ))}
                </nav>
                <div class="ev-body">
                    <ol class="ev-list" aria-label="Evenemang">
                        {days.length === 0 && <li class={st.kind === 'down' ? 'ev-empty warn' : 'ev-empty'}>{all.length ? 'Inget som passar filtret.' : <><b>{st.empty}</b>{st.emptySub && <span>{st.emptySub}</span>}</>}</li>}
                        {days.map((d) => (
                            <li class="ev-day">
                                <h3>{d.label}</h3>
                                {d.events.map((e) => {
                                    const s = styleOf(e);
                                    const i = Math.min(n++, 14);
                                    return (
                                        <button class={sel && sel.id === e.id ? 'ev-card on' : 'ev-card'} style={`--c:${s.colour};--i:${i}`} onClick={() => { ui.sel = e.id; }}>
                                            <DateTile e={e} now={now} />
                                            <span class="ev-card-text">
                                                <b>{e.title}</b>
                                                <small>{isOn(e, now) ? <em>Pågår nu · </em> : ''}{timeLabel(e)}{e.place ? ` · ${e.place}` : ''}</small>
                                            </span>
                                            {pictureUrl(e)
                                                ? <img class="ev-card-pic" src={pictureUrl(e)} alt="" loading="lazy" decoding="async" />
                                                : <span class="ev-card-ico" aria-hidden="true">{s.icon}</span>}
                                        </button>
                                    );
                                })}
                            </li>
                        ))}
                    </ol>
                    {sel && detail(sel, now)}
                </div>
                <footer class="ev-foot">
                    <a href={eventsData.link} target="_blank" rel="noopener noreferrer">Alla evenemang hos {eventsData.from} ↗</a>
                </footer>
            </section>
        );
    };
});

