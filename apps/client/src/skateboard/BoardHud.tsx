// The boards on the HUD: the prompt (zone E: "Välj bräda", "Ta brädan", "Åk", "Ställ tillbaka",
// "Kliv av", with "Ställ den" beside it while carrying one, and on a touch screen "Trick" while
// riding), the picker by the rack (zone D: three cards with what each kind is good at), and the
// trick banner (zone B: the trick, the combo, its worth, the balance on a rail).
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptFree } from '../hud/promptFree.ts';
import { closePanel, isOpen } from '../hud/panels.ts';
import { hud } from '../state.ts';
import { PRINTS } from './finishes.ts';
import { designOf } from './model.ts';
import { boardKindOf } from './parks.ts';
import { BOARDS, BOARD_KINDS, type BoardKind } from './kinds.ts';
import { boardPress, boardUi } from './ui.ts';
import './board.css';

const TEXT = { pick: 'Välj bräda', take: 'Ta brädan', ride: 'Åk', back: 'Ställ tillbaka', off: 'Kliv av' } as const;
const KICK_TEXT = { ...TEXT, take: 'Ta sparkcykeln', back: 'Ställ tillbaka' } as const;
const BMX_TEXT = { ...TEXT, pick: 'Välj BMX', take: 'Ta BMX:en', ride: 'Cykla' } as const;
const stop = (e: Event) => e.stopPropagation();
/** The kinds the rack near has (all, before it is known). */
const shownKinds = (): readonly BoardKind[] => (boardUi.kinds.length ? boardUi.kinds : BOARD_KINDS);

export const BoardPrompt = component((ctx) => {
    const ui = promptFree(ctx);
    return () => {
        // (while the picker is open it is the choice: no prompt under it)
        const p = boardUi.prompt === 'pick' && isOpen('board') ? '' : boardUi.prompt, words = boardUi.kind === 'kick' ? KICK_TEXT : boardUi.kind === 'bmx' || (p === 'pick' && boardUi.kinds.length === 1 && boardUi.kinds[0] === 'bmx') ? BMX_TEXT : TEXT;
        const trick = TOUCH && boardUi.riding && BOARDS[boardUi.kind].flips;
        if (!ui.free || (TOUCH && hud.carry && !boardUi.carrying) || (!p && !trick)) return null;
        return (
            <div class="board-prompts" onPointerDown={stop}>
                {trick && <PromptButton cls="board-btn board-trick" text="Trick" press={() => { boardPress.trick = true; }} />}
                {p && <PromptButton cls="board-btn" icon="board" text={words[p]} k="X" press={() => { boardPress.pressed = true; }} />}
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
                <div class="board-tabs">{shownKinds().map((kind, n) => <button aria-pressed={kind === k} onClick={() => select(kind)}>{!TOUCH && <kbd>{n + 1}</kbd>}{BOARDS[kind].name}</button>)}</div>
                <h2>{style.name}</h2>
                <div class="board-prints">{PRINTS.map((p, i) => <button aria-label={p.name} aria-pressed={chosen === i} onClick={() => { boardUi.design = i; }} style={{ background: `linear-gradient(120deg, ${p.paint} 42%, ${p.light} 42% 55%, ${p.ink} 55%)` }}>{chosen === i && <span aria-hidden="true">✓</span>}</button>)}</div>
                <p>{b.blurb}</p>
                <div class="board-figures">{b.stats.slice(0, 3).map(([label, , note]) => <span>{label}<b>{note}</b></span>)}</div>
                <button class={`board-card board-${k}`} disabled={!available(k, chosen)} onClick={() => { boardPress.pick = k; }}>{available(k, chosen) ? 'Åk med ' + b.name.toLowerCase() : 'Utlånad'}</button>
                <div class="board-keys">{TOUCH ? 'Håll Hoppa och släpp för högre hopp' : (k === 'bmx' ? 'W trampa' : 'W skjut på') + ' · Mellanslag hoppa · F flip · G grab'}</div>
            </section>
        );
    };
});

/** The trick banner: the latest trick for a moment, the combo while it lasts, its worth after. */
export const TrickBanner = component((ctx) => {
    const ui = ctx.signal({ now: performance.now() });
    const timer = window.setInterval(() => { if (boardUi.riding || ui.now - boardUi.totalAt < 4000) ui.now = performance.now(); }, 120);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        const now = ui.now, t = now - boardUi.trickAt, total = now - boardUi.totalAt;
        const trick = boardUi.riding && t < 1600 ? boardUi.trick : '';
        const ended = total < 2600 ? boardUi.total : 0;
        if (!trick && !ended && !boardUi.grinding) return null;
        const bail = trick === 'Aj!';
        return (
            <div class={`board-banner${bail ? ' bail' : ''}`} data-hud-free>
                {trick && <b>{trick}</b>}
                {trick && !bail && boardUi.combo && <span>{boardUi.combo}</span>}
                {!trick && ended > 0 && <b>Kombo {ended}{boardUi.record ? ' · nytt rekord!' : ''}</b>}
                {boardUi.grinding && <div class="board-balance"><i style={{ left: `${50 + boardUi.balance * 46}%` }} /></div>}
            </div>
        );
    };
});
