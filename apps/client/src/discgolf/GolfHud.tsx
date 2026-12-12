// Disc golf in the HUD (docs/design/games.md, "The HUD"): the game's bar in zone B (the hole, par,
// length, whose turn, and each player with their colour and strokes on the hole), the bag
// and the throw meter in zone E (on a touch screen the throw pad: drag back from it like a
// slingshot), and the score card ("Protokoll") that the Lekar panel shows. Swedish labels.
import { component } from 'sigx';
import { DISC_KINDS } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { openPanel, isOpen } from '../hud/panels.ts';
import { play } from '../games/state.ts';
import { colourOf, golf, holeOf, holesOf, myCard, myTurn, numbersOf, parText, specOf, styleName, totals } from './store.ts';
import { throwNow } from './throw.ts';
import './discgolf.css';

/** Most tilt a drag gives (radians), and how far (px) a drag goes for full power or full tilt. */
const TILT = 0.45, PULL = 150;

/** "Annas tur", "Din tur". */
function turnText(): string {
    const c = myCard();
    if (!c) return '';
    if (c.turn === play.myId) return 'Din tur';
    const p = c.players.find((q) => q.id === c.turn);
    return p ? `${p.name}s tur` : '';
}

/** Zone B: the game's bar, or the winners. */
export function GolfBanner() {
    const c = myCard();
    if (!c) return null;
    if (c.over) {
        const t = totals(c), win = t.filter((p) => c.winners.includes(p.id));
        const best = win[0];
        return (
            <div class="lk-pill dg-win" onClick={() => openPanel('lekar')}>
                🏆 {win.map((p) => (p.id === play.myId ? 'Du' : p.name)).join(' och ')} vann{best ? ` · ${best.strokes} slag (${parText(best.par)})` : ''}
            </div>
        );
    }
    const h = holeOf(c);
    if (!h) return null;
    const mine = c.turn === play.myId, turnAt = c.players.findIndex((p) => p.id === c.turn);
    return (
        <div class={`dg-bar${mine ? ' dg-mine' : ''}`}>
            <div class="dg-bar-top">
                <span class="dg-hole"><b>HÅL {h.n}</b>/{holesOf(c).length}</span>
                <span class="dg-seg">PAR <b>{h.par}</b></span>
                <span class="dg-seg"><b>{h.length}</b> m</span>
                {c.wind && (
                    <span class="dg-wind" title={`Vind ${c.wind.v.toFixed(1).replace('.', ',')} m/s`}>
                        <i class="dg-arrow">{c.wind.v >= 0.3 ? '↑' : '·'}</i><b>{c.wind.v.toFixed(1).replace('.', ',')}</b> m/s
                    </span>
                )}
                <span class="dg-turn" style={{ '--dg-c': colourOf(turnAt) }}><i />{turnText()}</span>
                {!isOpen('lekar') && <button class="dg-cardbtn" title="Protokoll" onClick={() => openPanel('lekar')}>📋</button>}
            </div>
            {c.players.length > 1 && (
                <div class="dg-bar-players">
                    {c.players.map((p, i) => (
                        <span class={`dg-who${p.id === c.turn ? ' now' : ''}${p.done ? ' done' : ''}`} style={{ '--dg-c': colourOf(i) }}>
                            <i />{p.id === play.myId ? 'Du' : p.name} <b>{p.strokes[c.hole] ?? 0}</b>{p.done ? ' ✓' : ''}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

/** Zone E: walk to your disc, or the bag and the meter. Null when there is nothing to show. */
export function golfPromptShown(): boolean {
    const c = myCard();
    return !!c && myTurn(c) && !golf.flying && (golf.ready || golf.toLie > 0 || !c.wind);
}

export const GolfPrompt = component(() => {
    let x0 = 0, y0 = 0, drag = false;
    const down = (e: PointerEvent) => {
        if (!golf.ready) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        x0 = e.clientX; y0 = e.clientY; drag = true;
        golf.dragging = true; golf.charging = true; golf.power = 0; golf.tilt = 0;
    };
    const move = (e: PointerEvent) => {
        if (!drag) return;
        golf.power = Math.max(0, Math.min(1, (e.clientY - y0) / PULL));
        golf.tilt = Math.max(-1, Math.min(1, -(e.clientX - x0) / PULL)) * TILT;
    };
    const up = () => {
        if (!drag) return;
        drag = false; golf.dragging = false;
        if (golf.power > 0.04) throwNow();
        else { golf.charging = false; golf.power = 0; }
    };
    return () => {
        if (!golfPromptShown()) return null;
        if (!golf.ready) {
            const c = myCard()!, tee = (c.players.find((p) => p.id === play.myId)?.strokes[c.hole] ?? 0) === 0;
            if (!golf.toLie) return <div class="lk-join dg-walk"><span>Känner efter vinden…</span></div>;
            return <div class="lk-join dg-walk"><span>{tee ? 'Gå till utkastet' : 'Gå till din disc'} · {golf.toLie} m</span></div>;
        }
        const tiltLabel = golf.tilt > 0.05 ? 'hyzer ↶' : golf.tilt < -0.05 ? 'anhyzer ↷' : 'plant';
        return (
            <div class="dg-throw">
                <div class="dg-bag">
                    {DISC_KINDS.map((k, i) => (
                        <button class={`dg-disc${golf.disc === k ? ' on' : ''}`} style={{ '--dg-c': specOf(k).colour }} title={specOf(k).type} onClick={() => { if (!golf.charging) golf.disc = k; }}>
                            <i /><span class="dg-dname">{specOf(k).name}<small>{numbersOf(specOf(k))}</small></span>{!TOUCH && <kbd>{i + 1}</kbd>}
                        </button>
                    ))}
                </div>
                <div class="dg-what">
                    <b>{specOf(golf.disc).name}</b> · {specOf(golf.disc).type} · <span class={`dg-style${golf.style === 'putt' ? ' putt' : ''}`}>{styleName(golf.style)}</span>{golf.style !== 'putt' && !TOUCH && <kbd>F</kbd>}
                    {golf.style !== 'putt' && TOUCH && <button class="dg-hand" onClick={() => { if (!golf.charging) golf.hand = golf.hand === 'bh' ? 'fh' : 'bh'; }}>{golf.hand === 'bh' ? 'Byt till forehand' : 'Byt till bakhand'}</button>}
                </div>
                <div class="dg-meter"><div class="dg-fill" style={{ width: `${Math.round(golf.power * 100)}%` }} /></div>
                <div class="dg-row">
                    <span class="dg-tilt" style={{ transform: `rotate(${(-golf.tilt * 57).toFixed(0)}deg)` }}>▬</span>
                    <span class="dg-hint">{golf.charging ? tiltLabel : TOUCH ? 'Dra bakåt från knappen: längre är hårdare, åt sidan lutar' : 'Håll mellanslag eller musknappen · A/D lutar · 1–6 disc · släpp för att kasta'}</span>
                    {TOUCH && <button class="dg-pad" onPointerdown={down} onPointermove={move} onPointerup={up} onPointercancel={up}>Kasta</button>}
                </div>
                {golf.note && <div class="lk-note">{golf.note}</div>}
            </div>
        );
    };
});

/** The score card: holes, par, each player's strokes, totals and over/under par. */
export function GolfCardTable() {
    const c = myCard();
    if (!c) return null;
    const holes = holesOf(c), t = totals(c);
    return (
        <div class="dg-card">
            <div class="lk-title">Protokoll</div>
            <table>
                <thead>
                    <tr><th>Hål</th>{holes.map((h) => <th class={h.n - 1 === c.hole && !c.over ? 'now' : ''}>{h.n}</th>)}<th>Tot</th><th>±</th></tr>
                    <tr class="dg-par"><td>Par</td>{holes.map((h) => <td>{h.par}</td>)}<td>{holes.reduce((s, h) => s + h.par, 0)}</td><td /></tr>
                </thead>
                <tbody>
                    {c.players.map((p, i) => (
                        <tr class={`${p.id === play.myId ? 'me' : ''}${c.winners.includes(p.id) ? ' win' : ''}`}>
                            <td>{c.winners.includes(p.id) ? '🏆 ' : ''}{p.name}</td>
                            {holes.map((_, k) => <td class={k === c.hole && !c.over && c.turn === p.id ? 'now' : ''}>{k < p.strokes.length && (k < c.hole || p.done || c.over || p.strokes[k] > 0) ? p.strokes[k] : ''}</td>)}
                            <td>{t[i].strokes}</td><td>{parText(t[i].par)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
