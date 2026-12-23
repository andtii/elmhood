// Vehicles' lamps in a wet road at night: under each a streak of its light, lying on the road towards whoever looks, as wet asphalt draws a
// lamp out (the street lamps have theirs in worldShading.ts). One draw call for all of them, and none when it is dry or light.
import { AdditiveBlending, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3, type Vector3Like } from 'three';

/** Room for so many, for lamps so near the eye (m). */
const MOST = 128;
export const STREAK_FAR = 90;
/** A headlamp's light, a tail lamp's and a braking one's. */
export const WHITE_LAMP = new Color(1, 0.9, 0.68), RED_LAMP = new Color(0.55, 0.02, 0.012), BRAKE_LAMP = new Color(1.1, 0.04, 0.02);

const foot = new Vector3(), way = new Vector3(), up = new Vector3(), side = new Vector3();
/**
 * The streak of a lamp `high` over a road whose upright is `n`, for an eye: as a matrix for a strip from z = 0 to 1, 1 wide. It lies round
 * where a mirror would show the lamp, from near its foot. False when there is none: the eye is on the road, or right by the lamp.
 */
export function streakOf(lamp: Vector3Like, high: number, n: Vector3Like, eye: Vector3Like, out: Matrix4): boolean {
    up.copy(n); foot.copy(lamp).addScaledVector(up, -high);
    way.copy(eye).sub(foot);
    const above = way.dot(up), far = way.addScaledVector(up, -above).length();
    if (above < 0.2 || far < 2 || far > STREAK_FAR) return false;
    way.divideScalar(far);
    const mirror = far * high / (high + above), from = mirror * 0.2, to = Math.min(far * 0.85, mirror * 2.3), wide = 0.4 + 0.012 * far;
    side.crossVectors(up, way).multiplyScalar(wide);
    foot.addScaledVector(up, 0.05).addScaledVector(way, from);
    out.makeBasis(side, up, way.multiplyScalar(to - from)).setPosition(foot);
    return true;
}

/** Bright in the middle, gone at all edges, and broken up along it as the road is rough (v: from the lamp towards the eye). */
function picture() {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const g = c.getContext('2d');
    if (g) {
        for (let y = 0; y < 128; y++) {
            const v = 1 - y / 127, along = Math.min(1, v * 5) * (1 - v) ** 1.3 * (0.82 + 0.18 * Math.sin(y * 0.7 + 2 * Math.sin(y * 0.37)));
            const l = g.createLinearGradient(0, 0, 32, 0);
            l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.32, `rgba(255,255,255,${0.22 * along})`); l.addColorStop(0.5, `rgba(255,255,255,${along})`); l.addColorStop(0.68, `rgba(255,255,255,${0.22 * along})`); l.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = l; g.fillRect(0, y, 32, 1);
        }
    }
    return new CanvasTexture(c);
}

export class Streaks {
    readonly mesh: InstancedMesh;
    private readonly mat = new MeshBasicMaterial({ map: picture(), transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });
    private n = 0;
    private readonly at = new Matrix4();
    /** how much there is of them now (0: nothing is added) */
    strength = 0;
    constructor() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1], 3));
        g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        g.setIndex([0, 2, 1, 0, 3, 2]);
        const m = this.mesh = new InstancedMesh(g, this.mat, MOST);
        m.instanceColor = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
        m.name = 'wet-lamps';
        m.frustumCulled = false;
        m.count = 0;
        m.visible = false;
    }
    /** So dark (0..1), the road so wet and so much snow on it. */
    now(night: number, wet: number, snow: number) { this.strength = night < 0.05 ? 0 : night * Math.min(1, Math.max(0, wet - 0.25) / 0.5) * (1 - Math.min(1, Math.max(0, (snow - 0.3) / 0.35))); }
    lamp(lamp: Vector3Like, high: number, n: Vector3Like, eye: Vector3Like, light: Color) {
        if (this.strength < 0.02 || this.n >= MOST || !streakOf(lamp, high, n, eye, this.at)) return;
        this.mesh.setMatrixAt(this.n, this.at);
        this.mesh.setColorAt(this.n++, light);
    }
    flush() {
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        this.mat.opacity = this.strength;
        if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; }
        this.n = 0;
    }
}

const lampAt = new Vector3(), road = new Vector3();
/** Both lamps at one end of a vehicle at `m` (−z ahead), `x` out to each side, `y` up and `z` along, if that end looks our way. */
export function mirrored(s: Streaks, m: Matrix4, x: number, y: number, z: number, eye: Vector3Like, light: Color) {
    if (s.strength < 0.02) return;
    const e = m.elements, k = Math.sign(z);
    // (which way that end looks, against the way to the eye)
    if (k * (e[8]! * (eye.x - e[12]!) + e[10]! * (eye.z - e[14]!)) < 0.3 * Math.hypot(eye.x - e[12]!, eye.z - e[14]!)) return;
    road.set(e[4]!, e[5]!, e[6]!);
    for (const sx of [-1, 1]) s.lamp(lampAt.set(sx * x, y, z).applyMatrix4(m), y, road, eye, light);
}

/** The town's: the cars and the buses add to it, vehicles/WetLamps.tsx draws it. */
let made: Streaks | null = null;
export const streaks = () => made ??= new Streaks();
