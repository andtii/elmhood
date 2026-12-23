// Disc golf in the HUD (docs/design/games.md, "The HUD"): one thing at a time, as in a disc golf game
// on a phone. At the top the hole (a tap opens the score card), whose turn it is or the way to go, and
// the exit; under it the players and the wind. At my lie the disc itself lies on the screen: pull it
// back and let go. The bag is a sheet. While the disc flies there is only how far it has come; then a
// card says where it lies, and one with everyone's results ends the hole. What is hidden meanwhile
// (the toolbar, the walking buttons) goes by the classes this puts on the page (`dg-…`,
// discgolf.css). Also the score card ("Protokoll") that the Lekar panel shows. Swedish labels.
import { component, effect } from 'sigx';
import { DISC_KINDS, MISSED, type DiscKind, type GolfCard, type ThrowStyle } from '@elmhood/protocol';
import { GOLF, named, padLine } from '../input/games.ts';
import { fingers, hands, told } from '../input/playing.ts';
import { mapToggle } from '../map/store.ts';
import { closePanel, isOpen, openPanel, togglePanel } from '../hud/panels.ts';
import { play } from '../games/state.ts';
import { angleName, colourFor, golf, golfAiming, golfMode, golfRoundActive, GREEN_FROM, holeOf, holesOf, meOn, myCard, numbersOf, OVER, parText, round, specOf, styleName, TILT_MAX, totals } from './store.ts';
import { LEAST, metres, PULL, pullOf, pullRoom, SIDE, statusOf } from './rules.ts';
import { discLines } from './preview.ts';
import { throwNow } from './throw.ts';
import { golfSounds } from './sounds.ts';
import { sign, signEl, TEE_COLOUR } from './guide.ts';
import './news.ts';
import './discgolf.css';

/** The ring round the disc: its radius, and its way round. */
const R = 62, ROUND = 2 * Math.PI * R;
const FREDOKA = 'dg-f';

const MODES = ['aim', 'pull', 'fly', 'walk'] as const;

/** The disc's line seen from above, thrown hyzer, flat and anhyzer (kept per disc and style). */
const lines = new Map<string, number[][]>();
function linesOf(disc: DiscKind, style: ThrowStyle) {
    const key = `${disc}:${style}`;
    let ls = lines.get(key);
    if (!ls) lines.set(key, ls = discLines(specOf(disc), style));
    return ls;
}

/** A disc on paper: its lines with how far they go, the basket's distance dashed, its numbers. */
function DiscCard(props: { cls: string }) {
    const s = specOf(golf.disc), ls = linesOf(golf.disc, golf.style === 'putt' ? 'bh' : golf.style), c = myCard(), h = c && holeOf(c), p = c && meOn(c);
    const left = h && p ? Math.hypot(h.basket.x - ((p.strokes[c.hole] ?? 0) ? p.x : h.tee.x), h.basket.z - ((p.strokes[c.hole] ?? 0) ? p.z : h.tee.z)) : 0;
    const Y = (m: number) => 164 - m * 1.6;
    const path = (l: number[]) => {
        const at = (i: number) => `${(80 + l[i]! * 1.15).toFixed(1)} ${Y(l[i + 1]!).toFixed(1)}`;
        let o = `M${at(0)}`;
        for (let i = 2; i < l.length; i += 2) o += `L${at(i)}`;
        return o;
    };
    return (
        <div class={`dg-paper ${props.cls}`}>
            <b>{s.name}</b><small>{s.type} · {styleName(golf.style)}</small>
            <svg viewBox="0 0 138 172" width="138" height="172" role="img" aria-label="Discens bana sedd uppifrån">
                <g stroke="#D9DEEA" stroke-width="1"><path d="M22 124h116M22 84h116M22 44h116M22 4h116" /></g>
                {[25, 50, 75, 100].map((m) => <text x="0" y={Y(m) + 3}>{m}</text>)}
                {left > 0 && left < 100 && <path d={`M22 ${Y(left).toFixed(1)}h116`} stroke="#A87400" stroke-width="2" stroke-dasharray="4 3" />}
                <g fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <path d={path(ls[0]!)} stroke="#9AA5BF" stroke-width="2" /><path d={path(ls[2]!)} stroke="#9AA5BF" stroke-width="2" />
                    <path d={path(ls[1]!)} stroke="#1d2742" stroke-width="7" /><path d={path(ls[1]!)} stroke={s.colour} stroke-width="4.5" />
                </g>
                <circle cx="80" cy="164" r="5" fill="#C9503A" />
            </svg>
            <div class="dg-nums">{([['Fart', s.speed], ['Glid', s.glide], ['Sväng', s.turn], ['Krok', s.fade]] as const).map(([l, n]) => <span><b>{n < 0 ? `−${-n}` : n}</b><small>{l}</small></span>)}</div>
        </div>
    );
}

const Arrow = () => <svg class="dg-way" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2l7.5 17L11 15.500 3.500 19z" fill="currentColor" /></svg>;
const Tick = () => <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.500 7.500l3 3 6-7" fill="none" stroke="#7BD08A" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /></svg>;
const BagIcon = () => (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M13 9V7a7 7 0 0 1 14 0v2" fill="none" stroke="#F6EFE4" stroke-width="2.500" /><rect x="6" y="9" width="28" height="28" rx="7" fill="#C9503A" /><path d="M6 20h28v10a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z" fill="#A43D2B" />
        <rect x="11" y="14" width="18" height="3.400" rx="1.700" fill="#3c8dde" /><rect x="11" y="18" width="18" height="3.400" rx="1.700" fill="#F2C14E" /><rect x="11" y="22" width="18" height="3.400" rx="1.700" fill="#5bbf6a" />
    </svg>
);
/** The hand on the disc, and which way it spins; a forehand is the mirror of a backhand. */
const HandIcon = (p: { flip: boolean; colour: string }) => (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><g transform={p.flip ? 'translate(40 0) scale(-1 1)' : 'translate(0 0)'}>
        <circle cx="18" cy="23" r="11" fill={p.colour} /><path d="M27 37c-1-6-2-9-5-12-1.600-1.600.6-4 2.600-2.600l3.400 2.600c2-1 5 .5 6 4l1 8z" fill="#F2C9A5" />
        <path d="M9 11C14 4 25 3 31 11M32.500 4.500L32 12.500l-7.500-2" fill="none" stroke="#F6EFE4" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" />
    </g></svg>
);
const BasketIcon = () => <svg width="22" height="28" viewBox="0 0 22 28" aria-hidden="true"><path d="M3 4h16M5 5l4 10M17 5l-4 10M11 1v25M4 16h14v4H4z" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" /></svg>;

/** The hole (a tap opens the score card) and whose turn it is, or the way. */
function Top(props: { c: GolfCard }) {
    const c = props.c, h = holeOf(c), p = meOn(c), n = p?.strokes[c.hole] ?? 0;
    const s = statusOf(c, play.myId, golf.way, golfMode());
    return (
        <div class="dg-top">
            <button class="dg-hole" aria-label={`Hål ${h?.n}, par ${h?.par}. Öppna protokollet`} onClick={() => togglePanel('lekar')}>
                <i class={FREDOKA}>{h?.n}</i><span><b>Par {h?.par}</b><small>{p?.done ? `${n} kast` : `Kast ${n + (golf.flying || c.flight?.id === play.myId ? 0 : 1)}`}</small></span>
            </button>
            {s && (
                <div class={`dg-status ${s.kind}`} role="status" style={s.kind === 'other' ? { '--dg-c': colourFor(c, s.id) } : s.kind === 'way' ? { '--dg-c': s.to === 'disc' ? colourFor(c, play.myId) : TEE_COLOUR } : {}}>
                    {s.kind === 'other' && <i class="dg-dot" />}
                    {(s.kind === 'way' || (s.kind === 'own' && s.dist > 0)) && <Arrow />}
                    <span class="dg-st">{s.text}</span>
                    {(s.kind === 'way' || s.kind === 'own') && s.dist > 0 && <b>{metres(s.dist)}</b>}
                </div>
            )}
        </div>
    );
}

/** Everybody's colour and how they stand; whoever throws on yellow, with the name. */
function Players(props: { c: GolfCard }) {
    const c = props.c, t = totals(c), now = c.flight?.id ?? c.turn;
    return (
        <div class="dg-players" role="list" aria-label="Spelarna">
            {c.players.map((p, i) => (
                <span role="listitem" class={`dg-who${p.id === now ? ' now' : ''}${p.away ? ' away' : ''}`} style={{ '--dg-c': colourFor(c, p.id) }}>
                    <i class="dg-dot" /><em>{p.id === play.myId ? 'Du' : p.name}</em>{p.away ? <small>borta</small> : <b>{parText(t[i]!.par)}</b>}{p.done && <Tick />}
                </span>
            ))}
        </div>
    );
}

function Wind(props: { c: GolfCard }) {
    const w = props.c.wind;
    if (!w) return null;
    const v = w.v.toFixed(1).replace('.', ',');
    return (
        <div class="dg-wind" role="img" aria-label={`Vind ${v} meter per sekund`}>
            <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
                <circle cx="28" cy="28" r="21" fill="#2E3A5C" fill-opacity="0.9" /><circle cx="28" cy="28" r="23.5" fill="none" stroke="#F6EFE4" stroke-width="1.5" stroke-opacity="0.7" />
                {w.v >= 0.3 && <path class="dg-windway" d="M28 -7l10 14H18z" fill="#8FD3F4" stroke="#1d2742" stroke-width="1.5" />}
            </svg>
            <b>{v}</b><small>m/s</small>
        </div>
    );
}

/** The disc on the screen, its ring of power and the cone it leaves in; the bag and the hand beside it. */
const Aim = component(() => {
    let x0 = 0, y0 = 0, full = PULL, pointer = -1;
    const down = (e: PointerEvent) => {
        e.stopPropagation();
        if (e.button !== 0 || !golf.ready || golf.charging) return;
        const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect();
        el.setPointerCapture(e.pointerId);
        x0 = e.clientX; y0 = e.clientY; pointer = e.pointerId;
        full = pullRoom(r.top + r.height / 2, innerHeight);
        golf.dragging = true; golf.charging = true; golf.power = 0; golf.tilt = 0; golf.px = golf.py = 0;
    };
    const move = (e: PointerEvent) => {
        if (e.pointerId !== pointer || !golf.dragging) return;
        const dx = e.clientX - x0, dy = e.clientY - y0, p = pullOf(dx, dy, full, OVER, TILT_MAX);
        golf.power = p.power;
        if (golf.style !== 'putt') golf.tilt = p.tilt;
        golf.px = Math.max(-SIDE, Math.min(SIDE, dx)); golf.py = p.power * full;
    };
    const up = (e: PointerEvent) => {
        if (e.pointerId !== pointer || !golf.dragging) return;
        pointer = -1; golf.dragging = false;
        if (e.type !== 'pointercancel' && golf.charging && golf.power >= LEAST) throwNow();
        else { golf.charging = false; golf.power = 0; golf.tilt = 0; }
        golf.px = golf.py = 0;
    };
    return () => {
        const pull = golf.charging, s = specOf(golf.disc), pct = Math.round(golf.power * 100), putt = golf.style === 'putt';
        // the cone leans the way the disc will start: the other way from the pull
        const side = golf.dragging ? golf.px : (golf.tilt / TILT_MAX) * SIDE, tip = -side * 0.9, { px, py } = golf;
        const ring = golf.power > 1 ? '#E8463A' : golf.power >= GREEN_FROM ? '#7BD08A' : '#F2C14E';
        const angle = angleName(golf.tilt, golf.style);
        return (
            <>
                <div class="dg-disczone">
                    <svg class="dg-ring" viewBox="-130 -130 260 260" width="260" height="260" aria-hidden="true">
                        <defs><linearGradient id="dg-cone" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#F2C14E" stop-opacity="0.7" /><stop offset="1" stop-color="#F2C14E" stop-opacity="0.12" /></linearGradient></defs>
                        {pull && <polygon points={`${tip - 26},-116 ${tip + 26},-116 ${px + 46},${py} ${px - 46},${py}`} fill="url(#dg-cone)" />}
                        <circle r={R} fill="#1d2742" fill-opacity={pull ? 0.35 : 0} stroke="#1d2742" stroke-opacity="0.75" stroke-width="10" />
                        <circle r={R} fill="none" stroke="#7BD08A" stroke-opacity="0.75" stroke-width="10" stroke-dasharray={`${(((1 - GREEN_FROM) / OVER) * ROUND).toFixed(1)} ${ROUND.toFixed(1)}`} transform={`rotate(${((GREEN_FROM / OVER) * 360 - 90).toFixed(1)})`} />
                        {pull && golf.power > 0.005 && <circle r={R} fill="none" stroke={ring} stroke-width="10" stroke-dasharray={`${((golf.power / OVER) * ROUND).toFixed(1)} ${(ROUND + 10).toFixed(1)}`} transform="rotate(-90)" />}
                    </svg>
                    <button class="dg-grip" aria-label={`${s.name}: dra discen bakåt för att kasta`} style={{ background: s.colour, transform: `translate(${px}px, ${py}px)` }}
                        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                        <span><b>{s.name}</b><small>{numbersOf(s)}</small></span>
                    </button>
                    {pull && <div class="dg-angle" style={{ transform: `translateX(calc(-50% + ${Math.max(-110, Math.min(110, tip)).toFixed(0)}px))` }}><b>{angle}</b><small>{pct} %{golf.power > 1 ? ' · för hårt' : ''}</small></div>}
                    {!pull && (hands() === 'pad' ? <div class="dg-hint">{padLine(putt ? { ...GOLF, hand: ['', 'RB'] } : GOLF)}</div> : fingers()
                        ? <div class="dg-hint">Dra discen bakåt<svg width="200" height="26" viewBox="0 0 200 26" aria-hidden="true"><path d="M90 5l10 8 10-8M90 14l10 8 10-8" fill="none" stroke="#F6EFE4" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /></svg></div>
                        : <div class="dg-hint">Dra i bilden för att sikta · Dra discen bakåt och släpp</div>)}
                </div>
                {!pull && (!putt || !fingers()) && (
                    <button class="dg-tile dg-bag" onClick={() => { round.bag = true; golfSounds.bag(); }}><BagIcon />Väskan{!fingers() && <small>{told({ keys: '1–6', touch: '', pad: '✛ ↑↓' })}</small>}</button>
                )}
                {!pull && !putt && (
                    <button class="dg-tile dg-hand" aria-label={`${styleName(golf.hand)}: byt till ${golf.hand === 'bh' ? 'forehand' : 'bakhand'}`} onClick={() => { golf.hand = golf.hand === 'bh' ? 'fh' : 'bh'; }}>
                        <HandIcon flip={golf.hand === 'fh'} colour={s.colour} />{styleName(golf.hand)}{!fingers() && <small>{told({ keys: 'F', touch: '', pad: named(GOLF.hand) })}</small>}
                    </button>
                )}
                {!fingers() && <DiscCard cls="dg-corner" />}
            </>
        );
    };
});

/** The bag: six discs, and what the one in the hand does. */
const Bag = component(() => {
    const close = () => { round.bag = false; };
    return () => (
        <div class="dg-bagwrap">
            <button class="dg-bagout" aria-label="Stäng väskan" onClick={close} />
            <section class="dg-sheet" aria-label="Väskan">
                <header><b>Väskan</b><button class="dg-btn" onClick={close}>Klar</button></header>
                <div class="dg-sheetrow">
                    <div class="dg-discs">
                        {DISC_KINDS.map((k) => (
                            <button class={golf.disc === k ? 'on' : ''} aria-pressed={golf.disc === k ? 'true' : 'false'} title={specOf(k).type} onClick={() => { if (golf.disc !== k) golfSounds.pick(); golf.disc = k; }}>
                                <i style={{ background: specOf(k).colour }} />{specOf(k).name}
                            </button>
                        ))}
                    </div>
                    <DiscCard cls="" />
                </div>
            </section>
        </div>
    );
});

/** Where my disc lies, or how the hole went. */
function Result() {
    const r = round.result!;
    const waiting = r.kind === 'lie' && r.go === 'waiting';
    const proceed = () => {
        if (r.kind === 'lie' && r.go === 'disc') r.go = 'waiting';
        else round.result = null;
    };
    return (
        <section class={`dg-result ${r.kind}`} aria-label={r.title}>
            {r.kind === 'hole' && r.rows.length > 0
                ? (
                    <>
                        <header><b>{r.title}</b><small><span>Kast</span><span>Totalt</span></small></header>
                        <div class="dg-rows" role="list" aria-label="Resultat på hålet">
                            {r.rows.map((q) => (
                                <div role="listitem" class={q.id === play.myId ? 'me' : ''} style={{ '--dg-c': q.colour }}><i class="dg-dot" /><em>{q.name}</em><small>{q.word}</small><b>{q.strokes}</b><span>{parText(q.total)}</span></div>
                            ))}
                        </div>
                    </>
                )
                : <><h2>{r.title}</h2><p>{r.text}</p></>}
            <button class="dg-btn" disabled={waiting} onClick={proceed}>{waiting ? 'På väg…' : r.button}</button>
        </section>
    );
}

/** The sign for the basket, the tee or my disc; guide.ts puts it where it belongs, every frame. */
const GolfSign = component((ctx) => {
    ctx.onUnmounted(() => { signEl.el = null; });
    return () => (
        <div class={`dg-sign ${sign.kind || 'off'}${sign.edge ? ` edge ${sign.edge}` : ''}${sign.below ? ' below' : ''}`} data-hud-free="" aria-hidden="true" style={{ '--dg-c': sign.colour || '#F2C14E' }} ref={(el: HTMLElement | null) => { signEl.el = el; }}>
            {sign.kind === 'basket' && <BasketIcon />}
            <span>{sign.kind === 'basket' ? metres(sign.dist) : sign.edge ? <>{sign.text}<small>{metres(sign.dist)}</small></> : sign.kind === 'disc' ? `${sign.text} ${metres(sign.dist)}` : sign.text}</span>
            {sign.edge && <svg width="34" height="34" viewBox="0 0 38 38"><circle cx="19" cy="19" r="19" fill="#1d2742" /><path d={sign.edge === 'right' ? 'M14 9l10 10-10 10' : 'M24 9L14 19l10 10'} fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /></svg>}
        </div>
    );
});

/** A round being played, or its winners. */
export const GolfHud = component((ctx) => {
    const cls = document.body.classList;
    // what the page hides meanwhile (discgolf.css)
    const off = effect(() => {
        const m = golfMode(), active = golfRoundActive();
        if (active && !cls.contains('dg-round')) {
            closePanel('menu');
            mapToggle.fn?.(false);
        }
        cls.toggle('dg-round', active);
        for (const k of MODES) cls.toggle(`dg-${k}`, m === k);
        cls.toggle('dg-busy', golfAiming(m) || m === 'fly' || (m !== '' && !!round.result));
        if (round.bag && m !== 'aim') round.bag = false;
    });
    ctx.onUnmounted(() => { off.stop(); cls.remove('dg-round', 'dg-busy', ...MODES.map((k) => `dg-${k}`)); });
    return () => {
        const c = myCard(), m = golfMode();
        if (!c) return null;
        if (c.over) {
            const win = totals(c).filter((p) => c.winners.includes(p.id)), best = win[0];
            return win.length && !isOpen('lekar') ? (
                <div class="lk-pill dg-win" onClick={() => openPanel('lekar')}>
                    🏆 {win.map((p) => (p.id === play.myId ? 'Du' : p.name)).join(' och ')} vann{best ? ` · ${best.strokes} slag (${parText(best.par)})` : ''}
                </div>
            ) : null;
        }
        if (!m) return null;
        const still = m === 'aim' || m === 'walk';
        return (
            <>
                <GolfSign />
                {still && <Top c={c} />}
                {still && c.players.length > 1 && <Players c={c} />}
                {still && <Wind c={c} />}
                {still && (golf.note
                    ? <div class="dg-toast bad" role="alert" data-hud-free=""><small>{golf.note}</small></div>
                    : round.toast && <div class="dg-toast" role="status" data-hud-free="" style={{ '--dg-c': round.toast.colour }}><b>{round.toast.colour && <i class="dg-dot" />}{round.toast.title}</b>{round.toast.text && <small>{round.toast.text}</small>}</div>)}
                {golfAiming(m) && !round.bag && <Aim />}
                {m === 'aim' && round.bag && <Bag />}
                {m === 'fly' && <div class="dg-flown" role="status"><b>{golf.flown}</b> m</div>}
                {still && !golf.landingView && round.result && <Result />}
            </>
        );
    };
});

/** A course's holes nine at a time, as a score card has them: a phone has no room for eighteen side by side. */
const nines = <T,>(holes: T[]) => Array.from({ length: Math.ceil(holes.length / 9) }, (_, i) => ({ from: i * 9, part: holes.slice(i * 9, i * 9 + 9), last: i * 9 + 9 >= holes.length }));

/** The score card: holes, par, each player's strokes, totals and over/under par (under the last nine). */
export function GolfCardTable() {
    const c = myCard();
    if (!c) return null;
    const holes = holesOf(c), t = totals(c);
    return (
        <div class="dg-card">
            <div class="lk-title">Protokoll</div>
            {nines(holes).map(({ from, part, last }) => <table>
                <thead>
                    <tr><th>Hål</th>{part.map((h) => <th class={h.n - 1 === c.hole && !c.over ? 'now' : ''}>{h.n}</th>)}{last && <><th>Tot</th><th>±</th></>}</tr>
                    <tr class="dg-par"><td>Par</td>{part.map((h) => <td>{h.par}</td>)}{last && <><td>{holes.reduce((s, h) => s + h.par, 0)}</td><td /></>}</tr>
                </thead>
                <tbody>
                    {c.players.map((p, i) => (
                        <tr class={`${p.id === play.myId ? 'me' : ''}${c.winners.includes(p.id) ? ' win' : ''}`}>
                            <td>{c.winners.includes(p.id) ? '🏆 ' : ''}{p.name}{p.away && !c.over ? <small class="dg-gone"> borta</small> : ''}</td>
                            {part.map((_, i) => from + i).map((k) => <td class={k === c.hole && !c.over && c.turn === p.id ? 'now' : ''}>{k < p.strokes.length && p.strokes[k] === MISSED ? '–' : k < p.strokes.length && (k < c.hole || p.done || c.over || p.strokes[k]! > 0) ? p.strokes[k] : ''}</td>)}
                            {last && <><td>{t[i]!.strokes}</td><td>{parText(t[i]!.par)}</td></>}
                        </tr>
                    ))}
                </tbody>
            </table>)}
        </div>
    );
}
