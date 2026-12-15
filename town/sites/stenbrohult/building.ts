// Stenbrohults kyrka (OSM w377042912) but its tower: the nave of 1828-33, white render under a grey-green
// standing-seam roof, five tall round-arched windows on each long side and a door on the south, the low
// part at its west end. The tower is the site's landmark (landmark.ts), which draws it; what is solid of
// it is in the collider here. Sizes are estimates: refs.md.
import { Color, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, archWindow, createBuildingMaterial, frameBox, wallFan } from '@elmhood/town-kit';
import type { SiteContext, SiteMade } from '../../../apps/client/src/world/light/siteBuild.ts';
import { BASE, CHURCH, EAVE, NAVE, RISE, TOWER, TOWER_TOP, WEST, WEST_EAVE, WEST_RISE } from './church.ts';

const RENDER = new Color('#efeee8'), PLINTH = new Color('#a29f97'), TRIM = new Color('#e6e4dc'), SASH = new Color('#f3f2ee'), GLASS = new Color('#2c3640');
const ROOF = new Color('#6f7a74'), DOOR = new Color('#e9e7df'), PIPE = new Color('#25272a');
const LOW = -1;

const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: SASH, sashes: 2, grid: [1, Math.max(1, Math.round(h / 0.5) - 1)], recess: 0.18, transom: null }, TRIM, GLASS);

type Box = { u0: number; u1: number; v0: number; v1: number };

function church(y: number): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y);
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, LOW, 0.35, PLINTH);
        w.plain(0, L, 0.35, top, RENDER);
        w.done();
    };
    const N = NAVE, step = (N.u1 - N.u0) / 5;
    // the long sides: five windows, a downpipe between each two; on the south a door between the third and fourth
    const side = (south: boolean) => (w: CladWall) => {
        for (let i = 0; i < 5; i++) arched(w, step * (i + 0.5), 1.3, 1.3, 3.0);
        for (let i = 0; i <= 5; i++) w.block(step * i - 0.06, step * i + 0.06, 0.3, EAVE - 0.2, 0.05, 0.12, PIPE);
        if (south) {
            const a = step * 3;
            w.door(w.len - a, 0, 1.3, 2.4, { colour: DOOR, casing: TRIM, casingW: 0.15, crown: false });
        }
    };
    wall(N.u0, N.v1, N.u1, N.v1, 0, 1, EAVE, side(true));
    wall(N.u1, N.v0, N.u0, N.v0, 0, -1, EAVE, side(false));
    // the east gable wall, the tower against its middle; a half-round window high up beside it, each side
    wall(N.u1, N.v1, N.u1, N.v0, 1, 0, EAVE, (w) => {
        for (const a of [2.1, w.len - 2.1]) { wallFan(w, a, EAVE - 1.6, 0.6, 0, Math.PI, 0.03, TRIM, 12); wallFan(w, a, EAVE - 1.6, 0.5, 0, Math.PI, 0.05, GLASS, 12); }
    });
    wall(N.u0, N.v0, N.u0, N.v1, -1, 0, EAVE);
    // the low west part
    const W2 = WEST;
    wall(W2.u0, W2.v1, W2.u1, W2.v1, 0, 1, WEST_EAVE, (w) => arched(w, w.len / 2, 1.4, 1, 1.8));
    wall(W2.u1, W2.v0, W2.u0, W2.v0, 0, -1, WEST_EAVE, (w) => arched(w, w.len / 2, 1.4, 1, 1.8));
    wall(W2.u0, W2.v0, W2.u0, W2.v1, -1, 0, WEST_EAVE);
    // the roofs: a gable over the nave, a lower one over the west part
    const roof = (b: Box, eave: number, rise: number, open: [boolean, boolean], alongU: boolean) => {
        const cu = (b.u0 + b.u1) / 2, cv = (b.v0 + b.v1) / 2, [x, , z] = f.P(cu, cv, 0);
        const len = alongU ? b.u1 - b.u0 : b.v1 - b.v0, W = (alongU ? b.v1 - b.v0 : b.u1 - b.u0) / 2;
        addGable(m, { cx: x, cz: z, angle: alongU ? CHURCH.angle : CHURCH.angle + Math.PI / 2, u0: -len / 2, u1: len / 2, W, h: rise, open }, y + eave,
            { roof: ROOF, wall: RENDER, trim: TRIM, gutter: null, over: 0.4, gableOver: 0.2 });
    };
    roof(N, EAVE, RISE, [true, true], true);
    roof(W2, WEST_EAVE, WEST_RISE, [true, false], false);
    return m;
}

/** What is solid of it all, the tower too. */
function collider(y: number) {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, EAVE + RISE / 2], [WEST, WEST_EAVE + WEST_RISE / 2], [TOWER, TOWER_TOP + 6]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, LOW, top, c);
    return m.trimesh();
}

export function build(_c: SiteContext): SiteMade {
    const geo = church(BASE).geometry(), mat = createBuildingMaterial(), object = new Mesh(geo, mat);
    object.castShadow = object.receiveShadow = true;
    return { object, collider: collider(BASE), dispose() { geo.dispose(); mat.dispose(); } };
}
