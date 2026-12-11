// The canopy along the Willys row (OSM w1421583068): a flat metal roof on two rows of steel posts,
// open underneath, a little way out from the shop fronts. Wider than in OSM; see refs.md.
import { Color } from 'three';
import { MeshBuilder, frameBox, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CANOPY, ENTRANCES, rowFrame } from '../../row.ts';

const METAL = new Color('#a6abae'), UNDER = new Color('#7d8386'), POST = new Color('#8f9699'), FASCIA = new Color('#b9bdbf');

/** The posts: both rows, none in the way into a shop. */
function posts(): [number, number][] {
    const out: [number, number][] = [], n = Math.round((CANOPY.u1 - CANOPY.u0) / 5.6);
    for (let i = 0; i <= n; i++) {
        const u = CANOPY.u0 + 0.25 + ((CANOPY.u1 - CANOPY.u0 - 0.5) * i) / n;
        const door = ENTRANCES.some((e) => Math.abs(e.u - u) < 1.8);
        for (const v of [CANOPY.v0 + 0.2, CANOPY.v1 - 0.2]) out.push([door ? u + 2.4 : u, v]);
    }
    return out;
}

function frame(m: MeshBuilder) {
    const f = rowFrame(), { u0, u1, v0, v1, y0, y1 } = CANOPY;
    frameBox(m, f, u0, u1, v0, v1, y1 - 0.12, y1, METAL);
    for (const [u, v] of posts()) frameBox(m, f, u - 0.07, u + 0.07, v - 0.07, v + 0.07, -0.6, y0, POST);
    return f;
}

/** You walk under it: only the posts and the roof are solid. */
export function collider(_: GenBuilding) {
    const m = new MeshBuilder();
    frame(m);
    return m.trimesh();
}

export default detail('willys-canopy', ({ m }) => {
    const f = frame(m), { u0, u1, v0, v1, y0, y1 } = CANOPY;
    for (const v of [v0, v1 - 0.06]) frameBox(m, f, u0, u1, v, v + 0.06, y0, y1 + 0.02, FASCIA);
    for (const u of [u0, u1 - 0.06]) frameBox(m, f, u, u + 0.06, v0, v1, y0, y1 + 0.02, FASCIA);
    // corrugated sheet underneath, on cross beams
    for (let u = u0 + 0.6; u < u1; u += 0.6) frameBox(m, f, u - 0.1, u + 0.1, v0 + 0.06, v1 - 0.06, y1 - 0.16, y1 - 0.1, UNDER);
    for (let u = u0 + 0.25; u < u1; u += (u1 - u0 - 0.5) / Math.round((u1 - u0) / 5.6)) frameBox(m, f, u - 0.06, u + 0.06, v0, v1, y0, y0 + 0.14, POST);
});
