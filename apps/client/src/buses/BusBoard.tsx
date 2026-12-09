// "Bussar från …": the next departures (key B) from the bus stop nearest the player (within
// NEAR m, all its platforms), else from Älmhult station. Labelled live (Trafiklab) or timetable.
import { component } from 'sigx';
import { me } from '../state.ts';
import { TOUCH } from '../device.ts';
import { buses, busNow, busPlan, busDelays, startBuses, BUSES_OFF } from './store.ts';
import { departures } from './plan.ts';
import '../trains/trains.css';
import './buses.css';

const NEAR = 150;
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
const hm = (t: number) => fmt.format(new Date(t));

export const BusBoard = component((ctx) => {
    startBuses();
    const ui = ctx.signal({ open: false, tick: 0 });
    const onKey = (e: KeyboardEvent) => {
        if (e.code !== 'KeyB' || e.repeat) return;
        const el = e.target as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
        ui.open = !ui.open;
    };
    window.addEventListener('keydown', onKey);
    const timer = window.setInterval(() => { ui.tick++; }, 10000);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); });

    return () => {
        void ui.tick; void buses.version;
        const p = busPlan();
        if (BUSES_OFF || !p) return null;
        if (!ui.open) return <button class="trains-hint buses-hint" onClick={() => { ui.open = true; }}>{TOUCH ? '🚌 buss' : 'B · buss'}</button>;
        // the nearest stop by name, else the station
        let name = 'Älmhult station', best = NEAR;
        for (const s of p.tt.stops) {
            const d = Math.hypot(s.x - me.position.x, s.z - me.position.z);
            if (d < best) { best = d; name = s.name; }
        }
        const stops = new Set(p.tt.stops.map((s, i) => (s.name === name ? i : -1)).filter((i) => i >= 0));
        const now = busNow();
        const list = departures(p, stops, now, busDelays(), 9);
        const live = buses.source === 'live';
        return (
            <div class="trains buses" onClick={() => { if (TOUCH) ui.open = false; }}>
                <div class="trains-head">
                    <b>Bussar från {name}</b>
                    <span class={live ? 'tag live' : 'tag sample'} title={buses.note}>{live ? 'LIVE · Trafiklab' : 'TIDTABELL'}</span>
                </div>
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
                <div class="trains-foot muted">Länstrafiken Kronoberg · {p.tt.feed} · {TOUCH ? 'tryck för att stänga' : 'B stänger'}</div>
            </div>
        );
    };
});
