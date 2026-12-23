// What kommunhuset's two rooms have in common, the lobby (lobby.ts) and Historiken (historiken.ts): the grey tiled
// floor, white walls, the panelled ceiling with round lamps, the windows' frames, palms in white pots. The light is
// the lamps' own, worked out once per vertex (the sky's would come blue and through the walls): no light source and
// no shadow map, and an unlit material. By day the rooms are paler and brighter (hall/daylit.ts).
import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import {
    bakeLamps, cylinder, disc, frameBox, LocalFrame, MeshBuilder, placeChance, radiator, roomTiles, shadeCorners, sheet, type RoomBox, type RoomHole, type RoomLamp, type SignSheet, type V3,
} from '@elmhood/town-kit';
import { daylit } from '../../../../../apps/client/src/hall/daylit.ts';
import { ROOM } from './hall.ts';

export const LOOK = { plaster: new Color('#f4f2ec'), skirting: new Color('#2b2d33'), trim: new Color('#f7f6f2') };
const C = {
    floor: new Color('#8a9099'), seam: new Color('#6f757e'), ceiling: new Color('#f7f6f3'), grid: new Color('#c4c1ba'), light: new Color('#fff8e8'),
    pot: new Color('#f4f4f2'), soil: new Color('#23252a'), leaf: new Color('#4a8f50'), leaf2: new Color('#5fa565'), heater: new Color('#f0efeb'), groove: new Color('#c6c6c2'), glass: new Color('#ffffff'),
};
export type Stand = NonNullable<RoomBox['stands']>[number];
/** What stands w × d round (x, z). */
export const standAt = (x: number, z: number, w: number, d = w): Stand => ({ u0: x - w / 2, u1: x + w / 2, v0: z - d / 2, v1: z + d / 2 });

/** A room being built: x ±hw, z ±ROOM.hd in the frame r, its floor at ROOM.floor. */
export class Room {
    readonly m = new MeshBuilder();
    private readonly lights = new MeshBuilder();
    private readonly glass = new MeshBuilder();
    private readonly box: RoomBox;
    constructor(readonly r: LocalFrame, readonly hw: number, private readonly lamps: readonly (readonly [number, number])[], stands: readonly Stand[]) {
        this.box = { u0: -hw, u1: hw, v0: -ROOM.hd, v1: ROOM.hd, y0: ROOM.floor, y1: ROOM.floor + ROOM.height, stands };
    }

    /** The floor, the ceiling and its lamps. */
    shell() {
        const { m, r, box } = this, c = new Color(), y1 = box.y1 - 0.012;
        roomTiles(m, r, box, { size: 0.75, colour: (_i, _j, u, v) => c.copy(C.floor).multiplyScalar(0.965 + 0.07 * placeChance(u, v, 3)), joint: { colour: C.seam, width: 0.012 } });
        roomTiles(m, r, box, { size: 0.6, colour: () => C.ceiling, joint: { colour: C.grid, width: 0.02 }, ceiling: true });
        for (const [x, z] of this.lamps) {
            const P = (k: number, i: number): V3 => r.P(x + k * Math.cos((i / 16) * 2 * Math.PI), z + k * Math.sin((i / 16) * 2 * Math.PI), y1);
            for (let i = 0; i < 16; i++) {
                this.lights.tri(r.P(x, z, y1), P(0.17, i), P(0.17, i + 1), C.light, [0, -1, 0]);
                m.quad(P(0.17, i), P(0.17, i + 1), P(0.2, i + 1), P(0.2, i), C.groove, [0, -1, 0]);
            }
        }
    }

    /** The frame and the glass of an opening, `back` metres into the wall: s is the wall's own frame (x along it from
     *  the opening's middle, z into it). */
    window(s: LocalFrame, w: number, h: Pick<RoomHole, 'y0' | 'y1'>, back: number, col: Color, uprights: readonly number[] = [], bar?: number) {
        const a = w / 2, { y0, y1 } = h;
        const fr = (p0: number, p1: number, q0: number, q1: number) => frameBox(this.m, s, p0, p1, back - 0.04, back, q0, q1, col);
        fr(-a, -a + 0.07, y0, y1); fr(a - 0.07, a, y0, y1); fr(-a, a, y0, y0 + 0.07); fr(-a, a, y1 - 0.07, y1);
        for (const d of uprights) fr(d - 0.03, d + 0.03, y0, y1);
        if (bar) fr(-a, a, bar - 0.025, bar + 0.025);
        this.glass.quad(s.P(-a, back, y0), s.P(a, back, y0), s.P(a, back, y1), s.P(-a, back, y1), C.glass, s.N(0, -1, 0));
    }

    /** A radiator under a window in the front wall. */
    heater(x: number, len = 1.2) { radiator(this.m, this.r, x, ROOM.hd - 0.02, [0, -1], ROOM.floor, len, 0.45, C.heater, C.groove); }

    /** The floor in a doorway. */
    threshold(xa: number, xb: number, za: number, zb: number) {
        sheet(this.m, this.r.P(xa, za, ROOM.floor + 0.004), this.r.N(xb - xa, 0, 0), this.r.N(0, zb - za, 0), C.floor, [0, 1, 0]);
    }

    /** A palm: each leaf bends out from the pot in three pieces, both sides of it drawn, and stays inside the walls. */
    palm(x: number, z: number, h: number, leaves: number, reach: number) {
        const { m, r, hw } = this, y = (k: number) => ROOM.floor + k, within = (a: number, half: number) => Math.max(-half + 0.03, Math.min(half - 0.03, a));
        cylinder(m, r, x, z, 0.2, y(0), y(0.34), 0, 2 * Math.PI, C.pot, 12);
        disc(m, r, x, z, 0.18, y(0.33), 0, 2 * Math.PI, C.soil, 12);
        for (let i = 0; i < leaves; i++) {
            const t = i * 2.4, lean = 0.1 + (i % 6) * 0.11, len = h * (0.75 + (i % 4) * 0.08), c = Math.cos(t), s = Math.sin(t), col = i % 3 ? C.leaf : C.leaf2;
            const p = (k: number, side: number): V3 => {
                const out = Math.min(reach, len * lean * k * (0.5 + k)), wd = side * 0.05 * Math.sin(Math.PI * Math.min(0.96, 0.12 + k * 0.84));
                return r.P(within(x + out * c - wd * s, hw), within(z + out * s + wd * c, ROOM.hd), y(0.33 + len * k * (1 - 0.25 * lean * k)));
            };
            for (let k = 0; k < 3; k++) for (const up of [1, -1]) m.quad(p(k / 3, -1), p(k / 3, 1), p((k + 1) / 3, 1), p((k + 1) / 3, -1), col, r.N(-c * up, -s * up, 0.4 * up));
        }
    }

    /** Lights it and makes its meshes, in parts of a few ms (world/steps.ts); `also`: what else is freed with it. */
    *finish(name: string, signs: SignSheet, also: readonly { mesh: Mesh; dispose(): void }[] = []) {
        const { r, box } = this, lit = yield* this.m.geometryParts();
        const lamps: RoomLamp[] = this.lamps.map(([x, z]) => ({ at: r.P(x, z, box.y1 - 0.35), reach: 5.2, light: [0.62, 0.58, 0.5] }));
        bakeLamps(lit, lamps, [0.6, 0.595, 0.585]);
        yield;
        shadeCorners(lit, r, box);
        const geos = [lit, this.lights.geometry(), this.glass.geometry()] as const, flat = { vertexColors: true, toneMapped: false };
        const mats = [
            new MeshBasicMaterial(flat), new MeshBasicMaterial(flat),
            new MeshStandardMaterial({ color: '#cfe3ea', roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }),
        ] as const;
        const group = new Group(), room = new Mesh(lit, mats[0]), signMesh = signs.build();
        group.name = name;
        daylit(room, 'white');
        group.add(room, new Mesh(geos[1], mats[1]), new Mesh(geos[2], mats[2]), ...also.map((a) => a.mesh));
        if (signMesh) { signMesh.receiveShadow = false; group.add(signMesh); }
        return { group, dispose() { for (const d of [...geos, ...mats, signs, ...also]) d.dispose(); } };
    }
}
