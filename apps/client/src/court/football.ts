import type { Scene, WebGLRenderer } from 'three';
import { surface, type Pitch } from './pitch.ts';
import { FOTBOLL, type TeamEvent } from '@elmhood/sports';
import { print } from '../games/table/print.ts';
import type { Parts } from '../world/slots.ts';
import { synth } from '../ambience/synth.ts';
import './football.css';

const { hiss, tone } = synth({ tone: .006, hiss: .003 });

export function boot(e: TeamEvent) {
    switch (e.k) {
        case 'shot': tone(145, .15, .55, 'sine', 0, .45); hiss(.08, .42, 950, 1); break;
        case 'pass': tone(122, .09, .3, 'triangle', 0, .66); hiss(.04, .16, 750, 1); break;
        case 'save': hiss(.12, .5, 550, 1); tone(85, .12, .32, 'sine'); break;
        case 'tackle': hiss(.17, .24, 1200, 1); break;
        case 'goal': hiss(1.6, .48, 1050, .6, .04, .15); break;
        default: return false;
    }
    return true;
}

// The existing court mesh keeps its white markings, boards and shadow pass.
// Replace just its two shades of turf with a single painted map during play.
function* turf(g: CanvasRenderingContext2D): Generator<undefined, void> {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 640);
    g.translate(8, 8);
    for (let i = 0; i < 14; i++) {
        g.fillStyle = i % 2 ? '#429650' : '#398853';
        g.fillRect(i * 72, 0, 72, 624);
    }
    for (const x of [49, 959, 504]) {
        const fade = g.createRadialGradient(x, 312, 0, x, 312, x === 504 ? 52 : 90);
        fade.addColorStop(0, '#dbb263a8'); fade.addColorStop(.45, '#a9a54c60'); fade.addColorStop(1, '#98903d00');
        g.fillStyle = fade; g.fillRect(0, 0, 1008, 624);
    }
    for (let i = 0; i < 52000; i++) {
        if (i % 4000 === 0) yield;
        g.fillStyle = i % 2 ? '#fff78217' : '#00292026';
        g.fillRect(Math.random() * 1006, Math.random() * 622, 1, 2);
    }
    g.strokeStyle = '#eef4ce'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(6, 6, 996, 612, 49); g.stroke();
}

/** The grass being painted for the next match: its picture, and what is left to do. */
let sheet: { map: ReturnType<typeof print>; left: Parts } | null = null;
function begun() {
    let left!: Parts;
    const map = print(1024, 640, g => { left = turf(g); });
    return sheet = { map, left };
}

/** Paints it before the match, a little a step (Court.tsx). */
export function* grassAhead() {
    const s = sheet ?? begun();
    while (sheet === s && !s.left.next().done) yield;
}
/** No match after all: the picture goes. */
export function forgetGrass() { sheet?.map.dispose(); sheet = null; }

/** The painted grass, with what is left of it done now. */
export function grass() {
    const s = sheet ?? begun();
    while (!s.left.next().done);
    sheet = null;
    return s.map;
}

export function room(_gl: WebGLRenderer, _town: Scene, pitch: Pitch) {
    return surface(pitch, grass(), FOTBOLL.goalH, boot);
}
