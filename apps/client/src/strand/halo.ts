// The light the portal in the wood stands in (a player's wish: it came up out of the ground right before one, and one walked past it):
// a soft glow round the arch and on the grass before it, seen between the trees from where the portal shows, breathing with its pulse
// (hum.ts). Two flat pictures that shine and no lamp: a lamp that comes and goes makes every shader anew.
import { AdditiveBlending, DataTexture, DoubleSide, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RGBAFormat, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

const N = 64, WIDE = 9, MID = 1.7;
/** Light that thins out from the middle: gold within, the sea's green blue outside, as the light in the sky over it (glow.ts).
 *  `air`: gone at the ground, so that it doesn't end there in a line. */
function soft(air: boolean): DataTexture {
    const px = new Uint8Array(N * N * 4), inner = [255, 224, 160], outer = [60, 214, 200];
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
        const r = Math.min(1, Math.hypot(i - (N - 1) / 2, j - (N - 1) / 2) / (N / 2 - 1)), up = Math.max(0, Math.min(1, (MID + (j / (N - 1) - 0.5) * WIDE) / 1.6)), k = (1 - r) ** 1.5 * (air ? up : 1), m = Math.min(1, r * 2.2);
        for (let c = 0; c < 3; c++) px[o + c] = Math.round((inner[c]! + (outer[c]! - inner[c]!) * m) * k);
        px[o + 3] = 255;
    }
    const t = new DataTexture(px, N, N, RGBAFormat);
    t.colorSpace = SRGBColorSpace;
    t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
    return t;
}

export type Halo = { object: Group; set(k: number): void; dispose(): void };

/** Its foot at the group's origin. `set`: 0 dark .. 1. */
export function makeHalo(): Halo {
    const high = soft(true), low = soft(false), look = { blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false };
    const air = new SpriteMaterial({ ...look, map: high }), grass = new MeshBasicMaterial({ ...look, map: low, side: DoubleSide }), geo = new PlaneGeometry(11, 11).rotateX(-Math.PI / 2);
    const object = new Group(), round = new Sprite(air), under = new Mesh(geo, grass);
    round.scale.set(WIDE, WIDE, 1); round.position.y = MID; round.renderOrder = 1;
    under.position.y = 0.12; under.renderOrder = 1;
    object.add(round, under);
    return {
        object,
        set(k) { object.visible = k > 0.004; air.color.setScalar(k); grass.color.setScalar(0.6 * k); },
        dispose() { high.dispose(); low.dispose(); air.dispose(); grass.dispose(); geo.dispose(); },
    };
}
