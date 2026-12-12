// Bangolf in the HUD: the bar in zone B (hole, its name, par, strokes, against par, Avsluta),
// zone E's prompt (the stairs, Spela bangolf) or the meter (and Slå on a touch screen), a line
// under the bar ("Birdie!", "Plask!"), the stairs' dark and the score card after the 18th.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { HOLES } from './holes.ts';
import { mini, miniHold, miniPress, overPar, parText, played, totalPar } from './store.ts';
import './minigolf.css';

const TEXT = { down: 'Gå ner till bangolfen', up: 'Gå upp', start: 'Spela bangolf', quit: '' } as const;
const press = () => { miniPress.pressed = true; };
const stop = (e: Event) => e.stopPropagation();
const quit = () => (window as unknown as { __minigolfQuit?: () => void }).__minigolfQuit?.();

function Card() {
    const s = mini.strokes, tot = played(), par = totalPar();
    const row = (from: number) => HOLES.slice(from, from + 9);
    return (
        <div class="mg-card" onPointerDown={stop}>
            <div class="mg-card-head"><b>Protokoll · Bangolfen</b><button class="mg-x" onClick={() => { mini.card = false; }}>✕</button></div>
            {[0, 9].map((from) => (
                <table class="mg-table">
                    <tr><th>Hål</th>{row(from).map((h) => <td>{h.n}</td>)}</tr>
                    <tr><th>Par</th>{row(from).map((h) => <td>{h.par}</td>)}</tr>
                    <tr class="mg-me"><th>Du</th>{row(from).map((h, i) => { const n = s[from + i] ?? 0; return <td class={n === 1 ? 'ace' : n && n < h.par ? 'under' : n > h.par ? 'over' : ''}>{n || '–'}</td>; })}</tr>
                </table>
            ))}
            <div class="mg-sum">Totalt <b>{tot}</b> slag · par {par} · <b>{parText(tot - par)}</b></div>
            <div class="mg-sum small">{s.filter((n) => n === 1).length ? `${s.filter((n) => n === 1).length} hole in one! ` : ''}Tack för spelet! Spela igen vid disken.</div>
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
                        <span>Slag <b>{strokes}</b></span>
                        <span class="mg-tot">{parText(overPar())}</span>
                        <button class="mg-quit" onClick={quit}>Avsluta</button>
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
