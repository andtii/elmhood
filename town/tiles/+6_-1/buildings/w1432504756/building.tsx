// Handelsplatsen's tall sign beside IKEA (OSM w1432504756): three round columns braced with steel,
// the four boards at the top. Sources and guesses in refs.md.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, bar, frameBox, lathe, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { centreBoard, ikeaBoard, lidlBoard, willysBoard } from '../../ikea.ts';

const COLUMN = new Color('#b9c0c6'), BRACE = new Color('#8f979d'), EDGE = new Color('#3a4148'), FOOT = new Color('#8c8c88');
/** Each board: its bottom and top over the ground, its width, its drawing. */
const BOARDS = [[22, 30, 7.6, lidlBoard], [30.3, 34.2, 10, willysBoard], [34.5, 40.2, 13.2, centreBoard], [40.5, 46, 16, ikeaBoard]] as const;
const R = 0.8;

export const collider = (g: GenBuilding) => {
    const m = new MeshBuilder();
    for (const [x, z] of g.footprint) frameBox(m, new LocalFrame(x, z, 0, g.ground ?? g.base), -0.6, 0.6, -0.6, 0.6, -2, 22, FOOT);
    return m.trimesh();
};

export default detail('handelsplatsens skylt', (s) => {
    const { m, g } = s, y0 = s.f.base + Math.min(...g.footprint.map(([x, z]) => { const dx = x - s.f.cx, dz = z - s.f.cz; return s.ground(dx * s.f.c + dz * s.f.s, -dx * s.f.s + dz * s.f.c); }));
    const cols = g.footprint.map(([x, z]) => [x, z] as const);
    for (const [x, z] of cols) {
        bar(m, [x, y0 - 0.6, z], [x, y0 + 45, z], R, COLUMN, 14);
        lathe(m, new LocalFrame(x, z, 0, y0), 0, 0, [[R + 0.35, -1], [R + 0.35, 0.35], [R * 0.9, 0.36]], FOOT, 14);
    }
    for (const [i, [x, z]] of cols.entries()) {
        const [x1, z1] = cols[(i + 1) % cols.length];
        for (let y = 3; y < 22; y += 4.2) {
            bar(m, [x, y0 + y, z], [x1, y0 + y, z1], 0.09, BRACE, 5);
            bar(m, [x, y0 + y, z], [x1, y0 + y + 2, z1], 0.07, BRACE, 4); bar(m, [x1, y0 + y, z1], [x, y0 + y + 2, z], 0.07, BRACE, 4);
            bar(m, [x, y0 + y + 2, z], [x1, y0 + y + 2, z1], 0.09, BRACE, 5);
        }
    }
    // the boards face both ways along road 23
    const cx = cols.reduce((t, [x]) => t + x, 0) / cols.length, cz = cols.reduce((t, [, z]) => t + z, 0) / cols.length;
    const f = new LocalFrame(cx, cz, Math.atan2(-0.84, -0.545), y0);
    for (const [b0, b1, w, style] of BOARDS) {
        const t = 3.2;
        frameBox(m, f, -w / 2, w / 2, -t, t, b0, b1, EDGE);
        s.marks.add([f.P(-w / 2 + 0.1, t + 0.03, b0 + 0.1), f.P(w / 2 - 0.1, t + 0.03, b0 + 0.1)], b1 - b0 - 0.2, style);
        s.marks.add([f.P(w / 2 - 0.1, -t - 0.03, b0 + 0.1), f.P(-w / 2 + 0.1, -t - 0.03, b0 + 0.1)], b1 - b0 - 0.2, style);
    }
});
