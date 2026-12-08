// A procedural, skinned person shared by the local player and remote players. One draw call per
// body (vertex colours + one shared material) plus the name tag. See ./avatar/ for the parts.
import { Group, Color, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace } from 'three';
import { lookFor } from './avatar/look.ts';
import { buildBody } from './avatar/body.ts';
import { makeAnimator } from './avatar/animate.ts';

export function colourFor(seed: string | number) {
    let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return new Color().setHSL((h % 360) / 360, 0.55, 0.5);
}

export interface Avatar {
    group: Group;
    /** Advance the procedural animation: dt in s, horizontal speed in m/s, anim ('idle'|'walk'|'run'|'fly'|...),
     *  dir = direction of travel relative to facing (radians, rotation.y sense; 0 = forwards). */
    update(dt: number, speed: number, anim: string, dir?: number): void;
    dispose(): void;
}

/** `seed` (usually the player's name) picks clothes, hair, skin and height deterministically. */
export function makeAvatar(seed: string, name?: string): Avatar {
    const look = lookFor(seed);
    const g = new Group();
    const { mesh, bones, rest } = buildBody(look);
    mesh.scale.setScalar(look.height);
    g.add(mesh);
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const update = makeAnimator(bones, rest, (h % 1000) / 1000, look.height, mesh);
    update(0, 0, 'idle');
    if (name) { const tag = nameTag(name); tag.position.y = 1.75 * look.height + 0.35; g.add(tag); }
    return {
        group: g,
        update,
        dispose: () => {
            mesh.geometry.dispose();
            mesh.skeleton.dispose();
            g.traverse((o) => { if (o instanceof Sprite) { o.material.map?.dispose(); o.material.dispose(); } });
        },
    };
}

export function nameTag(text: string) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d')!;
    g.font = '600 30px system-ui, sans-serif';
    const w = Math.min(g.measureText(text).width + 28, 256);
    g.fillStyle = 'rgba(15,20,25,0.65)';
    g.beginPath(); g.roundRect((256 - w) / 2, 10, w, 44, 22); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 33, 230);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const s = new Sprite(new SpriteMaterial({ map: tex, depthWrite: false }));
    s.scale.set(1.6, 0.4, 1);
    s.position.y = 2.15;
    return s;
}
