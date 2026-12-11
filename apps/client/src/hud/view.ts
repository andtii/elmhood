// How much HUD shows: calm mode (the toolbar and the corners fade while you walk and come back
// when you stop), photo mode (nothing but the town, P), the debug readout (F3, ?debug=1, always
// in `pnpm dev`) and the first-visit hints. Settings are kept on this device (storage.ts).
import { signal } from 'sigx';
import { load, save } from '../storage.ts';

const KEY_CALM = 'elmhood:calm', KEY_DEBUG = 'elmhood:debug', KEY_HINTS = 'elmhood:hints', KEY_PERF = 'elmhood:perf', KEY_PERF_SMALL = 'elmhood:perf-small';
const param = (k: string) => new URLSearchParams(location.search).has(k);
const saveFlag = (key: string, on: boolean) => save(key, on ? '1' : '0');

export const view = signal({
    /** the setting: fade the HUD while walking */
    calmOn: load(KEY_CALM) !== '0',
    /** faded right now (calm mode, walking) */
    calm: false,
    /** photo mode: no HUD at all */
    photo: false,
    debug: import.meta.env.DEV || param('debug') || load(KEY_DEBUG) === '1',
    /** the performance overlay (meter/), and only its first line */
    perf: param('perf') ? new URLSearchParams(location.search).get('perf') !== '0' : load(KEY_PERF) === '1',
    perfSmall: load(KEY_PERF_SMALL) === '1',
    /** first-visit key hints (desktop) and "dra för att gå" (touch) still to show */
    hints: load(KEY_HINTS) !== '1',
});

export function setCalm(on: boolean) { view.calmOn = on; if (!on) view.calm = false; saveFlag(KEY_CALM, on); }
export function toggleDebug() { view.debug = !view.debug; saveFlag(KEY_DEBUG, view.debug); }
export function togglePhoto(on = !view.photo) { view.photo = on; }
export function hintsDone() { if (view.hints) { view.hints = false; saveFlag(KEY_HINTS, true); } }
export function togglePerf() { view.perf = !view.perf; saveFlag(KEY_PERF, view.perf); }
export function setPerfSmall(on: boolean) { view.perfSmall = on; saveFlag(KEY_PERF_SMALL, on); }
