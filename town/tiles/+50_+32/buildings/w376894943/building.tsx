// Virestads kyrka (OSM w376894943): the stone church of 1799-1800, white render on a low grey plinth. The nave under a
// roof of dark copper, hipped to the east, five windows under low arches a side, the middle one over a door; the west
// tower with the main door in a deep round niche, slatted openings for the bells, a hood bending out at its foot with a
// clock on each side, and on it a small lantern behind a balustrade; the sacristy behind the chancel wall. Built of the
// kit's church parts. The plan is OSM's, the heights are measured, the rest was seen in photos (refs.md).
import { Color } from 'three';
import {
    CladWall, FacadeStyle, LocalFrame, MeshBuilder, archHead, balustrade, ballAndCross, churchDoor, churchLook, churchRoof, churchWalls, churchWindow, churchWindows, clockDormer, cornice,
    downpipe, frameBox, manySided, sideWalls, type ArchedWindow, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CHURCH, CLOCK, EAVE, HIP, HOOD, LANTERN_EAVE, LANTERN_TOP, NAVE, RAIL, RIDGE, SACRISTY, SAC_EAVE, SAC_RIDGE, TOP, TOWER, TOWER_EAVE } from './church.ts';

const C = churchLook({ render: '#f2f0e9', plinth: '#8b867e', trim: '#f4f2ec', sash: '#3a3836', glass: '#262c31', louvre: '#3b342e', roof: '#566968', under: '#e4e1d8', door: '#4a3227', gold: '#b99b4a' });
const DARK = new Color('#3a3833'), HOODS = new Color('#565a56'), PIPE = new Color('#33322f'), SILL = new Color('#5a4d45'), NICHE = new Color('#e6e3da');

/** `ground(x, z)`: the ground's height above the base at a world point. The ground falls about 2 m to the north and west. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (x: number, z: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), N = NAVE, T = TOWER, S = SACRISTY, Y = (y: number) => y - g.base;
    const gAt = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ground(x, z); };
    const eave = Y(EAVE), ridge = Y(RIDGE), pl = gAt((N.u0 + N.u1) / 2, N.v1 + 1) + 0.45, arch: ArchedWindow = { rise: 0.42, panes: 0.42 };

    // the nave: its windows in the measured wall, between the plinth and the eaves
    const sill = pl + 0.85, high = eave - 1.4 - 0.42 - sill;
    const side = (door: boolean) => (w: CladWall) => {
        const step = w.len / 5;
        for (let i = 0; i < 5; i++) {
            const a = step * (i + 0.5), short = door && i === 2;
            churchWindow(w, a, short ? sill + 1.05 : sill, 1.75, short ? high - 1.05 : high, C, arch);
            if (!short) { w.block(a - 1.05, a + 1.05, sill - 0.2, sill - 0.04, 0, 0.12, SILL); continue; }
            const [u, v] = [w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv], gy = gAt(u, v);
            churchDoor(w, a, gy, Math.max(gy + 0.1, pl - 0.3), 1.7, sill + 0.85 - Math.max(gy + 0.1, pl - 0.3), C, { plain: true });
        }
        for (const a of [0.5, step * 2, w.len - 0.35]) downpipe(w, a, gAt(w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv), eave - 0.4, PIPE);
        w.block(0, w.len, eave - 0.55, eave - 0.25, 0, 0.2, C.trim);
    };
    churchWalls(m, f, N, low, pl, eave, C, {
        s: side(true), n: side(false),
        // two small windows high beside the tower
        w: (w) => { for (const a of [2.6, w.len - 2.6]) churchWindow(w, a, eave - 2.6, 0.9, 1.3, C, { rise: 0.35 }); },
    });
    churchRoof(m, f, N, eave, ridge, [0, HIP], C, 0.55);

    // the sacristy: its own door on the south, a small window beside it
    const se = Y(SAC_EAVE);
    churchWalls(m, f, S, low, gAt(S.u1 + 1, (S.v0 + S.v1) / 2) + 0.3, se, C, {
        s: (w) => {
            const gy = gAt(S.u0 + 1.6, S.v1 + 1);
            churchDoor(w, 1.5, gy, gy + 0.3, 1.1, 1.75, C, { plain: true, single: true });
            churchWindow(w, 4.6, gy + 1.05, 0.9, 0.75, C, { rise: 0.2 });
        },
        e: (w) => churchWindows(w, 2, gAt(S.u1 + 1, 0) + 1.05, 0.9, 0.8, C, { rise: 0.2 }),
    }, 'w');
    churchRoof(m, f, S, se, Y(SAC_RIDGE), [0, 3.4], C, 0.4);

    // the tower: the niche with the main door to the west, a dark band where the storeys meet, slatted openings
    const te = Y(TOWER_EAVE), band = Y(163.4), bell = (w: CladWall) => churchWindow(w, w.len / 2, Y(166.5), 1.25, 2.5, C, { rise: 0.35, louvres: true });
    const gy = gAt(T.u0 - 1, (T.v0 + T.v1) / 2);
    churchWalls(m, f, T, low, gy + 0.9, te, C, {
        w: (w) => {
            const a = w.len / 2, at = gy + 0.55, door = 2.75;
            // the niche's rusticated frame, its round head, and the door in it
            for (let y = gy + 0.9; y < at + 4.4; y += 0.36) for (const d of [-1, 1]) w.block(a + d * 2.0 - 0.45, a + d * 2.0 + 0.45, y, Math.min(at + 4.4, y + 0.33), 0, 0.05, C.trim);
            w.block(a - 2.45, a + 2.45, at + 4.4, at + 5.3, 0, 0.05, C.trim);
            w.block(a - 2.55, a + 2.55, at + 5.3, at + 5.42, 0, 0.12, DARK);
            archHead(w, a, at + 3.1, 3.1, 1.55, 0.07, NICHE);
            w.rect(a - 1.55, a - 0.82, at, at + 3.1, 0.03, NICHE); w.rect(a + 0.82, a + 1.55, at, at + 3.1, 0.03, NICHE);
            churchDoor(w, a, gy, at, 1.6, door, C, { main: true, plain: true });
            archHead(w, a, at + door + 0.16, 1.7, 0.6, 0.09, C.glass);
            // the black tablet over it
            w.block(a - 0.55, a + 0.55, at + 6.1, at + 7.6, 0, 0.06, C.clock);
            bell(w);
        },
        n: bell, s: bell, e: bell,
    });
    cornice(m, f, T, band, band + 0.12, 0.08, { ...C, trim: DARK });
    cornice(m, f, T, te - 0.6, te - 0.25, 0.2, C);
    const u = (T.u0 + T.u1) / 2, v = (T.v0 + T.v1) / 2;
    manySided(m, f, u, v, 4, HOOD.map(([h, y]) => [h, Y(y)]), HOODS, FacadeStyle.Sheet);
    const out = HOOD[0]![0] - 0.04;
    frameBox(m, f, u - out, u + out, v - out, v + out, Y(HOOD[0]![1]) - 0.1, Y(HOOD[0]![1]) + 0.01, C.under);
    for (const w of sideWalls(m, f, u, v, 4, 3.95)) clockDormer(w, w.len / 2, Y(CLOCK), 0.95, 1.5, HOODS, C);
    const top = Y(HOOD.at(-1)![1]), deck = { u0: u - 2, u1: u + 2, v0: v - 2, v1: v + 2 }, le = Y(LANTERN_EAVE);
    frameBox(m, f, deck.u0 - 0.1, deck.u1 + 0.1, deck.v0 - 0.1, deck.v1 + 0.1, top - 0.1, top + 0.04, C.roof);
    balustrade(m, f, deck, top, Y(RAIL) - top, { ...C, trim: DARK }, 0.08);
    // the lantern: eight sides of glass between dark posts, its roof a little bell
    manySided(m, f, u, v, 8, [[1.08, top], [1.08, le]], DARK);
    for (const w of sideWalls(m, f, u, v, 8, 1.1)) w.rect(0.12, w.len - 0.12, top + 0.7, le - 0.25, 0, new Color('#7f8f98'));
    manySided(m, f, u, v, 8, [[1.1, le - 0.12], [1.65, le], [1.2, le + 0.45], [0.75, le + 1], [0.2, Y(LANTERN_TOP)], [0, Y(LANTERN_TOP) + 0.1]], C.roof);
    ballAndCross(m, f, u, v, Y(LANTERN_TOP), Y(TOP), C, 0.22);
}

export default detail('Virestads kyrka', (s) => {
    const c = Math.cos(s.f.angle), sn = Math.sin(s.f.angle);
    church(s.m, s.g, s.low, (x, z) => { const dx = x - s.f.cx, dz = z - s.f.cz; return s.ground(dx * c + dz * sn, -dx * sn + dz * c); });
});

/** What is solid: the nave and the sacristy to half their roofs, the tower to its hood. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1;
    for (const [b, top] of [[NAVE, (EAVE + RIDGE) / 2], [SACRISTY, (SAC_EAVE + SAC_RIDGE) / 2], [TOWER, 173.7]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top - g.base, k);
    return m.trimesh();
}
