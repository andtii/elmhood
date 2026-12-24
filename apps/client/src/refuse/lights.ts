// What the refuse truck's lamps throw round it in the dark: the glow of the amber ones on its roof, one side and then the other, a faint amber
// patch on the road under the side that is lit, and, when it stands and works, a lamp over the hopper. No light sources, and nothing by day.
// The lightest picture (phones) has the glow alone.
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial } from 'three';
import { TRUCK, TRUCK_WIDTH } from '@elmhood/protocol';
import { haloTexture, inFog } from '../sky/lamps.ts';
import { lightOnGround } from '../sky/headlights.ts';
import { BEACONS, HOPPER } from './model.ts';

/** One side's lamps are lit so long, then the other's (ms). Slow: no more than two changes a second. */
export const TURN = 600;
/** The side whose lamps are lit at `t`: 0 left, 1 right. */
export const sideAt = (t: number) => Math.floor(t / TURN) % 2;

type V3 = readonly [number, number, number];
/** Flat pieces with the whole of the picture on each: corners round it. */
function pieces(quads: readonly (readonly [V3, V3, V3, V3])[]): BufferGeometry {
    const g = new BufferGeometry(), pos = quads.flatMap((q) => q.flatMap((p) => [...p])), idx = quads.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((i) => i + k * 4));
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(quads.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex(idx);
    return g;
}
/** How wide the glow of a lamp is (m). */
const GLOW = 3;

export class TruckLights {
    readonly root = new Group();
    private readonly glow: Points; private readonly glowMat: PointsMaterial;
    private readonly road?: Mesh<BufferGeometry, MeshBasicMaterial>; private readonly work?: Mesh<BufferGeometry, MeshBasicMaterial>;

    constructor(plain: boolean) {
        const map = haloTexture();
        // (the left side's first, then the right's)
        const at = [-1, 1].flatMap((s) => BEACONS.flatMap(([x, y, z]) => [s * x, y + 0.1, z]));
        this.glowMat = inFog(new PointsMaterial({ map, color: '#ffa030', size: GLOW, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), GLOW);
        this.glow = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)), this.glowMat);
        this.glow.renderOrder = 6;
        this.root.add(this.glow);
        if (plain) return;
        // (a little over the road, so a kerb doesn't cut it off)
        const w = TRUCK_WIDTH / 2, R = TRUCK / 2, y = 0.14, flat = (x0: number, x1: number, z0: number, z1: number, h: number) => [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]] as const;
        const patch = (geo: BufferGeometry, color: string) => { const m = new Mesh(geo, lightOnGround(map, [-3, -12])); m.material.color.set(color); m.material.side = 2; this.root.add(m); return m; };
        this.road = patch(pieces([-1, 1].map((s) => flat(s * w - 3.2, s * w + 3.2, -R - 1.5, R + 1.5, y))), '#ff8a1c');
        const { half: h, lo, hi, front, back } = HOPPER;
        this.work = patch(pieces([
            flat(-h, h, front, back + 0.5, lo + 0.11),
            [[-h, lo, front + 0.02], [h, lo, front + 0.02], [h, hi + 0.3, front + 0.02], [-h, hi + 0.3, front + 0.02]],
            flat(-2.4, 2.4, R - 0.6, R + 3.4, y),
        ]), '#fff0d4');
    }
    /** At `t`, `night` as dark as it is (0..1), `on`: its lamps are lit; `works`: it stands and empties a bin. */
    show(t: number, night: number, on: boolean, works: boolean) {
        const lit = on && night > 0.02, s = sideAt(t);
        this.glow.visible = lit;
        this.glow.geometry.setDrawRange(s * BEACONS.length, BEACONS.length);
        this.glowMat.opacity = 0.85 * night;
        if (this.road) { this.road.visible = lit; this.road.geometry.setDrawRange(s * 6, 6); this.road.material.opacity = 0.3 * night; }
        if (this.work) { this.work.visible = lit && works; this.work.material.opacity = 0.95 * night; }
    }
    hide() { this.glow.visible = false; if (this.road) this.road.visible = false; if (this.work) this.work.visible = false; }
    dispose() { this.glow.geometry.dispose(); this.glowMat.map?.dispose(); this.glowMat.dispose(); for (const m of [this.road, this.work]) { m?.geometry.dispose(); m?.material.dispose(); } }
}
