// The soundscape's setting, "Omgivning" in the menu: on or off and how loud, kept in localStorage
// (`elmhood:ambience`). `?ambience=off` keeps it silent whatever the setting says.
import { signal } from 'sigx';
import { loadJson, saveJson } from '../storage.ts';

const KEY = 'elmhood:ambience';
export const AMBIENCE_OFF = new URLSearchParams(location.search).get('ambience') === 'off';

const kept = (loadJson(KEY) ?? {}) as { on?: unknown; volume?: unknown };
export const ambience = signal({
    on: kept.on !== false,
    volume: typeof kept.volume === 'number' ? Math.min(1, Math.max(0.05, kept.volume)) : 0.7,
});

const save = () => saveJson(KEY, { on: ambience.on, volume: ambience.volume });

export function setAmbience(on: boolean) { ambience.on = on; save(); }
/** Dragging the slider turns the sound on again; all the way down is off (the volume stays what it was). */
export function setAmbienceVolume(v: number) {
    ambience.on = v > 0;
    if (v > 0) ambience.volume = Math.min(1, v);
    save();
}

/** The master gain the setting asks for (the slider squared, so it feels even). */
export const ambienceGain = () => (ambience.on && !AMBIENCE_OFF ? ambience.volume * ambience.volume : 0);
