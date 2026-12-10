// How much HUD shows: calm mode (the toolbar and the corners fade while you walk and come back
// when you stop), photo mode (nothing but the town, P), the debug readout (F3, ?debug=1, always
// in `pnpm dev`) and the first-visit hints. Settings are kept in localStorage.
import { signal } from 'sigx';

const KEY_CALM = 'elmhood:calm', KEY_DEBUG = 'elmhood:debug', KEY_HINTS = 'elmhood:hints', KEY_PERF = 'elmhood:perf', KEY_PERF_SMALL = 'elmhood:perf-small';
const param = (k: string) => new URLSearchParams(location.search).has(k);

export const view = signal({
    /** the setting: fade the HUD while walking */
    calmOn: localStorage.getItem(KEY_CALM) !== '0',
    /** faded right now (calm mode, walking) */
    calm: false,
    /** photo mode: no HUD at all */
    photo: false,
    debug: import.meta.env.DEV || param('debug') || localStorage.getItem(KEY_DEBUG) === '1',
    /** the performance overlay (meter/), and only its first line */
    perf: param('perf') ? new URLSearchParams(location.search).get('perf') !== '0' : localStorage.getItem(KEY_PERF) === '1',
    perfSmall: localStorage.getItem(KEY_PERF_SMALL) === '1',
    /** first-visit key hints (desktop) and "dra för att gå" (touch) still to show */
    hints: localStorage.getItem(KEY_HINTS) !== '1',
});

export function setCalm(on: boolean) { view.calmOn = on; if (!on) view.calm = false; localStorage.setItem(KEY_CALM, on ? '1' : '0'); }
export function toggleDebug() { view.debug = !view.debug; localStorage.setItem(KEY_DEBUG, view.debug ? '1' : '0'); }
export function togglePhoto(on = !view.photo) { view.photo = on; }
export function hintsDone() { if (view.hints) { view.hints = false; localStorage.setItem(KEY_HINTS, '1'); } }
export function togglePerf() { view.perf = !view.perf; localStorage.setItem(KEY_PERF, view.perf ? '1' : '0'); }
export function setPerfSmall(on: boolean) { view.perfSmall = on; localStorage.setItem(KEY_PERF_SMALL, on ? '1' : '0'); }
