// Soft white puffs in the air, all in one draw of points filled every frame: what comes out of the cars'
// exhausts on a cold day (vehicles/exhaust.ts) and the breath of people and animals (breath.ts).
import { BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Points, PointsMaterial, type BufferAttribute } from 'three';
import { lampAt } from '../sky/lamps.ts';
import { figureLight, light } from '../sky/materials.ts';

const pictures: (CanvasTexture | undefined)[] = [];
/** One puff, white in the middle and gone at its edge. `shaded`: greyer at its edge and underside, so that it shows before snow and a bright sky too. */
function puffPicture(shaded: boolean): CanvasTexture {
    const had = pictures[+shaded];
    if (had) return had;
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    if (x) {
        const r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
        if (shaded) { r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.45, 'rgba(244,247,250,0.7)'); r.addColorStop(0.75, 'rgba(160,173,190,0.42)'); r.addColorStop(1, 'rgba(140,154,174,0)'); }
        else { r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); }
        x.fillStyle = r; x.fillRect(0, 0, 32, 32);
        if (shaded) {
            const under = x.createLinearGradient(0, 12, 0, 28);
            under.addColorStop(0, 'rgba(84,100,124,0)'); under.addColorStop(1, 'rgba(84,100,124,0.85)');
            x.globalCompositeOperation = 'source-atop';
            x.fillStyle = under; x.fillRect(0, 0, 32, 32);
        }
    }
    return pictures[+shaded] = new CanvasTexture(c);
}

const DAY = { dense: 1, warm: 0 };
/** How much of a puff is seen in the dark where no lamp is: next to nothing lights it, and what is behind it is dark. */
const UNLIT = 0.25;
/** How a puff looks at night by the lamps' light on it, 0..1: how much of its density is left, and how much of the lamps' warm light it has. */
export function puffLit(night: number, lamp: number): { dense: number; warm: number } {
    const lit = Math.min(1, lamp * 2.5);
    return { dense: 1 - night * (1 - UNLIT) * (1 - lit), warm: night * lit };
}
/** The lamps' colour, over what light there is at night. */
const WARM = [1.5, 0.85, 0.05] as const;

export class Puffs {
    readonly points: Points;
    private readonly pos: BufferAttribute;
    private readonly col: BufferAttribute;
    private readonly big: BufferAttribute;
    private readonly mat: PointsMaterial;
    n = 0;
    /** Room for `most` of them. */
    constructor(name: string, readonly most: number, shaded = false) {
        const g = new BufferGeometry(), at = (each: number) => new Float32BufferAttribute(new Float32Array(most * each).fill(1), each).setUsage(DynamicDrawUsage);
        g.setAttribute('position', this.pos = at(3));
        g.setAttribute('color', this.col = at(4));
        g.setAttribute('aBig', this.big = at(1));
        this.mat = new PointsMaterial({ map: puffPicture(shaded), size: 1, transparent: true, depthWrite: false, vertexColors: true });
        this.mat.onBeforeCompile = (s) => {
            s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float aBig;\n#include <common>').replace('gl_PointSize = size;', 'gl_PointSize = size * aBig;')
                // (a large one lies in the depth as if it were a ball, its near side towards us: the ground doesn't cut it straight off)
                .replace('#include <logdepthbuf_vertex>', 'if ( aBig > 0.6 ) { vec4 before = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, aBig - 0.6, 0.0 ) ); if ( before.w > 0.2 ) gl_Position.z = before.z / before.w * gl_Position.w; }\n#include <logdepthbuf_vertex>');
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
        const { dense: k, warm } = light.night > 0.01 ? puffLit(light.night, lampAt(x, z)) : DAY;
        this.col.setXYZW(this.n, 1 + WARM[0] * warm, 1 + WARM[1] * warm, 1 + WARM[2] * warm, dense * k);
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
