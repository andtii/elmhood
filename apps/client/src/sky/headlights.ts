// Headlights: the light a vehicle throws on the road ahead (a soft additive patch lying on it, in
// the vehicle's own frame: -z forward, y up from the road) and the glare of lamps that face you.
// No light sources: a patch costs the pixels it covers.
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, MeshBasicMaterial, Points, PointsMaterial, type BufferAttribute, type Matrix4 } from 'three';
import { glowIn, hazy, inFog } from './lamps.ts';

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (g) draw(g);
    return new CanvasTexture(c);
}

/** Two lobes spreading out from the bumper (v = 0 at the car), fading into the dark. */
const beamTexture = () => canvas(64, 128, (g) => {
    for (const x of [22, 42]) {
        g.save();
        g.translate(x, 96); g.scale(1, 3);
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 26);
        r.addColorStop(0, 'rgba(255,240,208,0.75)'); r.addColorStop(0.45, 'rgba(255,236,200,0.28)'); r.addColorStop(1, 'rgba(255,232,190,0)');
        g.fillStyle = r; g.fillRect(-64, -34, 128, 68);
        g.restore();
    }
    // nothing at the edges, so the patch has none
    g.globalCompositeOperation = 'destination-in';
    const f = g.createLinearGradient(0, 0, 0, 128);
    f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.5, 'rgba(0,0,0,0.8)'); f.addColorStop(0.9, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, 64, 128);
});

/** What falls out through a row of windows on the ground beside them: warm, strongest close to, paler between one window and the next (u along, v = 0 at the wall). */
const windowTexture = () => canvas(128, 64, (g) => {
    for (const x of [16, 48, 80, 112]) {
        g.save();
        g.translate(x, 60); g.scale(1, 2.6);
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 23);
        r.addColorStop(0, 'rgba(255,214,150,0.8)'); r.addColorStop(0.5, 'rgba(255,208,140,0.36)'); r.addColorStop(1, 'rgba(255,200,130,0)');
        g.fillStyle = r; g.fillRect(-64, -30, 128, 60);
        g.restore();
    }
    g.globalCompositeOperation = 'destination-in';
    const f = g.createLinearGradient(0, 0, 128, 0);
    f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.1, 'rgba(0,0,0,1)'); f.addColorStop(0.9, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(0, 0, 128, 64);
});

let mat: MeshBasicMaterial | null = null, windows: MeshBasicMaterial | null = null;
/** A picture of light laid on what is there, `[factor, units]` drawn forward; its opacity is its strength. */
export const lightOnGround = (map: CanvasTexture, [factor, units]: readonly [number, number]) => new MeshBasicMaterial({
    map, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: units,
});
/** Shared by every beam; its opacity follows the night (`setBeams`). */
export function beamMaterial(): MeshBasicMaterial {
    return mat ??= lightOnGround(beamTexture(), [-3, -12]);
}
/** The same for the light from windows (trains/glow.ts, buses/glow.ts); drawn less far forward, or what lies beyond a train shows on its lower edge. */
export const windowLight = (): MeshBasicMaterial => (windows ??= lightOnGround(windowTexture(), [-1, -3]));

/** A patch of the light from windows is so long and reaches so far out (m). */
export const PIECE = 6.4, REACH = 3.4;
/** One, lying on y = 0 along x, its near edge at z = 0. */
export function windowPatch(): BufferGeometry {
    const g = new BufferGeometry(), h = PIECE / 2;
    g.setAttribute('position', new Float32BufferAttribute([-h, 0, 0, h, 0, 0, h, 0, REACH, -h, 0, REACH], 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    return g;
}

/** The patch on the road in front of a vehicle whose nose is at z = -nose: 12 m long, widening. */
export function beamGeometry(nose: number): BufferGeometry {
    const g = new BufferGeometry();
    const z0 = -nose - 0.3, z1 = z0 - 12, y = 0.07;
    g.setAttribute('position', new Float32BufferAttribute([-1.6, y, z0, 1.6, y, z0, 3.2, y, z1, -3.2, y, z1], 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
}

/** The light on the ground before cars with their lamps on, and people with a flashlight (flashlight/): one quad each. */
export class Beams {
    readonly mesh: InstancedMesh;
    private n = 0;
    constructor(private geo: BufferGeometry, private cap: number, material = beamMaterial()) {
        this.mesh = new InstancedMesh(geo, material, cap);
        this.mesh.frustumCulled = false;
        this.mesh.count = 0;
    }
    /** `light`: its colour, when they aren't all alike. */
    push(m: Matrix4, light?: Color) { if (this.n < this.cap) { if (light) this.mesh.setColorAt(this.n, light); this.mesh.setMatrixAt(this.n++, m); } }
    flush() {
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
        this.n = 0;
    }
    dispose() { this.mesh.dispose(); this.geo.dispose(); }
}

/** Whether a lamp at (x, z) facing `yaw` (-z is forward) points our way, seen from (cx, cz): then it glares. */
export function pointsAt(x: number, z: number, yaw: number, cx: number, cz: number): boolean {
    const ax = cx - x, az = cz - z;
    return -Math.sin(yaw) * ax - Math.cos(yaw) * az > 0.35 * Math.hypot(ax, az);
}

/** Are vehicles' lights on? They go on a little before the street lamps, and in rain, snow and fog. */
export const lightsOn = (night: number, grey: number, falling: number) => night > 0.04 || (grey > 0.3 && falling > 0.1);

export function setBeams(night: number) {
    if (mat) mat.opacity = 0.75 * night;
    if (windows) windows.opacity = 1.0 * night;
}

/** A headlamp's glare, a tail lamp's, and one's that brakes: the picture of it is a headlamp's, so red ones are strong in red alone. */
const WHITE = new Color(1, 1, 1);
export const TAIL_GLARE = new Color(0.5, 0.02, 0.012), BRAKE_GLARE = new Color(2.6, 0.16, 0.08);
/** How wide the glare is on a clear night (m). */
const GLARE = 1.5;

/** The glare of lamps seen from where they shine, headlamps and tail lamps: one draw call of points, filled every frame. */
export class Glare {
    private static readonly MAX = 256;
    readonly points: Points;
    private pos: BufferAttribute;
    private colour: BufferAttribute;
    private mat: PointsMaterial;
    private n = 0;
    constructor() {
        const g = new BufferGeometry();
        this.pos = new Float32BufferAttribute(new Float32Array(Glare.MAX * 3), 3);
        this.pos.setUsage(DynamicDrawUsage);
        this.colour = new Float32BufferAttribute(new Float32Array(Glare.MAX * 3), 3);
        this.colour.setUsage(DynamicDrawUsage);
        g.setAttribute('position', this.pos); g.setAttribute('color', this.colour);
        g.setDrawRange(0, 0);
        this.mat = inFog(new PointsMaterial({
            map: canvas(64, 64, (c) => {
                const r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
                r.addColorStop(0, 'rgba(255,252,240,1)'); r.addColorStop(0.1, 'rgba(255,246,220,0.7)'); r.addColorStop(0.35, 'rgba(255,240,210,0.15)'); r.addColorStop(1, 'rgba(255,240,210,0)');
                c.fillStyle = r; c.fillRect(0, 0, 64, 64);
            }),
            size: GLARE, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
        }), GLARE);
        this.points = new Points(g, this.mat);
        this.points.frustumCulled = false;
        this.points.renderOrder = 6;
        this.points.name = 'headlight-glare';
    }
    /** A lamp at (x, y, z), a white one if no `light` is given. */
    add(x: number, y: number, z: number, light: Color = WHITE) {
        if (this.n >= Glare.MAX) return;
        this.colour.setXYZ(this.n, light.r, light.g, light.b);
        this.pos.setXYZ(this.n++, x, y, z);
    }
    flush(night: number) {
        const { size, strong } = glowIn(hazy.value * night);
        this.mat.size = GLARE * size;
        this.mat.opacity = (0.2 + 0.6 * night) * strong;
        this.points.geometry.setDrawRange(0, this.n);
        this.points.visible = this.n > 0;
        if (this.n) this.pos.needsUpdate = this.colour.needsUpdate = true;
        this.n = 0;
    }
    dispose() { this.points.geometry.dispose(); this.mat.map?.dispose(); this.mat.dispose(); }
}
