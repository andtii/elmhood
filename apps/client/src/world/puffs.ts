// Soft white puffs in the air, all in one draw of points filled every frame: what comes out of the cars'
// exhausts on a cold day (vehicles/exhaust.ts) and the breath of people and animals (breath.ts).
import { BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Points, PointsMaterial, type BufferAttribute } from 'three';
import { figureLight } from '../sky/materials.ts';

let round: CanvasTexture | null = null;
/** One puff, white in the middle and gone at its edge. */
function puffPicture(): CanvasTexture {
    if (round) return round;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    if (x) {
        const r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
        r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = r; x.fillRect(0, 0, 32, 32);
    }
    return round = new CanvasTexture(c);
}

export class Puffs {
    readonly points: Points;
    private readonly pos: BufferAttribute;
    private readonly col: BufferAttribute;
    private readonly big: BufferAttribute;
    private readonly mat: PointsMaterial;
    n = 0;
    /** Room for `most` of them. */
    constructor(name: string, readonly most: number) {
        const g = new BufferGeometry(), at = (each: number) => new Float32BufferAttribute(new Float32Array(most * each).fill(1), each).setUsage(DynamicDrawUsage);
        g.setAttribute('position', this.pos = at(3));
        g.setAttribute('color', this.col = at(4));
        g.setAttribute('aBig', this.big = at(1));
        this.mat = new PointsMaterial({ map: puffPicture(), size: 1, transparent: true, depthWrite: false, vertexColors: true });
        this.mat.onBeforeCompile = (s) => {
            s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float aBig;\n#include <common>').replace('gl_PointSize = size;', 'gl_PointSize = size * aBig;');
        };
        this.mat.customProgramCacheKey = () => 'puffs';
        this.points = new Points(g, this.mat);
        this.points.name = name;
        this.points.frustumCulled = false;
        this.points.visible = false;
    }
    /** One of them, `big` m across, `dense` 0..1. */
    put(x: number, y: number, z: number, big: number, dense: number) {
        if (this.n >= this.most) return;
        this.pos.setXYZ(this.n, x, y, z);
        this.col.setW(this.n, dense);
        this.big.setX(this.n++, big);
    }
    flush() {
        this.points.visible = this.n > 0;
        this.points.geometry.setDrawRange(0, this.n);
        if (this.n) { this.pos.needsUpdate = this.col.needsUpdate = this.big.needsUpdate = true; this.mat.color.copy(figureLight.value as Color); }
        this.n = 0;
    }
    dispose() { this.points.geometry.dispose(); this.mat.dispose(); }
}
