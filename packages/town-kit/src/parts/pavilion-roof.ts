import type { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { hipRoof } from './hip-roof.ts';
import { flatRoof } from './flat-roof.ts';

/**
 * The roof of the square's kiosk pavilions: a flat roof behind a deep eave, with low pyramid roofs
 * rising from it, each topped by a capped vent stack. `pyramids` gives each one's centre (u, v)
 * and half width.
 */
export function pavilionRoof(m: MeshBuilder, f: LocalFrame, ring: [number, number][], e: number, pyramids: readonly (readonly [number, number, number])[], colour: Color, eave: Color) {
    flatRoof(m, f, ring, e, 0.75, 0.3, colour, eave, eave);
    for (const [cu, cv, W] of pyramids) {
        const top = e + 0.3 + W * 0.6;
        hipRoof(m, f.sub(cu, cv, 0), { u0: -W, u1: W, W, eave: e + 0.3, ridge: top, over: 0.1, thick: 0.1, colour, under: colour, fascia: colour });
        frameBox(m, f, cu - 0.4, cu + 0.4, cv - 0.4, cv + 0.4, top - 0.4, top + 0.55, colour);
        frameBox(m, f, cu - 0.48, cu + 0.48, cv - 0.48, cv + 0.48, top + 0.55, top + 0.65, colour);
    }
}
