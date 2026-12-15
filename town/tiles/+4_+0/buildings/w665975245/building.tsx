// The hall in Haganässkolan's inner yard (OSM w665975245): a block between the wings, not to be seen
// from any street. Walls like the school's own, so it stands on the ground. See refs.md.
import { MeshBuilder, frameBox, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { EAST, EDGE, edgeWall, flatTop, outline, schoolFrame, schoolWall } from '../../school.ts';

const ROOF_Y = 10.6;
const span = (ring: [number, number][]) => { const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]); return [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)] as const; };

export const collider = (gen: GenBuilding) => {
    const m = new MeshBuilder(), f = schoolFrame(EAST);
    frameBox(m, f, ...span(outline(gen, f)), -2, ROOF_Y, EDGE);
    return m.trimesh();
};

export default detail('haganasskolan-hall', (s) => {
    const f = schoolFrame(EAST), ring = outline(s.g, f);
    for (let i = 0; i < ring.length; i++) { const w = edgeWall(s.m, f, ring, i); schoolWall(w, 6, ROOF_Y); w.done(); }
    flatTop(s.m, f, ...span(ring), ROOF_Y);
});
