// The boards on the HUD: the prompt (zone E: "Välj bräda", "Ta brädan", "Åk", "Ställ tillbaka",
// "Kliv av", with "Ställ den" beside it while carrying one, and on a touch screen "Trick" while
// riding), the picker by the rack (zone D: three cards with what each kind is good at), and the
// trick banner (zone B: the trick, the combo, its worth, the balance on a rail).
import { btn, hands, told, fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { where } from '../hud/Corner.tsx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { myTurn, tapX } from '../hud/xTurn.ts';
import { closePanel, gameKey, isOpen, panels } from '../hud/panels.ts';
import { hud } from '../state.ts';
import { PRINTS } from './finishes.ts';
import { designOf } from './model.ts';
import { boardKindOf } from './parks.ts';
import { BOARDS, BOARD_KINDS, type BoardKind } from './kinds.ts';
import { boardPress, boardUi } from './ui.ts';
import { GRIND, TIERS } from './run.ts';
import './board.css';

const TEXT = { pick: 'Välj bräda', take: 'Ta brädan', ride: 'Åk', back: 'Ställ tillbaka', off: 'Kliv av' } as const;
const KICK_TEXT = { ...TEXT, take: 'Ta sparkcykeln', back: 'Ställ tillbaka' } as const;
const BMX_TEXT = { ...TEXT, pick: 'Välj BMX', take: 'Ta BMX:en', ride: 'Cykla' } as const;
const stop = (e: Event) => e.stopPropagation();
/** The kinds the rack near has (all, before it is known). */
const shownKinds = (): readonly BoardKind[] => (boardUi.kinds.length ? boardUi.kinds : BOARD_KINDS);

export const BoardPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    const hold = (e: PointerEvent) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        boardPress.hold = boardPress.pressedHold = true;
    };
    const release = () => { boardPress.hold = false; };
    addEventListener('blur', release);
    ctx.onUnmounted(() => { removeEventListener('blur', release); release(); });
    return () => {
        // (while the picker is open it is the choice: no prompt under it)
        const p = !(myTurn('board') || myTurn('carried')) || (boardUi.prompt === 'pick' && isOpen('board')) ? '' : boardUi.prompt, words = boardUi.kind === 'kick' ? KICK_TEXT : boardUi.kind === 'bmx' || (p === 'pick' && boardUi.kinds.length === 1 && boardUi.kinds[0] === 'bmx') ? BMX_TEXT : TEXT;
        const trick = fingers() && boardUi.riding && BOARDS[boardUi.kind].flips;
        if (!ui.free || (fingers() && hud.carry && !boardUi.carrying) || (!p && !boardUi.alt && !(fingers() && boardUi.riding))) return null;
        return (
            <div class="board-prompts" onPointerDown={stop}>
                {trick && <button class="chat-prompt board-trick" onPointerDown={() => { boardPress.trick = true; }}>Trick</button>}
                {fingers() && boardUi.riding && <button class="chat-prompt board-hold" onPointerDown={hold} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
                    {boardUi.revert ? 'Revert' : boardUi.airborne ? 'Grepp' : 'Manual'}
                </button>}
                {p && <PromptButton cls="board-btn" icon="board" text={words[p]} k="X" press={tapX('board')} />}
                {boardUi.alt && <PromptButton cls="board-btn board-alt" text="Ställ den" k="R" press={() => { boardPress.alt = true; }} />}
            </div>
        );
    };
});

const available = (kind: BoardKind, design: number) => boardUi.choices.some(id => boardKindOf(id) === kind && designOf(id) === design);

/** The picker chooses an actual available finish, so other players see the same print. */
export const BoardPicker = component((ctx) => {
    const select = (kind: BoardKind) => {
        boardUi.selected = kind;
        if (!available(kind, boardUi.design)) boardUi.design = Math.max(0, PRINTS.findIndex((_, i) => available(kind, i)));
    };
    const key = (e: KeyboardEvent) => {
        if (!isOpen('board')) return;
        if (e.code === 'Digit5' && boardUi.school && available(boardUi.selected, boardUi.design)) {
            boardPress.timed = true;
            boardPress.pick = boardUi.selected;
            e.preventDefault();
            return;
        }
        const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code), shown = shownKinds();
        if (n >= 0 && n < shown.length) {
            select(shown[n]!);
            if (available(boardUi.selected, boardUi.design)) boardPress.pick = boardUi.selected;
            e.preventDefault();
        } else if (e.code === 'Escape') closePanel('board');
        else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
            boardUi.design = (boardUi.design + (e.code === 'ArrowLeft' ? -1 : 1) + PRINTS.length) % PRINTS.length;
            e.preventDefault();
        }
    };
    addEventListener('keydown', key);
    ctx.onUnmounted(() => removeEventListener('keydown', key));
    return () => {
        if (!isOpen('board')) return null;
        const k = boardUi.selected, b = BOARDS[k], chosen = boardUi.design, style = PRINTS[chosen];
        return (
            <section class="hud-menu board-panel" aria-label="Välj din bräda" onPointerDown={stop}>
                <div class="menu-head"><b>SKOG &amp; ASFALT</b><button class="x" aria-label="Stäng" onClick={() => closePanel('board')}>✕</button></div>
                <div class="board-tabs">{shownKinds().map((kind, n) => <button aria-pressed={kind === k} onClick={() => select(kind)}><Key k={String(n + 1)} />{BOARDS[kind].name}</button>)}</div>
                <h2>{style.name}</h2>
                <div class="board-prints">{PRINTS.map((p, i) => <button aria-label={p.name} aria-pressed={chosen === i} onClick={() => { boardUi.design = i; }} style={{ background: `linear-gradient(120deg, ${p.paint} 42%, ${p.light} 42% 55%, ${p.ink} 55%)` }}>{chosen === i && <span aria-hidden="true">✓</span>}</button>)}</div>
                <p>{b.blurb}</p>
                <div class="board-figures">{b.stats.slice(0, 3).map(([label, , note]) => <span>{label}<b>{note}</b></span>)}</div>
                <div class="board-start">
                    <button class={`board-card board-${k}`} disabled={!available(k, chosen)} onClick={() => { boardPress.pick = k; }}>{available(k, chosen) ? 'Åk med ' + b.name.toLowerCase() : 'Utlånad'}</button>
                    {boardUi.school && <button class="board-run" disabled={!available(k, chosen)} onClick={() => { boardPress.timed = true; boardPress.pick = k; }}>{hands() === 'keys' && '5 · '}Åk 2 min</button>}
                </div>
                {boardUi.school && <div class="board-goals">
                    <b>Parkåk · Bästa {boardUi.runBest} p</b>
                    <div>{TIERS.join(' / ')} p · Grind {GRIND} m</div>
                    Hoppa över hela boxen. Ta tre kottar vid räcket, trappan och norra rampen.
                </div>}
                <div class="board-keys">{hands() === 'pad' ? `Vänster spak skjut på · ${btn('A')} hoppa · ${b.flips ? `${btn('X')} flip · ` : ''}Håll ${btn('Y')} för grepp eller manual` : fingers() ? 'Håll Hoppa och släpp för högre hopp' : (k === 'bmx' ? 'W trampa' : 'W skjut på') + ' · Mellanslag hoppa · ' + (b.flips ? 'F flip · ' : '') + 'Håll G för grepp eller manual · Styr för att variera'}</div>
            </section>
        );
    };
});

function goal(label: string, done: boolean) {
    return <span class={done ? 'met' : ''}>{done && '✓ '}{label}</span>;
}

function goals() {
    const n = [1, 2, 4].filter(bit => bit & boardUi.marks).length;
    return <div class="board-checks">
        {goal(`Kottar ${n}/3`, n === 3)}
        {goal('Över boxen', boardUi.gap)}
        {goal(`Grind ${GRIND} m`, boardUi.long)}
    </div>;
}

const replay = () => { boardPress.replay = true; };
const dismiss = () => { boardUi.resultUntil = 0; };
const resultVisible = (now: number) => now < boardUi.resultUntil && !panels.open && (boardUi.riding || boardUi.carrying);

/** The trick banner: the latest trick for a moment, the combo while it lasts, its worth after. */
export const TrickBanner = component((ctx) => {
    const ui = ctx.signal({ now: performance.now() });
    const timer = window.setInterval(() => { if (boardUi.riding || ui.now < boardUi.resultUntil || ui.now - boardUi.totalAt < 4000) ui.now = performance.now(); }, 120);
    const key = (e: KeyboardEvent) => {
        if (!resultVisible(performance.now()) || !gameKey(e)) return;
        if (e.code === 'Digit5') replay();
        else if (e.code === 'Escape') dismiss();
        else return;
        e.preventDefault();
        e.stopPropagation();
    };
    addEventListener('keydown', key, true);
    ctx.onUnmounted(() => { clearInterval(timer); removeEventListener('keydown', key, true); });
    return () => {
        const move = boardUi.riding ? boardUi.move : '';
        const active = boardUi.riding && boardUi.mult > 0;
        const bail = !move && boardUi.riding && boardUi.trick === 'Aj!' && ui.now - boardUi.bailAt < 950;
        const ended = !move && !active && !bail && ui.now - boardUi.totalAt < 2200 && boardUi.totalAt >= boardUi.trickAt ? boardUi.total : 0;
        if (resultVisible(ui.now)) return (
            <section class="board-banner board-result" aria-label="Parkåkets resultat" onPointerDown={stop}>
                <div class="board-summary">
                    <b>{boardUi.runPoints} p</b>
                    <strong>{boardUi.newBest ? 'Nytt rekord!' : 'Rekord ' + boardUi.runBest}</strong>
                    <button aria-label="Stäng" onClick={dismiss}>✕</button>
                </div>
                <div>Bästa kombo {boardUi.runCombo} p</div>
                <div class="board-checks">{TIERS.map(t => goal(t + ' p', boardUi.runPoints >= t))}</div>
                {goals()}
                <button class="board-replay" onClick={replay}>{hands() === 'keys' && '5 · '}Åk igen</button>
            </section>
        );
        const timed = boardUi.timed;
        const spot = boardUi.riding && ui.now < boardUi.spotUntil && !timed && !bail ? boardUi.spot : '';
        if (!spot && !timed && !active && !move && !ended && !boardUi.grinding && !bail) return null;
        const full = boardUi.special >= 1;
        return (
            <div class={`board-banner${bail ? ' bail' : ''}${full ? ' charged' : ''}`}>
                {timed && <div class="board-time">
                    <div><strong>{boardUi.seconds ? boardUi.seconds + ' s' : 'Landa!'}</strong>
                    {boardUi.runPoints} p
                    <strong>{'Mål ' + (TIERS.find(v => v > boardUi.runPoints) ?? '✓')}</strong></div>
                    {goals()}
                </div>}
                {spot && <span class="board-spot">{spot}{where.text && ' · ' + where.text}</span>}
                {bail && <b>Aj!</b>}
                {ended > 0 && <b>Kombo {ended}{boardUi.record && <small>Nytt rekord!</small>}</b>}
                {move && !active && <b>{move}</b>}
                {active && <b>{boardUi.points} <strong>× {boardUi.mult}</strong>{boardUi.stance && <small>{boardUi.stance}</small>}</b>}
                {active && <span dir="rtl"><bdi>{boardUi.combo}{move && <em> + {move}</em>}</bdi></span>}
                {(active || !!move) && !BOARDS[boardUi.kind].bars && <div class="board-special">
                    {full ? 'Special · ↓ ' + (BOARDS[boardUi.kind].flips ? told({ touch: 'Trick / Grepp', keys: 'F / G', pad: `${btn('X')} / ${btn('Y')}` }) : told({ touch: 'Grepp', keys: 'G', pad: btn('Y') })) : 'Special'}
                    <i><em style={{ transform: `scaleX(${boardUi.special})` }} /></i>
                </div>}
                {boardUi.grinding && <div class="board-balance" role="meter" aria-label="Balans" aria-valuemin="-100" aria-valuemax="100" aria-valuenow={Math.round(boardUi.balance * 100)}>
                    <i style={{ transform: `rotate(${boardUi.balance * 35}deg)` }} />
                </div>}
            </div>
        );
    };
});
