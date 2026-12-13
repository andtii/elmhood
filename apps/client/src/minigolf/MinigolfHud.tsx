// Bangolf in the HUD: the bar in zone B (hole, its name, par, whose turn, strokes, against par,
// Lämna), zone E's prompt (the stairs, Spela bangolf) or the meter (and Slå on a touch screen), a
// line under the bar ("Birdie!", "Plask!"), the stairs' dark and the round's card after the 18th
// (every player's strokes; also in the Lekar panel while a round is played).
import { component } from 'sigx';
import type { MiniCard } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { play } from '../games/state.ts';
import { HOLES } from './holes.ts';
import { ballColour, mini, miniCard, miniHold, miniPress, overPar, parText, played, totalPar } from './store.ts';
import { pressLeave } from '../games/Leave.tsx';
import './minigolf.css';

const TEXT = { down: 'Gå ner till bangolfen', up: 'Gå upp', start: 'Spela bangolf', quit: '' } as const;
const press = () => { miniPress.pressed = true; };
const stop = (e: Event) => e.stopPropagation();
const quit = () => (window as unknown as { __minigolfQuit?: () => void }).__minigolfQuit?.();

/** The round's card: a row per player, the hole being played marked; the totals against par. */
export function MiniTable(props: { card: MiniCard }) {
    const c = props.card;
    const row = (from: number) => HOLES.slice(from, from + 9);
    const cell = (n: number | undefined, par: number, k: number) => {
        const v = n ?? 0, now = !c.over && k === c.hole;
        return <td class={`${v === 1 ? 'ace' : v > 0 && v < par ? 'under' : v > par ? 'over' : ''}${now ? ' now' : ''}`}>{v > 0 ? v : v < 0 ? '·' : '–'}</td>;
    };
    return (
        <>
            {[0, 9].map((from) => (
                <table class="mg-table">
                    <tr><th>Hål</th>{row(from).map((h) => <td>{h.n}</td>)}</tr>
                    <tr><th>Par</th>{row(from).map((h) => <td>{h.par}</td>)}</tr>
                    {c.players.map((p) => (
                        <tr class={p.id === play.myId ? 'mg-me' : ''}>
                            <th><i class="mg-dot" style={{ background: ballColour(c, p.id) }} />{p.id === play.myId ? 'Du' : p.name}{p.away ? ' (borta)' : ''}</th>
                            {row(from).map((h, i) => cell(p.strokes[from + i], h.par, from + i))}
                        </tr>
                    ))}
                </table>
            ))}
            {c.players.map((p) => {
                const tot = played(p.strokes), o = overPar(p.strokes, c.hole, c.over);
                return <div class="mg-sum">{c.winners.includes(p.id) ? '🏆 ' : ''}<i class="mg-dot" style={{ background: ballColour(c, p.id) }} />{p.id === play.myId ? 'Du' : p.name}: <b>{tot}</b> slag · <b>{parText(o)}</b></div>;
            })}
        </>
    );
}

function Card() {
    const c = miniCard.card, won = !!c && c.winners.includes(play.myId);
    if (!c) return null;
    const alone = c.players.length < 2, aces = mini.strokes.filter((n) => n === 1).length;
    return (
        <div class="mg-card" onPointerDown={stop}>
            <div class="mg-card-head"><b>{alone ? 'Protokoll · Bangolfen' : won ? '🏆 Du vann!' : 'Protokoll · Bangolfen'}</b><button class="mg-x" onClick={() => { mini.card = false; }}>✕</button></div>
            <MiniTable card={c} />
            <div class="mg-sum small">{aces ? `${aces} hole in one! ` : ''}Par {totalPar()}. Tack för spelet! Spela igen vid disken.</div>
        </div>
    );
}

// (the chat's prompt gives way to this one: promptTaken counts it)
export const MinigolfHud = component(() => {
    return () => {
        const m = mini, p = m.prompt, h = HOLES[m.hole];
        const strokes = m.strokes[m.hole] ?? 0;
        return (
            <>
                {m.black > 0.001 && <div class="glide-dark" data-hud-free style={{ opacity: String(m.black) }} />}
                {m.playing && h && (
                    <div class="mg-bar" onPointerDown={stop}>
                        <span class="mg-hole">Hål <b>{h.n}</b>/18</span>
                        <span class="mg-name">{h.name}</span>
                        <span>Par <b>{h.par}</b></span>
                        <span class={m.turnName ? 'mg-turn' : 'mg-turn mine'}>{m.turnName ? `${m.turnName}s tur` : 'Din tur'}</span>
                        <span>Slag <b>{Math.max(0, strokes)}</b></span>
                        <span class="mg-tot">{parText(overPar())}</span>
                        <button class="mg-quit" onClick={() => pressLeave(quit)}>Lämna</button>
                    </div>
                )}
                {m.note && <div class="mg-note"><b>{m.note}</b></div>}
                {p && !m.ready && (
                    <button class="chat-prompt mg-prompt" onClick={press} onPointerDown={stop}>
                        <span>⛳ {TEXT[p]}</span>{!TOUCH && <kbd>X</kbd>}
                    </button>
                )}
                {m.playing && (m.ready || m.charging) && (
                    <div class="mg-meter" onPointerDown={stop}>
                        <div class="mg-how">{m.charging ? 'Släpp för att slå' : TOUCH ? 'Vänd dig dit du siktar · håll Slå' : 'Vänd dig dit du siktar · håll mellanslag'}</div>
                        <div class="mg-track"><i style={{ width: `${Math.round(m.power * 100)}%` }} /></div>
                        {TOUCH && (
                            <button class="mg-hit" onPointerDown={(e: Event) => { e.stopPropagation(); miniHold.down = true; }} onPointerUp={() => { miniHold.down = false; }} onPointerCancel={() => { miniHold.down = false; }} onPointerLeave={() => { miniHold.down = false; }}>Slå</button>
                        )}
                    </div>
                )}
                {m.card && <Card />}
            </>
        );
    };
});
