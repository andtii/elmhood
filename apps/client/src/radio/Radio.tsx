// The radio's HUD (docs/design/radio.md, "HUD"): Y goes to the next station (and off), the menu's
// "Radio" opens the panel (zone D: every station with what it plays now, what comes next, volume),
// and the now-playing banner (zone B) shows for a few seconds when you tune in and when a song
// starts, or stays as "Tryck för ljud" while the browser holds the sound back.
import { hands } from '../input/playing.ts';
import { component } from 'sigx';
import type { RadioStation } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { serverNow } from '../trains/timetable.ts';
import { Icon } from '../hud/icons.tsx';
import { closePanel, gameKey, isOpen } from '../hud/panels.ts';
import { boardRadio } from '../skateboard/radio.ts';
import { AirPanel } from '../planes/AirPanel.tsx';
import { AIR_RADIO } from '../planes/airRadio.ts';
import { RadioPlayer } from './player.ts';
import { describe, loadManifest, nextStation, nowOn, openStations, radio, RADIO_OFF, setVolume, stationById, tune } from './store.ts';
import './radio.css';

/** The one player: the probe reads it. */
export const radioPlayer = new RadioPlayer();
const BANNER_MS = 4500;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const hm = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });

/** Plays the tuned station, listens for Y, ticks the HUD. Mounted once, outside the canvas. */
export const Radio = component((ctx) => {
    if (RADIO_OFF) return () => null;
    radioPlayer.start();
    const boards = boardRadio();
    const onKey = (e: KeyboardEvent) => { if (e.code === 'KeyY' && gameKey(e)) void nextStation(); };
    window.addEventListener('keydown', onKey);
    const timer = window.setInterval(() => { if (radio.station || isOpen('radio')) radio.tick++; }, 1000);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); clearInterval(timer); boards(); radioPlayer.dispose(); });
    return () => null;
});

/** Zone B: the station and what it plays, for a moment. */
export const NowPlaying = component((ctx) => {
    const ui = ctx.signal({ until: 0, seen: 0, song: '' });
    return () => {
        void radio.tick;
        const st = radio.station ? stationById(radio.station) : null;
        if (!st) return null;
        const { item } = nowOn(st);
        // show on tuning in and when a new song starts
        const song = item?.kind === 'song' ? `${item.at}` : '';
        const now = Date.now();
        if (radio.banner !== ui.seen || (song && song !== ui.song)) {
            ui.seen = radio.banner; ui.song = song; ui.until = now + BANNER_MS;
        }
        if (!radio.blocked && now > ui.until) return null;
        const d = describe(st, item);
        return (
            <div class="radio-now" style={{ '--st': st.color }} role="status">
                <span class="radio-dot" />
                <b>{st.name}</b>
                <span class="radio-freq">{st.freq}</span>
                <span class="radio-what">{radio.blocked ? (TOUCH ? 'Tryck för ljud' : 'Klicka för ljud') : d.sub ? `${d.title} · ${d.sub}` : d.title}</span>
            </div>
        );
    };
});

function StationRow(p: { st: RadioStation; on: boolean }) {
    const { item } = nowOn(p.st);
    const d = describe(p.st, item);
    return (
        <button class={`radio-row${p.on ? ' on' : ''}`} style={{ '--st': p.st.color }} onClick={() => tune(p.on ? '' : p.st.id)} aria-pressed={p.on}>
            <span class="radio-logo">{p.st.name.slice(0, 1)}</span>
            <span class="radio-names"><b>{p.st.name} <small>{p.st.freq}</small></b><span>{d.sub ? `${d.title} · ${d.sub}` : d.title}</span></span>
            {!p.st.songs.length && <small class="radio-talk">bara prat</small>}
        </button>
    );
}

/** Zone D: the stations. */
export const RadioPanel = component(() => {
    return () => {
        void radio.tick;
        if (RADIO_OFF || !isOpen('radio')) return null;
        const m = radio.manifest;
        if (!m && !radio.failed) void loadManifest();
        const st = radio.station ? stationById(radio.station) : null;
        const on = st ? nowOn(st) : null;
        const now = serverNow();
        return (
            <section class="panel hud-menu radio-panel" aria-label="Radio" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="menu-head">
                    <b>Radio</b>
                    <span>{st ? (st.dj ? `${st.dj} på ${st.name}` : st.name) : 'Av'}</span>
                    <button class="x" aria-label="Stäng" onClick={() => closePanel('radio')}><Icon name="close" size={18} /></button>
                </header>
                {!m && <p class="muted">{radio.failed ? 'Radion svarar inte just nu.' : 'Letar kanaler…'}</p>}
                {m && <div class="radio-list">{openStations().map((s) => <StationRow st={s} on={s.id === radio.station} />)}</div>}
                {st && on?.item && (
                    <div class="radio-progress" style={{ '--st': st.color, '--p': String(Math.min(1, Math.max(0, (now - on.item.at) / (on.item.dur * 1000)))) }}>
                        <span>{clock((now - on.item.at) / 1000)}</span><i /><span>{clock(on.item.dur)}</span>
                    </div>
                )}
                {st && on && on.next.length > 0 && (
                    <div class="radio-next"><b>Sedan:</b>{on.next.slice(0, 2).map((it) => { const d = describe(st, it); return <span>{hm.format(new Date(it.at))} {d.title}</span>; })}</div>
                )}
                <div class="radio-bottom">
                    <button class="radio-off" onClick={() => tune('')} disabled={!st}>Av</button>
                    <label class="radio-vol"><Icon name="radio" /><input type="range" min="0" max="1" step="0.05" value={radio.volume} aria-label="Volym"
                        onInput={(e: Event) => setVolume(Number((e.target as HTMLInputElement).value))} /></label>
                    {hands() === 'keys' && <span class="muted"><kbd>Y</kbd> nästa kanal</span>}
                </div>
                {AIR_RADIO && <AirPanel />}
                <small class="muted radio-credit">Väder: SMHI (CC BY 4.0). Rösterna är gjorda med ElevenLabs.</small>
            </section>
        );
    };
});
