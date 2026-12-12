// Lokstallarna's colours and its neon tubes, shared by the shell (building.tsx) and the furniture
// (interior.ts, loaded only when the player comes near).
import { Color } from 'three';
import type { MeshBuilder, V3 } from '@elmhood/town-kit';
import { rod } from './kit.ts';

export const C = {
    brick: new Color('#8a3b2a'),
    brickIn: new Color('#94473a'),
    band: new Color('#b0624a'),
    plinth: new Color('#6f6a64'),
    roof: new Color('#2f3236'),
    ceiling: new Color('#5b4636'),
    floor: new Color('#3e3e44'),
    rail: new Color('#9a9aa0'),
    steel: new Color('#24262c'),
    door: new Color('#6e3a26'),
    frame: new Color('#2a2a2a'),
    sill: new Color('#8a8781'),
    pit: new Color('#0d0b14'),
    wood: new Color('#3a2a22'),
    black: new Color('#141418'),
    chrome: new Color('#b8bcc4'),
    red: new Color('#9a2420'),
    green: new Color('#1e3b2c'),
    deck: new Color('#4a4038'),
    concrete: new Color('#8a8781'),
};
export const BLACK = new Color(0, 0, 0);
export const neonCol = (hex: string) => new Color(hex);
export type Tube = (a: V3, b: V3, col: Color, t?: number) => void;

/** A neon tube from a to b in `neon`, its glow (two ribbons crossing along it) in `halo`. */
export function tuber(neon: MeshBuilder, halo: MeshBuilder): Tube {
    return (a, b, col, t = 0.035) => {
        rod(neon, a, b, t, col, 6, false);
        const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.13, nz = dx / L * 0.13, h = 0.13;
        const dim = col.clone().multiplyScalar(0.55);
        halo.quad([a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], dim);
        halo.quad([a[0] - nx, a[1], a[2] - nz], [b[0] - nx, b[1], b[2] - nz], [b[0] + nx, b[1], b[2] + nz], [a[0] + nx, a[1], a[2] + nz], dim);
    };
}
