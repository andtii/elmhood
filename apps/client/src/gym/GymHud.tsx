// The gym on the HUD: the prompt by it (zone E, X), and the pass itself: which station, the score, the word over the
// figure, and the big buttons at the bottom, which are also what one looks at: the ring closes on the one at the bar,
// the meter runs round it for the burpees, the side that slips lights up. What moves is set as CSS variables every
// frame; the rest is drawn when it changes. A finger anywhere on that half (or at all) presses, so nobody has to aim.
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { Key } from '../hud/Key.tsx';
import { hands, told } from '../input/playing.ts';
import { gamepad } from '../input/pad.ts';
import { GYM_PAD, holds, named } from '../input/games.ts';
import { typingIn } from '../hud/typing.ts';
import { panels } from '../hud/panels.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { BEATS, GREEN, LEAD, MOST, NEAR, STATIONS, starsIn, starsOf, verdict, type Pad } from './game.ts';
import { leftOf } from './anims.ts';
import { buttons, gym, gymBest, keys, letGo, now, startGym, stopGym, taps, touches } from './state.ts';
import './gym.css';

gameScreen({ on: () => gym.on, full: true, leave: stopGym });

export const GymPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => gym.near && !gym.on && myTurn('utegym') && ui.free
        ? <PromptButton cls="glide-prompt" text="Träna på utegymmet" k="X" press={tapX('utegym')} data={{ 'data-gym': 'start' }} />
        : null;
});

const KEYS: Record<string, keyof Pad> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'act', Enter: 'act', ArrowUp: 'act', KeyW: 'act' };
const sides = (station: number) => STATIONS[station]!.id === 'hang' || STATIONS[station]!.id === 'planka';
const Stars = (p: { n: number; of?: number }) => <span class="gy-stars" aria-label={`${p.n} av ${p.of ?? 3} stjärnor`}>{Array.from({ length: p.of ?? 3 }, (_, i) => <i class={i < p.n ? 'on' : ''}>★</i>)}</span>;

export const GymHud = component((ctx) => {
    let root: HTMLElement | null = null, frame = 0;
    const down = (k: keyof Pad, by: Pad) => { by[k] = true; taps[k] = true; };
    const onKey = (e: KeyboardEvent) => {
        if (!gym.on || typingIn(e.target) || typingIn(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = KEYS[e.code];
        if (e.code === 'Escape' && !panels.open) { if (e.type === 'keydown') stopGym(); }
        else if (!k) return;
        else if (e.type === 'keyup') keys[k] = false;
        else if (!e.repeat) down(k, keys);
        e.preventDefault(); e.stopPropagation();
    };
    const lost = () => letGo();
    // each finger holds the half it came down on
    const fingers = new Map<number, keyof Pad>();
    const press = (e: PointerEvent) => {
        e.stopPropagation();
        if (gym.phase === 'over') return;
        e.preventDefault();
        const k = sides(gym.station) ? (e.clientX < innerWidth / 2 ? 'left' : 'right') : 'act';
        fingers.set(e.pointerId, k);
        down(k, touches);
    };
    const lift = (e: PointerEvent) => { const k = fingers.get(e.pointerId); if (!k) return; fingers.delete(e.pointerId); if (![...fingers.values()].includes(k)) touches[k] = false; };
    for (const t of ['keydown', 'keyup'] as const) window.addEventListener(t, onKey, true);
    window.addEventListener('blur', lost);
    for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, lift, true);

    const put = (k: string, v: number) => root!.style.setProperty(k, v.toFixed(3));
    const paint = () => {
        frame = requestAnimationFrame(paint);
        const g = now.run;
        if (!root || !g) return;
        now.hud = true;
        // a hand controller: the stick, the d-pad or the shoulders for the sides, A for the big button, B out
        const pad = gamepad(), x = pad?.axes[0] ?? 0;
        buttons.left = !!pad && (x < -0.45 || holds(pad, GYM_PAD.left));
        buttons.right = !!pad && (x > 0.45 || holds(pad, GYM_PAD.right));
        buttons.act = !!pad && holds(pad, GYM_PAD.act);
        if (pad && holds(pad, GYM_PAD.away)) return stopGym();
        put('--left', leftOf(g));
        const id = STATIONS[g.station]!.id, go = g.phase === 'go';
        if (id === 'racket') {
            const to = go && BEATS[g.beat] !== undefined ? BEATS[g.beat]! - g.clock : 9;
            put('--ring', 1 + Math.max(0, to) * 1.5);
            put('--seen', to > LEAD ? 0 : to < 0 ? 1 + to / NEAR : Math.min(1, (LEAD - to) * 4));
        } else if (id === 'hang') put('--grip', g.slip ? g.left / g.of : 0);
        else if (id === 'planka') put('--tilt', g.tilt);
        else put('--held', Math.min(1, g.held / MOST));
    };
    frame = requestAnimationFrame(paint);
    ctx.onUnmounted(() => {
        cancelAnimationFrame(frame);
        for (const t of ['keydown', 'keyup'] as const) window.removeEventListener(t, onKey, true);
        window.removeEventListener('blur', lost);
        for (const t of ['pointerup', 'pointercancel'] as const) window.removeEventListener(t, lift, true);
    });

    const side = (k: 'left' | 'right') => {
        const lit = gym.slip === (k === 'left' ? -1 : 1);
        return (
            <div class={`gy-btn gy-side gy-${k}${lit ? ' lit' : ''}`} data-gym={k}>
                <span class="gy-arrow">{k === 'left' ? '◀' : '▶'}</span>
                {hands() !== 'touch' && <kbd>{told({ keys: k === 'left' ? '← A' : 'D →', touch: '', pad: named(GYM_PAD[k]) })}</kbd>}
            </div>
        );
    };
    const result = () => {
        const g = now.run!, best = gymBest(), stars = starsIn(g);
        return (
            <div class="gy-card" data-gym="over" role="dialog" aria-label="Passet är klart">
                <h2>{verdict(stars)}</h2>
                <div class="gy-total"><b>{g.score}</b> poäng</div>
                <ul>{STATIONS.map((s, i) => <li><span>{s.icon} {s.name}</span><Stars n={starsOf(i, g.parts[i]!)} /><b>{g.parts[i]}</b></li>)}</ul>
                <p class="gy-note">
                    {gym.record ? 'Nytt rekord på den här enheten! ' : best ? `Rekord: ${best.score} (${best.name}). ` : ''}
                    {gym.place ? `Plats ${gym.place} på topplistan.` : ''}
                </p>
                <div class="gy-row">
                    <button class="gy-go" data-gym="again" disabled={!gym.again} onClick={startGym}>Kör igen<Key k="Mellanslag" pad="A" /></button>
                    <button class="gy-off" data-gym="leave" onClick={stopGym}>Klar<Key k="Esc" pad="B" /></button>
                </div>
            </div>
        );
    };

    return () => {
        if (!gym.on || !now.run) return null;
        void gym.n;
        const s = STATIONS[gym.station]!, i = gym.station, g = now.run;
        return (
            <div class={`gym gy-${s.id} gy-in-${gym.phase}`} data-game data-gym={s.id} ref={(el: HTMLElement | null) => { root = el; }} onPointerDown={press} onContextMenu={(e: Event) => e.preventDefault()}>
                {gym.phase === 'over' ? result() : <>
                    <div class="gy-top">
                        <div class="gy-pips">{STATIONS.map((q, k) => <i class={k < i ? 'was' : k === i ? 'is' : ''}>{q.icon}</i>)}</div>
                        <div class="gy-name"><b>{s.name}</b><span class="gy-score">{gym.score} p</span></div>
                        <div class="gy-time"><i /></div>
                    </div>
                    {gym.phase === 'ready' && <div class="gy-ready"><b>{s.how}</b>{gym.count > 0 && <span class="gy-count" key={gym.count}>{gym.count}</span>}</div>}
                    {gym.phase === 'done' && <div class="gy-ready gy-done"><Stars n={starsOf(i, g.parts[i]!)} /><b>{g.parts[i]} poäng</b></div>}
                    {gym.phase === 'go' && gym.word && <div class={`gy-word gy-say-${gym.mood}`} key={gym.words}>{gym.word}</div>}
                    <div class="gy-pad">
                        {sides(i) ? <>
                            {side('left')}
                            {s.id === 'hang'
                                ? <div class="gy-grips">{[0, 1, 2].map((k) => <i class={k < gym.grips && !gym.down ? 'on' : ''}>✊</i>)}</div>
                                : <div class="gy-level"><i class="gy-ok" /><i class="gy-dot" /></div>}
                            {side('right')}
                        </> : (
                            <div class="gy-btn gy-big" data-gym="act" style={{ '--g0': GREEN[0] / MOST, '--g1': GREEN[1] / MOST }}>
                                <i class="gy-ring" />
                                <span>{s.id === 'racket' ? 'Tryck!' : 'Håll & släpp'}</span>
                                {hands() !== 'touch' && <kbd>{told({ keys: 'Mellanslag', touch: '', pad: named(GYM_PAD.act) })}</kbd>}
                            </div>
                        )}
                    </div>
                </>}
            </div>
        );
    };
});
