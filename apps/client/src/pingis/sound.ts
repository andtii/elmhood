// Pingis's sounds, made on the spot (no files): the racket's dry "tock" (harder for a smash, softer
// for a chop), the ball's bright "pock" on the table, a dull rattle in the steel net, and the little
// run of bounces on the ground that gets quicker and quieter. Through the soundscape's bus (section
// 26): the menu's volume and the ducking hold for them. `near` 0..1: how close it is to us.
import { ambienceBus } from '../ambience/bus.ts';
import {
    EV_EDGE, EV_FLOOR, EV_HIT, EV_NET, EV_OVER, EV_POINT, EV_SERVE, EV_SKAR, EV_SKRUV, EV_SMASH, EV_TABLE,
} from '@elmhood/sports';

let noise: AudioBuffer | null = null;
function noiseOf(ac: AudioContext) {
    if (noise) return noise;
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
}

function out(gain: number) {
    const { ac, outdoors } = ambienceBus();
    if (ac.state !== 'running') return null;
    const g = ac.createGain();
    g.gain.value = gain;
    g.connect(outdoors);
    return { ac, g, t: ac.currentTime };
}

/** A short knock: a sine that drops a little in pitch and dies fast, with a click of noise on top. */
function knock(freq: number, len: number, gain: number, click: number, clickFreq: number, at = 0) {
    const o = out(gain);
    if (!o) return;
    const { ac, g, t } = o;
    const s = ac.createOscillator();
    s.type = 'sine';
    s.frequency.setValueAtTime(freq, t + at);
    s.frequency.exponentialRampToValueAtTime(freq * 0.82, t + at + len);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(gain, t + at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    s.connect(g);
    s.start(t + at); s.stop(t + at + len + 0.03);
    if (click <= 0) return;
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
    n.buffer = noiseOf(ac);
    f.type = 'bandpass'; f.frequency.value = clickFreq; f.Q.value = 1.6;
    ng.gain.setValueAtTime(0.0001, t + at);
    ng.gain.exponentialRampToValueAtTime(click, t + at + 0.001);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.025);
    n.connect(f); f.connect(ng); ng.connect(ambienceBus().outdoors);
    n.start(t + at, Math.random() * 0.3); n.stop(t + at + 0.05);
}

/** The racket on the ball. */
export function racketSound(kind: number, near: number) {
    const v = 0.35 + 0.65 * near;
    if (kind === EV_SMASH) knock(820, 0.09, 0.55 * v, 0.5 * v, 2600);
    else if (kind === EV_SKRUV) { knock(900, 0.07, 0.42 * v, 0.45 * v, 3400); knock(1900, 0.03, 0.08 * v, 0, 0, 0.004); }
    else if (kind === EV_SKAR) knock(700, 0.06, 0.3 * v, 0.2 * v, 1800);
    else knock(980, 0.065, 0.36 * v, 0.28 * v, 2800);
}

let tableAt = 0;
/** The ball on the table; on its edge a little flatter. */
export function tableSound(edge: boolean, near: number) {
    const now = performance.now();
    if (now - tableAt < 40) return;
    tableAt = now;
    const v = 0.3 + 0.7 * near;
    if (edge) knock(1150, 0.05, 0.3 * v, 0.2 * v, 3800);
    else knock(1550 + Math.random() * 80, 0.06, 0.4 * v, 0.3 * v, 4800);
}

/** The ball in the steel net. */
export function netSound() {
    knock(420, 0.09, 0.22, 0.25, 900);
    knock(1340, 0.12, 0.05, 0, 0, 0.003);
}

/** The ball on the ground: bounces that come quicker and quieter. */
export function floorSound(near: number) {
    const v = 0.25 + 0.6 * near;
    let at = 0, gap = 0.36, g = 0.32 * v;
    for (let i = 0; i < 6; i++) {
        knock(1250 - i * 40, 0.05, g, g * 0.6, 3600, at);
        at += gap; gap *= 0.62; g *= 0.62;
    }
}

/** A point: a soft two-note chime, up when it was ours. */
export function pointSound(ours: boolean) {
    const o = out(0.08);
    if (!o) return;
    const { ac, g, t } = o;
    const notes = ours ? [660, 880] : [520, 440];
    notes.forEach((fq, i) => {
        const s = ac.createOscillator();
        s.type = 'triangle';
        s.frequency.value = fq;
        const k = ac.createGain();
        k.gain.setValueAtTime(0.0001, t + i * 0.12);
        k.gain.exponentialRampToValueAtTime(1, t + i * 0.12 + 0.01);
        k.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.35);
        s.connect(k); k.connect(g);
        s.start(t + i * 0.12); s.stop(t + i * 0.12 + 0.4);
    });
}

/** What a happening sounds like (`near` of the ball to us, `ours`: a point we won). */
export function pingisSound(k: number, near: number, ours: boolean) {
    switch (k) {
        case EV_HIT: case EV_SKRUV: case EV_SKAR: case EV_SMASH: racketSound(k, near); break;
        case EV_SERVE: racketSound(EV_HIT, near); break;
        case EV_TABLE: tableSound(false, near); break;
        case EV_EDGE: tableSound(true, near); break;
        case EV_NET: netSound(); break;
        case EV_FLOOR: floorSound(near); break;
        case EV_POINT: pointSound(ours); break;
        case EV_OVER: pointSound(ours); break;
    }
}
