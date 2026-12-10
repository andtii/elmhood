// The soundscape's setting, "Omgivning" in the menu: on or off and how loud, kept in localStorage
// (`elmhood:ambience`). `?ambience=off` keeps it silent whatever the setting says.
import { signal } from 'sigx';

const KEY = 'elmhood:ambience';
export const AMBIENCE_OFF = new URLSearchParams(location.search).get('ambience') === 'off';

function load(): { on: boolean; volume: number } {
    try {
        const j = JSON.parse(localStorage.getItem(KEY) ?? '{}');
        return { on: j.on !== false, volume: typeof j.volume === 'number' ? Math.min(1, Math.max(0.05, j.volume)) : 0.7 };
    } catch { return { on: true, volume: 0.7 }; }
}

export const ambience = signal(load());

const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: ambience.on, volume: ambience.volume })); } catch { /* private mode */ } };

export function setAmbience(on: boolean) { ambience.on = on; save(); }
/** Dragging the slider turns the sound on again; all the way down is off (the volume stays what it was). */
export function setAmbienceVolume(v: number) {
    ambience.on = v > 0;
    if (v > 0) ambience.volume = Math.min(1, v);
    save();
}

/** The master gain the setting asks for (the slider squared, so it feels even). */
export const ambienceGain = () => (ambience.on && !AMBIENCE_OFF ? ambience.volume * ambience.volume : 0);
