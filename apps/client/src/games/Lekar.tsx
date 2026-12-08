// "Lekar" (games): a button under the train button (key L) opening a small panel. For now one
// game, kurragömma: make a game (your figure starts to glow), others walk up and join, you start
// it. One random player counts for 30 s with a blurred screen, then has 3 minutes to find the rest.
import { component } from 'sigx';
import type { GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { hud, me } from '../state.ts';
import { remotes, sendGame } from '../net/net.ts';
import { play, myGame, secondsLeft, endsAt, counting } from './state.ts';

const FIND = 2.5;   // metres: the seeker finds someone by walking up to them
import './lekar.css';

const JOIN_NEAR = 8; // metres from a waiting host to offer "Gå med"

export const nameOf = (id: number) => (id === play.myId ? hud.name || 'du' : remotes.get(id)?.name ?? '…');
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Where a remote player is now (their newest sample), or null. */
function whereIs(id: number) {
    const r = remotes.get(id);
    const e = r?.samples[r.samples.length - 1]?.e;
    return e ? { x: e.x, z: e.z } : null;
}

/** The nearest waiting game whose host is within JOIN_NEAR metres. */
export function joinable(): GameInfo | null {
    if (myGame()) return null;
    let best: GameInfo | null = null, bd = JOIN_NEAR;
    for (const g of play.games) {
        if (g.phase !== 'lobby') continue;
        const p = whereIs(g.host);
        if (!p) continue;
        const d = Math.hypot(p.x - me.position.x, p.z - me.position.z);
        if (d < bd) { bd = d; best = g; }
    }
    return best;
}

function Panel() {
    const g = myGame();
    const close = () => { play.panel = false; play.note = ''; };
    let body;
    if (!g) {
        body = (
            <>
                <div class="lk-card">
                    <div class="lk-title">🙈 Kurragömma</div>
                    <p>En räknar i 30 sekunder med suddig skärm medan de andra gömmer sig. Sedan har räknaren 3 minuter på sig att hitta alla. Gå fram till någon för att hitta den. Flygläget är avstängt under leken.</p>
                    <button class="lk-btn" onClick={() => { play.note = ''; sendGame('create'); }}>Skapa lek</button>
                </div>
                <p class="lk-muted">Ser du någon som lyser? Gå fram till den och tryck {TOUCH ? '"Gå med"' : 'J'} för att vara med.</p>
            </>
        );
    } else if (g.phase === 'lobby') {
        const host = g.host === play.myId;
        body = (
            <div class="lk-card">
                <div class="lk-title">🙈 Kurragömma</div>
                <p>{host ? 'Du lyser nu. Be de andra gå fram till dig och trycka "Gå med".' : `Du är med i ${g.hostName}s lek. Väntar på att ${g.hostName} startar.`}</p>
                <ul class="lk-players">{g.players.map((id) => <li>{nameOf(id)}{id === g.host ? ' ⭐' : ''}</li>)}</ul>
                <div class="lk-row">
                    {host && <button class="lk-btn" disabled={g.players.length < 2} onClick={() => sendGame('start')}>{g.players.length < 2 ? 'Väntar på spelare…' : 'Starta'}</button>}
                    <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>{host ? 'Avbryt' : 'Lämna'}</button>
                </div>
            </div>
        );
    } else {
        body = (
            <div class="lk-card">
                <div class="lk-title">🙈 Kurragömma</div>
                <p>{g.phase === 'over' ? 'Leken är slut.' : g.seeker === play.myId ? 'Du letar.' : 'Du gömmer dig.'} Räknare: {nameOf(g.seeker)}</p>
                <ul class="lk-players">{g.players.map((id) => <li class={g.found.includes(id) ? 'found' : ''}>{nameOf(id)}{id === g.seeker ? ' 👀' : g.found.includes(id) ? ' ✓' : ''}</li>)}</ul>
                {g.phase !== 'over' && <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna leken</button>}
            </div>
        );
    }
    return (
        <div class="lk-panel" onClick={(e: MouseEvent) => e.stopPropagation()}>
            <div class="lk-head"><b>Lekar</b><button class="lk-x" title="Stäng (L)" onClick={close}>✕</button></div>
            {body}
            {play.note && <div class="lk-note">{play.note}</div>}
        </div>
    );
}

export const Lekar = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        if (e.repeat || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) return;
        if (e.code === 'KeyL') { play.panel = !play.panel; play.note = ''; }
        if (e.code === 'KeyJ') { const g = joinable(); if (g) { play.note = ''; sendGame('join', g.id); } }
    };
    window.addEventListener('keydown', onKey);
    // 4 times a second: redraw the clocks, blur the counting seeker's screen, report finds
    const reported = new Map<number, number>();
    const timer = window.setInterval(() => {
        ui.tick++;
        document.body.classList.toggle('lk-blind', counting());
        const g = myGame();
        if (!g || g.phase !== 'seeking' || g.seeker !== play.myId) return;
        const now = performance.now();
        for (const id of g.players) {
            if (id === play.myId || g.found.includes(id) || now - (reported.get(id) ?? -1e9) < 1000) continue;
            const p = whereIs(id);
            if (p && Math.hypot(p.x - me.position.x, p.z - me.position.z) <= FIND) { reported.set(id, now); sendGame('found', g.id, id); }
        }
    }, 250);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); document.body.classList.remove('lk-blind'); });

    return () => {
        void ui.tick; void endsAt;
        const g = myGame();
        const join = joinable();
        const seeker = g?.seeker === play.myId;
        const s = g ? secondsLeft(g) : 0;
        const hidersLeft = g ? g.players.length - 1 - g.found.length : 0;
        return (
            <>
                {!play.panel && <button class="lekar-btn" title="Lekar (L)" onClick={() => { play.panel = true; }}>{TOUCH ? '🙈 lekar' : 'L · lekar'}</button>}
                {play.panel && <Panel />}
                {join && (
                    <div class="lk-join">
                        <span>🙈 {join.hostName} vill leka kurragömma</span>
                        <button class="lk-btn" onClick={() => { play.note = ''; sendGame('join', join.id); }}>Gå med{TOUCH ? '' : ' (J)'}</button>
                    </div>
                )}
                {g && g.phase === 'counting' && (seeker
                    ? <div class="lk-big"><div class="lk-count">{s}</div><div>Blunda och räkna! De andra gömmer sig.</div></div>
                    : <div class="lk-pill">Göm dig! {nameOf(g.seeker)} räknar · {s}</div>)}
                {g && g.phase === 'seeking' && (seeker
                    ? <div class="lk-pill">👀 Leta! Hittade {g.found.length} av {g.players.length - 1} · {clock(s)}</div>
                    : g.found.includes(play.myId)
                        ? <div class="lk-pill">Du blev hittad! {hidersLeft} gömmer sig fortfarande · {clock(s)}</div>
                        : <div class="lk-pill">🤫 Göm dig! {nameOf(g.seeker)} letar · {clock(s)}</div>)}
                {g && g.phase === 'over' && (
                    <div class="lk-big lk-result"><div class="lk-title">{g.winner === 'seeker' ? `${nameOf(g.seeker)} hittade alla!` : 'De gömda vann!'}</div><div>Kurragömman är slut.</div></div>
                )}
                {g && g.phase === 'lobby' && g.host === play.myId && !play.panel && (
                    <div class="lk-pill">Du lyser! {g.players.length - 1} med · <button class="lk-link" onClick={() => { play.panel = true; }}>{g.players.length < 2 ? 'väntar' : 'starta'}</button></div>
                )}
            </>
        );
    };
});
