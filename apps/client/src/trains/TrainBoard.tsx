// "Next trains from Älmhult": a compact departure board (key T), labelled live or sample. In a town
// of the line with its own station (Diö) it is that station's board; in a town without one
// (Liatorp) the nearest station's, which it says on top (boardAt).
import { told } from '../input/playing.ts';
import { keyName } from '../hud/Key.tsx';
import { component } from 'sigx';
import type { TrainCall } from '@elmhood/protocol';
import { timetable, serverNow, reported } from './timetable.ts';
import { due, newTime, type Due } from './due.ts';
import { boardAt } from './lineGraph.ts';
import { me } from '../state.ts';
import { TOUCH } from '../device.ts';
import { isOpen, togglePanel, closePanel, gameKey } from '../hud/panels.ts';
import { BoardHead } from './BoardHead.tsx';
import './trains.css';

const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
const hm = (t?: number) => (t ? fmt.format(new Date(t)) : '');
const km = (m: number) => (m < 950 ? `${Math.max(100, Math.round(m / 100) * 100)} m` : `${Math.round(m / 1000)} km`);

const whereTo = (c: TrainCall) => (c.pass ? `passerar → ${c.to || (c.dir === 'N' ? 'norr' : 'söder')}` : c.dep ? c.to : `från ${c.from}`);
const news = (c: TrainCall, d: Due) => (c.canceled ? 'Inställt' : d.late ? 'Försenat' : newTime(d) ? `Ny tid ${hm(d.est)}` : c.info ?? '');
const TAGS: Record<string, string> = { live: 'LIVE · Trafikverket', loading: 'HÄMTAR' };

/** The board's rows: the trains from now on, the one that leaves first on top. */
export function boardRows(calls: TrainCall[], now: number, told: boolean) {
    return calls
        .filter((c) => !c.id.startsWith('dev'))
        .flatMap((c) => { const d = due(c, c.dep ? 'dep' : 'arr', now, told); return d ? [{ c, d }] : []; })
        .sort((a, b) => a.d.est - b.d.est)
        .slice(0, 9)
        .map(({ c, d }) => ({ c, time: hm(d.t), where: whereTo(c), news: news(c, d) }));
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
        const board = boardAt(timetable.others, me.position.x, me.position.z), here = board.station;
        const list = boardRows(here ? timetable.others.find((b) => b.station === here)?.trains ?? [] : timetable.trains, serverNow(), reported());
        const source = timetable.source;
        return (
            <div class="trains panel" onClick={() => { if (TOUCH) closePanel('trains'); }}>
                <BoardHead panel="trains" title={`Tåg från ${here || 'Älmhult'}`} live={source === 'live'} tag={TAGS[source] ?? 'EXEMPEL · ej verklig'} note={timetable.note} />
                {!board.here && <div class="trains-far">Ingen station här · närmaste är {here || 'Älmhult'}, {km(board.m)} bort</div>}
                <table>
                    <thead><tr><th>Tid</th><th>Till / från</th><th>Spår</th><th>Tåg</th><th /></tr></thead>
                    <tbody>
                        {list.map((r) => (
                            <tr class={r.c.canceled ? 'cancel' : ''}>
                                <td>{r.time}</td>
                                <td>{r.where}</td>
                                <td>{r.c.pass ? '' : r.c.track}</td>
                                <td class="muted">{r.c.product} {r.c.ident}</td>
                                <td class="late">{r.news}</td>
                            </tr>
                        ))}
                        {!list.length && <tr><td colSpan={5} class="muted">{source === 'loading' ? 'Hämtar tågen…' : 'Inga tåg de närmaste timmarna'}</td></tr>}
                    </tbody>
                </table>
                <div class="trains-foot muted">{timetable.note}{told({ keys: ' · T stänger', touch: '', pad: ` · ${keyName('Esc')} stänger` })}</div>
            </div>
        );
    };
});
