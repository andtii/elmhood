// "Next trains from Älmhult": a compact departure board (key T), labelled live or sample. In a town
// of the line with its own station (Diö) it is that station's board; in a town without one
// (Liatorp, Lönsboda) the nearest station's, which it says on top (boardAt).
import { component } from 'sigx';
import type { TrainCall } from '@elmhood/protocol';
import { timetable, serverNow } from './timetable.ts';
import { boardAt } from './lineGraph.ts';
import { me } from '../state.ts';
import { TOUCH } from '../device.ts';
import { isOpen, togglePanel, closePanel, gameKey } from '../hud/panels.ts';
import './trains.css';

const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
const hm = (t?: number) => (t ? fmt.format(new Date(t)) : '');
const km = (m: number) => (m < 950 ? `${Math.max(100, Math.round(m / 100) * 100)} m` : `${Math.round(m / 1000)} km`);

function row(c: TrainCall) {
    const t = c.dep ?? c.arr ?? 0;
    const est = c.depEst ?? c.arrEst;
    const late = est && t ? Math.round((est - t) / 60000) : 0;
    const where = c.pass ? `passerar → ${c.to || (c.dir === 'N' ? 'norr' : 'söder')}` : c.dep ? c.to : `från ${c.from}`;
    return { t, est, late, where };
}

export const TrainBoard = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const onKey = (e: KeyboardEvent) => { if (e.code === 'KeyT' && gameKey(e)) togglePanel('trains'); };
    window.addEventListener('keydown', onKey);
    const timer = window.setInterval(() => { ui.tick++; }, 15000);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); });

    return () => {
        void ui.tick; void timetable.version;
        if (!isOpen('trains')) return null;
        const now = serverNow();
        const board = boardAt(timetable.others, me.position.x, me.position.z), here = board.station;
        const list = (here ? timetable.others.find((b) => b.station === here)?.trains ?? [] : timetable.trains)
            .filter((c) => !c.id.startsWith('dev'))
            .map((c) => ({ c, ...row(c) }))
            .filter((r) => (r.est ?? r.t) > now - 2 * 60000)
            .sort((a, b) => (a.est ?? a.t) - (b.est ?? b.t))
            .slice(0, 9);
        const live = timetable.source === 'live';
        return (
            <div class="trains panel" onClick={() => { if (TOUCH) closePanel('trains'); }}>
                <div class="trains-head">
                    <b>Tåg från {here || 'Älmhult'}</b>
                    <span class={live ? 'tag live' : 'tag sample'} title={timetable.note}>{live ? 'LIVE · Trafikverket' : 'SAMPLE · ej verklig'}</span>
                </div>
                {!board.here && <div class="trains-far">Ingen station här · närmaste är {here || 'Älmhult'}, {km(board.m)} bort</div>}
                <table>
                    <thead><tr><th>Tid</th><th>Till / från</th><th>Spår</th><th>Tåg</th><th /></tr></thead>
                    <tbody>
                        {list.map((r) => (
                            <tr class={r.c.canceled ? 'cancel' : ''}>
                                <td>{hm(r.t)}</td>
                                <td>{r.where}</td>
                                <td>{r.c.pass ? '' : r.c.track}</td>
                                <td class="muted">{r.c.product} {r.c.ident}</td>
                                <td class="late">{r.c.canceled ? 'Inställt' : r.late > 0 ? `Ny tid ${hm(r.est)}` : r.c.info ?? ''}</td>
                            </tr>
                        ))}
                        {!list.length && <tr><td colSpan={5} class="muted">Inga tåg de närmaste timmarna</td></tr>}
                    </tbody>
                </table>
                <div class="trains-foot muted">{timetable.note} · {TOUCH ? 'tryck för att stänga' : 'T stänger'}</div>
            </div>
        );
    };
});
