// The glow around a player who has made a game and waits for others: a soft yellow halo behind
// the figure and a pulsing ring on the ground, both additive and unlit, so they read from afar.
import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, RingGeometry, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

let halo: CanvasTexture | null = null;
function haloTexture() {
    if (halo) return halo;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,214,120,0.9)'); r.addColorStop(0.45, 'rgba(242,193,78,0.45)'); r.addColorStop(1, 'rgba(242,193,78,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    halo = new CanvasTexture(c);
    halo.colorSpace = SRGBColorSpace;
    return halo;
}
const ringGeo = new RingGeometry(0.55, 0.75, 40).rotateX(-Math.PI / 2);

export type Glow = { group: Group; update(dt: number): void; dispose(): void };

export function makeGlow(height = 1.75): Glow {
    const group = new Group();
    group.name = 'host-glow';
    const sm = new SpriteMaterial({ map: haloTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
    const s = new Sprite(sm);
    s.scale.set(1.9, height * 1.45, 1);
    s.position.y = height * 0.55;
    const rm = new MeshBasicMaterial({ color: '#F2C14E', blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
    const ring = new Mesh(ringGeo, rm);
    ring.position.y = 0.04;
    group.add(s, ring);
    let t = 0;
    return {
        group,
        update(dt) {
            t += dt;
            const p = 0.5 + 0.5 * Math.sin(t * 3);
            sm.opacity = 0.55 + 0.35 * p;
            rm.opacity = 0.5 + 0.5 * p;
            ring.scale.setScalar(1 + 0.25 * p);
        },
        dispose() { sm.dispose(); rm.dispose(); },
    };
}
