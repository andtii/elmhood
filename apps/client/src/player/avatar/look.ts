// Deterministic per-player appearance from a seed string (usually the player's name).
import { Color } from 'three';

export type HairStyle = 'short' | 'long' | 'cap' | 'buzz';

export interface Look {
    skin: Color; hair: Color; jacket: Color; jacketTrim: Color; trousers: Color; shoes: Color; sole: Color; cap: Color;
    hairStyle: HairStyle;
    height: number;   // uniform scale, 1 = 1.75 m
    build: number;    // shoulder/torso width factor
}

const SKIN = ['#f3d2b8', '#eac2a1', '#e0ac85', '#c98e64', '#a86f48', '#7d4f32', '#5a3722'];
const HAIR = ['#1d1612', '#2e2018', '#4a3020', '#6b4528', '#8c6238', '#b98e57', '#d8b878', '#e6d29c', '#8f3d1e', '#9a9a96'];
// muted, northern-European outdoor wear
const JACKET = ['#2d3a4f', '#24302a', '#5a2a2a', '#7a1f24', '#3b4a5e', '#1c1f24', '#6b6f73', '#8a6a3a', '#3e5b46', '#c7b48a',
    '#24507a', '#b8442c', '#d0a020', '#4d3b5a', '#2f6f7a', '#e2ddd2'];
const TROUSERS = ['#2b3a55', '#37476a', '#1f2a3d', '#1b1b1d', '#3a3a3e', '#5b5d60', '#6f6450', '#4a4234', '#2e3a2e'];
const SHOES = ['#151515', '#2a1d14', '#5b3a22', '#e8e6e0', '#3a3d44', '#7a5a3a'];
const CAPS = ['#1c1f24', '#24507a', '#7a1f24', '#3e5b46', '#c7b48a', '#e2ddd2', '#d0a020'];

function rng(seed: string) {
    let h = 2166136261 >>> 0;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    let a = h || 1;
    return () => { // mulberry32
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function lookFor(seed: string): Look {
    const r = rng(seed || 'anon');
    const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length) % xs.length];
    const c = (hex: string) => new Color(hex);
    const jacket = c(pick(JACKET));
    const hr = r();
    const hairStyle: HairStyle = hr < 0.42 ? 'short' : hr < 0.72 ? 'long' : hr < 0.88 ? 'cap' : 'buzz';
    const shoes = c(pick(SHOES));
    return {
        skin: c(pick(SKIN)),
        hair: c(pick(HAIR)),
        jacket,
        jacketTrim: jacket.clone().multiplyScalar(0.55),
        trousers: c(pick(TROUSERS)),
        shoes,
        sole: shoes.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6 ? c('#d8d4cc') : c('#121212'),
        cap: c(pick(CAPS)),
        hairStyle,
        height: 0.94 + r() * 0.12,
        build: 0.94 + r() * 0.12,
    };
}
