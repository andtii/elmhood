// Three strips per hull in one draw: port and starboard crests following
// the actual course, and the broken trail between them. The drops by the
// bow share the same buffers. Positions are in world metres.
import { type Camera, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial } from 'three';
import { WAVE_PERIOD } from '../world/water/waves.ts';
import { WATER_ORDER } from '../world/water/material.ts';
import { LIFETIME, registerTrail, section, spread, sprayHeight, wakeAt, type Section, type Source } from '../world/water/wash.ts';
import { half, type HullSize } from './hull.ts';

const ROWS = 72, BOW = 21, WIDTH = 9, DROPS = 56;
const STATIONS = ROWS + BOW, STRIP = STATIONS * WIDTH, VERTICES = STRIP * 3 + DROPS * 3;

/** What it is drawn with: lit by the scene, so it doesn't glow at night. */
export function wakeMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.forceSinglePass = true;
    m.defines = { NO_WEATHER: '' };
    return m;
}

const dynamic = (n: number) => new BufferAttribute(new Float32Array(VERTICES * n), n).setUsage(DynamicDrawUsage);
type Passage = (secondsAgo: number) => Source;

export class Wake {
    readonly mesh: Mesh;
    private pos = dynamic(3);
    private colour = dynamic(4);
    private normal = dynamic(3);
    private bow = section();
    private skip = false;
    readonly rows = Array.from({ length: ROWS }, section);
    active = false;
    private release: () => void;

    constructor(material: MeshStandardMaterial, private hull: HullSize, readonly level: number, private tow = 0) {
        const g = new BufferGeometry(), indices: number[] = [];
        g.userData.keepVertices = true;
        g.setAttribute('position', this.pos);
        g.setAttribute('normal', this.normal);
        g.setAttribute('color', this.colour);
        for (let k = 0; k < 3; k++) {
            for (let r = k === 2 ? BOW : 0; r < STATIONS - 1; r++) {
                for (let j = 0; j < WIDTH - 1; j++) {
                    const a = STRIP * k + r * WIDTH + j;
                    indices.push(a, a + WIDTH, a + 1, a + 1, a + WIDTH, a + WIDTH + 1);
                }
            }
        }
        for (let i = STRIP * 3; i < VERTICES; i++) {
            indices.push(i);
            this.normal.setXYZ(i, 0, 1, 0);
        }
        g.setIndex(indices);
        this.mesh = new Mesh(g, material);
        this.mesh.name = 'wake';
        this.mesh.renderOrder = WATER_ORDER + 1;
        this.mesh.frustumCulled = false;
        this.mesh.visible = false;
        this.release = registerTrail(this);
    }

    dispose() {
        this.release();
        this.mesh.geometry.dispose();
    }

    hide() { this.active = this.mesh.visible = false; }

    draw(camera: Camera | null | undefined, now: number, boat: Source, past: Passage, skis?: Source) {
        if (!camera) { this.hide(); return; }
        // The hull can be behind us while we look down its wake. Check
        // the curved trail too, allowing for its spread and the bend.
        const m = camera.matrixWorld.elements;
        const x = m[12], z = m[14], y = (this.level - m[13]) * m[9];
        const dx = boat.x - x, dz = boat.z - z;
        if (dx * m[8] + dz * m[10] + y > this.hull.l + 2) {
            let behind = true;
            for (let i = 1; i <= 4; i++) {
                const age = LIFETIME * i / 4, q = past(age);
                if ((q.x - x) * m[8] + (q.z - z) * m[10] + y <= this.hull.l + 5 + age * 3) {
                    behind = false;
                    break;
                }
            }
            if (behind) { this.hide(); return; }
        }
        if (dx * dx + dz * dz > 120 ** 2 && this.mesh.visible && this.skip) {
            this.skip = false;
            return;
        }
        this.skip = true;
        this.update(now, boat, past, skis);
    }

    private update(now: number, boat: Source, past: Passage, skis?: Source) {
        const h = this.hull;
        let energy = 0;
        for (let i = 0; i < ROWS; i++) {
            const age = LIFETIME * (i / (ROWS - 1)) ** 1.5;
            const row = this.rows[i]!;
            spread(row, i ? past(age) : boat, h.w, h.l, age, this.tow);
            energy = Math.max(energy, row.height);
        }
        if (energy < 0.006) { this.hide(); return; }
        this.mesh.visible = this.active = true;
        const t = now % WAVE_PERIOD;
        for (let i = 0; i < BOW; i++) {
            const u = i / BOW, z = (2 * u - 1) * h.l, row = this.bow;
            spread(row, boat, half(h, z), z, 0);
            // The bow pushes a sheet outwards, then it folds back into the
            // shoulder of the stern wave. Meet the first aft row exactly.
            row.ridge += 0.48 * Math.sin(Math.PI * u) * (1.4 - u);
            row.width *= 0.55 + 0.45 * u;
            row.foam *= Math.min(1, u * 8);
            row.height *= Math.min(1, u * 8);
            this.drawRow(i, row, t);
        }
        for (let i = 0; i < ROWS; i++) this.drawRow(i + BOW, this.rows[i]!, t);
        this.drops(boat, t, skis);
        this.pos.needsUpdate = this.colour.needsUpdate = this.normal.needsUpdate = true;
    }

    // The lake mesh is flat. Only the wake has height. A crest has a darker
    // flank and a broken white lip. The prop wash mixes into a broader,
    // progressively thinner trail.
    private drawRow(i: number, row: Section, t: number) {
        const { x, z, s, c, ridge, width, height, foam } = row;
        for (let k = 0; k < (i < BOW ? 2 : 3); k++) {
            const side = k === 0 ? 1 : -1, centre = k === 2;
            const mid = centre ? 0 : side * ridge;
            const px = x + mid * c, pz = z - mid * s;
            const base = this.level + 0.015;
            // Each lip rolls over in short, staggered arcs. Keep the centre
            // of the load-bearing ridge in place for the skis and swimmers.
            const along = x * s + z * c;
            const roll = Math.sin(along * 1.63 + side * 2.4 - t * 3.141593);
            const swell = Math.sin(along * 0.54 + side * 1.8 - t * 1.178097);
            const span = centre ? this.hull.w + (i - BOW) * 0.044 : width * (2 + 0.58 * swell);
            const breaker = Math.max(0, 0.48 + 0.48 * roll + 0.24 * Math.sin(along * 3.9 - t * 5.105088));
            const curl = centre ? 0 : side * width * (0.32 + 0.56 * roll);
            const froth = centre ? foam : foam * (0.12 + (0.73 + 0.33 * swell) * breaker);
            for (let j = 0; j < WIDTH; j++) {
                const index = k * STRIP + i * WIDTH + j;
                const u = 2 * j / (WIDTH - 1) - 1, d = u * span;
                const wx = px + c * d, wz = pz - s * d;
                const boil = Math.sin(wx * 4.7 + wz * 3.2 - t * 5.105088) * Math.sin(wz * 6.2 - wx * 2.4 + t * 3.926991);
                const lift = centre ? 0.065 * foam * (1 + boil) : wakeAt(mid + d, ridge, width, height);
                const slope = centre ? 0.18 * boil : 2 * d * lift / (width * width);
                const lip = centre ? 1 - u * u : Math.max(0, 1 - Math.abs(u - side * (0.11 + 0.1 * boil)) * 2.9);
                const white = Math.min(1, lip * Math.max(0, 0.82 + 0.96 * boil));
                const alpha = Math.min(1, (1 - u * u) * (height * 0.27 + froth * white * 1.38));
                const fold = curl * lip * foam;
                this.pos.setXYZ(index, wx + c * fold, base + lift + 0.09 * white * froth, wz - s * fold);
                this.normal.setXYZ(index, c * slope, 1, -s * slope);
                this.colour.setXYZW(index, 0.06 + 0.9 * white, 0.2 + 0.8 * white, 0.22 + 0.78 * white, alpha);
            }
        }
    }

    private drops(boat: Source, t: number, skis?: Source) {
        for (let i = 0; i < DROPS; i++) {
            const ski = skis && i >= DROPS / 2;
            const source = ski ? skis : boat;
            const w = ski ? 0.18 : this.hull.w, l = ski ? 0 : this.hull.l;
            const s = Math.sin(source.yaw), c = Math.cos(source.yaw), go = Math.min(1, source.v / 11);
            const j = STRIP * 3 + i * 3, side = i % 2 ? 1 : -1;
            const phase = (t * (1.5 + (i % 5) / 8) + i * 0.618034) % 1;
            const seed = (0.754878 * i) % 1;
            const d = side * (w * (0.78 + 0.2 * seed) + phase * go * (0.8 + seed));
            const aft = -l * 0.52 + phase * boat.v * (0.22 + seed * 0.19);
            const x = source.x + d * c + aft * s, z = source.z - d * s + aft * c;
            const y = this.level + go * 0.18 + sprayHeight(phase, boat.v) * (0.4 + 0.6 * seed);
            const r = go * (0.014 + seed * 0.045);
            this.pos.setXYZ(j, x - r * c, y, z + r * s);
            this.pos.setXYZ(j + 1, x + r * c, y, z - r * s);
            this.pos.setXYZ(j + 2, x + r * s, y + 2 * r, z + r * c);
            for (let a = j; a < j + 3; a++) this.colour.setXYZW(a, 0.9, 0.98, 1, go * (1 - phase));
        }
    }
}
