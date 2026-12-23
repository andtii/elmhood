// Where things that move meet the ground: a soft dark patch under each car, person and animal near the
// player, as little daylight reaches there. The sun's own shadow lies on top; in shade and under a grey
// sky the patch is all that says that they stand on the ground. One draw call for them all: whoever draws
// something pushes its patch each frame (`standsAt`, `underCar`), Contacts.tsx sends them.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, UniformsLib, UniformsUtils, type Object3D } from 'three';
import { LITE } from '../device.ts';
import { mayBeInView } from './asSeen.ts';
import { MOST_STILL, stillPatches } from './stillPatches.ts';

/** How many there is room for; the first that come have them (whoever pushes goes by its own reach). */
const MOST = 160 + MOST_STILL;
/** How dark in the middle: under somebody's feet, and under a car, where hardly any daylight comes in. */
export const UNDER_FEET = 0.5, UNDER_CAR = 0.75;
/** How far (m) past the thing the patch has faded out. */
export const FADE = 0.35;
/** They fade out over the last third of this far from the player (m): cars', and people's and animals'. */
export const CONTACT_FAR = LITE ? 45 : 60, SMALL_FAR = LITE ? 22 : 30;

/** ?contact=off leaves them out, for comparing and pricing. */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('contact') === 'off';

/** How much of a patch there is so far (m) from the player, for one seen out to `far`. */
export const contactAt = (d: number, far: number) => Math.min(1, Math.max(0, (far - d) * 3 / far));

const material = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: UniformsUtils.clone(UniformsLib.fog),
    // (iHalf: half its width and length with the fade, and how dark)
    vertexShader: /* glsl */ `
attribute vec3 iHalf;
varying vec2 vAt;
flat varying vec3 vHalf;
#include <common>
#include <fog_pars_vertex>
void main() {
    vHalf = iHalf;
    vAt = position.xz * iHalf.xy;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4( vAt.x, 0.0, vAt.y, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
varying vec2 vAt;
flat varying vec3 vHalf;
#include <common>
#include <fog_pars_fragment>
void main() {
    // how far in from the patch's edge, round at its corners
    float r = min( vHalf.x, vHalf.y );
    vec2 q = abs( vAt ) - vHalf.xy + r;
    float in01 = 1.0 - length( max( q, 0.0 ) ) / r;
    gl_FragColor = vec4( 0.0033, 0.0048, 0.007, vHalf.z * smoothstep( 0.0, min( 1.0, ${(FADE * 2).toFixed(2)} / r ), in01 ) );
    #include <colorspace_fragment>
    #ifdef USE_FOG
    gl_FragColor.a *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
    #endif
}`,
});

/** Whether `o` and all it hangs on is visible, in the same scene as `mesh`: not a figure in a game's own room, a lobby or the wardrobe. */
export function shownIn(o: Object3D, mesh: Object3D): boolean {
    let top = o, town = mesh;
    for (;;) { if (!top.visible) return false; if (!top.parent) break; top = top.parent; }
    while (town.parent) town = town.parent;
    return top === town;
}

export class Contacts {
    readonly mesh: InstancedMesh;
    private half: InstancedBufferAttribute;
    private n = 0;
    /** what has been pushed since the last flush: apart from what is drawn, as some push after it (the player), and theirs are the next picture's */
    private readonly at = new Float32Array(MOST * 16);
    private readonly sizes = new Float32Array(MOST * 3);
    /** whose each is, where that may be hidden after it was pushed */
    private readonly whose: (Object3D | null)[] = new Array(MOST).fill(null);
    constructor() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute('iHalf', this.half = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage));
        const m = this.mesh = new InstancedMesh(g, material, MOST);
        m.instanceMatrix.setUsage(DynamicDrawUsage);
        m.name = 'contact';
        m.frustumCulled = false;
        m.count = 0;
        m.visible = false;
    }
    /** Something `wide` and `long` (m, half of each) standing at `m`, facing −z there; `dark` in the middle. `whose`: none is
     *  drawn if that is hidden by the time the picture is (one's own figure, when a camera has come too near) or in another scene.
     *  `fade`: how far past it the patch goes, less for something small. */
    push(m: Matrix4, wide: number, long: number, dark: number, whose: Object3D | null = null, fade = FADE) {
        const e = m.elements;
        if (OFF || this.n >= MOST || dark < 0.01 || !mayBeInView(e[12]!, e[13]!, e[14]!, wide + long)) return;
        const { at, sizes } = this, o = this.n * 16, h = this.n * 3;
        for (let k = 0; k < 16; k++) at[o + k] = e[k]!;
        // (a little up along its own upright, clear of the ground's small steps)
        for (let k = 0; k < 3; k++) at[o + 12 + k]! += e[4 + k]! * 0.03;
        this.whose[this.n] = whose;
        sizes[h] = wide + fade; sizes[h + 1] = long + fade; sizes[h + 2] = dark;
        this.n++;
    }
    flush() {
        const { at, sizes } = this;
        for (let i = this.n - 1; i >= 0; i--) {
            const w = this.whose[i]!;
            this.whose[i] = null;
            if (!w || shownIn(w, this.mesh)) continue;
            // the last one in its place
            const last = --this.n;
            for (let k = 0; k < 16; k++) at[i * 16 + k] = at[last * 16 + k]!;
            for (let k = 0; k < 3; k++) sizes[i * 3 + k] = sizes[last * 3 + k]!;
        }
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        for (let k = 0; k < this.n * 16; k++) this.mesh.instanceMatrix.array[k] = at[k]!;
        for (let k = 0; k < this.n * 3; k++) this.half.array[k] = sizes[k]!;
        if (this.n) for (const a of [this.mesh.instanceMatrix, this.half]) {
            a.clearUpdateRanges();
            a.addUpdateRange(0, this.n * a.itemSize);
            a.needsUpdate = true;
        }
        this.n = 0;
    }
    dispose() { this.mesh.dispose(); this.mesh.geometry.dispose(); }
}

/** The town's, drawn by Contacts.tsx: to push to every frame. */
export const contacts = new Contacts();

const upright = new Matrix4();
/** Something standing upright at (x, y, z), turned `yaw`. */
export function standsAt(x: number, y: number, z: number, yaw: number, wide: number, long: number, dark: number, fade = FADE) {
    if (dark > 0.01) contacts.push(upright.makeRotationY(yaw).setPosition(x, y, z), wide, long, dark, null, fade);
}
/** What stands still near the player at (x, z) (stillPatches.ts): when all that moves has pushed its own. */
export function stillStands(x: number, z: number) {
    for (const p of stillPatches.near(x, z, SMALL_FAR)) standsAt(p.x, p.y, p.z, p.yaw, p.wide, p.long, p.dark * contactAt(Math.hypot(p.x - x, p.z - z), SMALL_FAR), p.fade);
}
/** A car or a bus with its wheels on the ground at `m`, so far (m) from the player; `whose`: what it is drawn in (vehicles/fleet.ts `under`, which all vehicles go by). */
export function underCar(m: Matrix4, size: { width: number; len: number }, d: number, whose: Object3D) {
    contacts.push(m, size.width / 2 - 0.12, size.len / 2 - 0.12, UNDER_CAR * contactAt(d, CONTACT_FAR), whose);
}
