// Disc golf in the HUD (docs/design/games.md, "The HUD"): the hole and whose turn in zone B, the bag
// and the throw meter in zone E (on a touch screen the throw pad: drag back from it like a
// slingshot), and the score card ("Protokoll") that the Lekar panel shows. Swedish labels.
import { component } from 'sigx';
import { DISC_KINDS } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { openPanel, isOpen } from '../hud/panels.ts';
import { play } from '../games/state.ts';
import { golf, holeOf, holesOf, myCard, myTurn, parText, specOf, totals } from './store.ts';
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

/** Zone B: the hole, or the winners. */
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
    const mine = c.turn === play.myId;
    return (
        <div class={`lk-pill${mine ? ' dg-mine' : ''}`}>
            🥏 Hål {h.n} · par {h.par} · {h.length} m · {turnText()}
            {!isOpen('lekar') && <> · <button class="lk-link" onClick={() => openPanel('lekar')}>protokoll</button></>}
        </div>
    );
}

/** Zone E: walk to your disc, or the bag and the meter. Null when there is nothing to show. */
export function golfPromptShown(): boolean {
    const c = myCard();
    return !!c && myTurn(c) && !golf.flying && (golf.ready || golf.toLie > 0);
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
            return <div class="lk-join dg-walk"><span>{tee ? 'Gå till utkastet' : 'Gå till din disc'} · {golf.toLie} m</span></div>;
        }
        const tiltLabel = golf.tilt > 0.05 ? 'hyzer ↶' : golf.tilt < -0.05 ? 'anhyzer ↷' : 'plant';
        return (
            <div class="dg-throw">
                <div class="dg-bag">
                    {DISC_KINDS.map((k, i) => (
                        <button class={`dg-disc${golf.disc === k ? ' on' : ''}`} style={{ '--dg-c': specOf(k).colour }} onClick={() => { if (!golf.charging) golf.disc = k; }}>
                            <i />{specOf(k).name}{!TOUCH && <kbd>{i + 1}</kbd>}
                        </button>
                    ))}
                </div>
                <div class="dg-meter"><div class="dg-fill" style={{ width: `${Math.round(golf.power * 100)}%` }} /></div>
                <div class="dg-row">
                    <span class="dg-tilt" style={{ transform: `rotate(${(-golf.tilt * 57).toFixed(0)}deg)` }}>▬</span>
                    <span class="dg-hint">{golf.charging ? tiltLabel : TOUCH ? 'Dra bakåt från knappen: längre är hårdare, åt sidan lutar' : 'Håll mellanslag eller musknappen · A/D lutar · släpp för att kasta'}</span>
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
