// "Bussar från …": the next departures (key B) from the bus stop nearest the player (within
// NEAR m, all its platforms), else from Älmhult station (in a town of the region: its busiest stop). Labelled live (Trafiklab) or timetable.
import { told } from '../input/playing.ts';
import { keyName } from '../hud/Key.tsx';
import { creditOf } from './credit.ts';
import { component } from 'sigx';
import { me } from '../state.ts';
import { TOUCH } from '../device.ts';
import { buses, busNow, busPlan, busDelays, homePlan, startBuses, BUSES_OFF } from './store.ts';
import { departures } from '@elmhood/buses';
import { isOpen, togglePanel, closePanel, gameKey } from '../hud/panels.ts';
import { BoardHead } from '../trains/BoardHead.tsx';
import '../trains/trains.css';
import './buses.css';

const NEAR = 150;
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
const hm = (t: number) => fmt.format(new Date(t));

export const BusBoard = component((ctx) => {
    startBuses();
    const ui = ctx.signal({ tick: 0 });
    const onKey = (e: KeyboardEvent) => { if (e.code === 'KeyB' && gameKey(e)) togglePanel('buses'); };
    window.addEventListener('keydown', onKey);
    const timer = window.setInterval(() => { ui.tick++; }, 10000);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); });

    return () => {
        void ui.tick; void buses.version;
        const p = busPlan();
        if (BUSES_OFF || !p) return null;
        if (!isOpen('buses')) return null;
        // the nearest stop by name, else the station (in a town of the region, its busiest stop)
        let name = homePlan() === p ? 'Älmhult station' : p.tt.stops.reduce((a, b) => (b.deps > a.deps ? b : a), p.tt.stops[0])?.name ?? '', best = NEAR;
        for (const s of p.tt.stops) {
            const d = Math.hypot(s.x - me.position.x, s.z - me.position.z);
            if (d < best) { best = d; name = s.name; }
        }
        const stops = new Set(p.tt.stops.map((s, i) => (s.name === name ? i : -1)).filter((i) => i >= 0));
        const now = busNow();
        const list = departures(p, stops, now, busDelays(), 9);
        const live = buses.source === 'live';
        return (
            <div class="trains buses panel" onClick={() => { if (TOUCH) closePanel('buses'); }}>
                <BoardHead panel="buses" title={`Bussar från ${name}`} live={live} tag={live ? 'LIVE · Trafiklab' : 'TIDTABELL'} note={buses.note} />
                <table>
                    <thead><tr><th>Tid</th><th>Linje</th><th>Mot</th><th>Läge</th><th /></tr></thead>
                    <tbody>
                        {list.map((d) => {
                            const canceled = Number.isNaN(d.delay);
                            const late = !canceled && Math.abs(d.delay) >= 60;
                            return (
                                <tr class={canceled ? 'cancel' : ''}>
                                    <td>{hm(d.time)}</td>
                                    <td><b>{d.line}</b></td>
                                    <td>{d.head}</td>
                                    <td>{p.tt.stops[d.stop].code}</td>
                                    <td class="late">{canceled ? 'Inställd' : late ? `Ny tid ${hm(d.time + d.delay * 1000)}` : ''}</td>
                                </tr>
                            );
                        })}
                        {!list.length && <tr><td colSpan={5} class="muted">Inga bussar de närmaste timmarna</td></tr>}
                    </tbody>
                </table>
                <div class="trains-foot muted">{creditOf(p.tt.op)} · {p.tt.feed}{told({ keys: ' · B stänger', touch: '', pad: ` · ${keyName('Esc')} stänger` })}</div>
            </div>
        );
    };
});
