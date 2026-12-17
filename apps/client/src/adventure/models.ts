// Liatorp Adventures' things, small and few: the vegetables and their beds, books, litter, teddies,
// a hydrant, a pizza box, ducks, a beacon over where to go, the mower and the long grass. Shared
// geometries and materials, made once; each thing is a group of a few meshes.
import {
    AdditiveBlending, BoxGeometry, CanvasTexture, CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group,
    Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, type BufferGeometry,
    type Material,
} from 'three';
import type { Errand, Item } from './quests.ts';

const mats = new Map<string, MeshStandardMaterial>();
export const mat = (c: string, rough = 0.8) => {
    const k = `${c}/${rough}`;
    let m = mats.get(k);
    if (!m) { m = new MeshStandardMaterial({ color: c, roughness: rough }); mats.set(k, m); }
    return m;
};
const geos: BufferGeometry[] = [];
const g = <T extends BufferGeometry>(x: T) => { geos.push(x); return x; };

export const SPHERE = g(new SphereGeometry(1, 12, 8));
export const BOX = g(new BoxGeometry(1, 1, 1));
export const CYL = g(new CylinderGeometry(1, 1, 1, 12));
export const CONE = g(new ConeGeometry(1, 1, 8));
const CUKE = g(new CapsuleGeometry(0.07, 0.26, 4, 8));

export function part(geo: BufferGeometry, m: Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) {
    const o = new Mesh(geo, m);
    o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz);
    o.castShadow = sy > 0.15;
    return o;
}

/** A garden bed: soil in a wooden frame, `len` m along x. */
export function makeBed(len: number, w: number): Group {
    const grp = new Group();
    grp.add(part(BOX, mat('#6B4A2E'), 0, 0.1, 0, len + 0.2, 0.2, w + 0.2));
    grp.add(part(BOX, mat('#3E2A1C', 1), 0, 0.21, 0, len, 0.04, w));
    return grp;
}

/** A cucumber plant (leaves low and wide) or a tomato plant (tied to a cane). */
export function makePlant(kind: 'gurka' | 'tomat'): Group {
    const grp = new Group(), leaf = mat('#4E8A3A');
    if (kind === 'gurka') {
        for (let i = 0; i < 4; i++) { const a = i * 1.7; grp.add(part(SPHERE, leaf, Math.cos(a) * 0.18, 0.32, Math.sin(a) * 0.18, 0.2, 0.08, 0.2)); }
    } else {
        grp.add(part(CYL, mat('#B79A6A'), 0, 0.85, 0, 0.012, 1.3, 0.012));
        for (let i = 0; i < 5; i++) { const a = i * 2.1; grp.add(part(SPHERE, leaf, Math.cos(a) * 0.12, 0.45 + i * 0.16, Math.sin(a) * 0.12, 0.13, 0.07, 0.13)); }
    }
    return grp;
}

/** What can be picked up, standing on the ground at the group's origin. */
export function makeItem(item: Item, n = 0): Group {
    const grp = new Group();
    if (item === 'gurka') grp.add(part(CUKE, mat('#3E9A35', 0.45), 0.1, 0.34, 0, 1, 1, 1, 0, 0, 1.3));
    else if (item === 'tomat') for (const [x, y] of [[0.1, 0.7], [-0.09, 0.95], [0.08, 1.15]]) grp.add(part(SPHERE, mat('#E0402E', 0.35), x!, y!, 0.06, 0.085, 0.08, 0.085));
    else if (item === 'bok') {
        const c = ['#2E3A5C', '#C9503A', '#6FA36B'][n % 3]!;
        grp.add(part(BOX, mat(c), 0, 0.025, 0, 0.24, 0.05, 0.17, 0, 0.4));
        grp.add(part(BOX, mat('#F6EFE4'), 0.006, 0.025, 0, 0.225, 0.04, 0.16, 0, 0.4));
    } else if (item === 'skrap') {
        grp.add(part(SPHERE, mat('#E8E4DA'), 0, 0.06, 0, 0.08, 0.06, 0.08));
        grp.add(part(CYL, mat('#6FB3D2', 0.3), 0.18, 0.04, 0.06, 0.035, 0.2, 0.035, 0, 0.6, Math.PI / 2));
    } else {
        const fur = mat('#A8743F', 1);
        grp.add(part(SPHERE, fur, 0, 0.14, 0, 0.11, 0.13, 0.1));
        grp.add(part(SPHERE, fur, 0, 0.32, 0, 0.09, 0.09, 0.09));
        for (const s of [1, -1]) grp.add(part(SPHERE, fur, s * 0.07, 0.4, 0, 0.035, 0.035, 0.025));
        grp.add(part(SPHERE, mat('#E3C9A0', 1), 0, 0.3, -0.08, 0.04, 0.035, 0.025));
        for (const s of [1, -1]) grp.add(part(SPHERE, fur, s * 0.12, 0.04, -0.03, 0.05, 0.04, 0.06));
    }
    return grp;
}

/** A red hydrant beside the street; a pizza box at a door; nothing for bread (the ducks come). */
export function makeErrand(e: Errand): Group {
    const grp = new Group();
    if (e === 'brandpost') {
        const red = mat('#C42A20', 0.5);
        grp.add(part(CYL, red, 0, 0.4, 0, 0.11, 0.8, 0.11));
        grp.add(part(SPHERE, red, 0, 0.82, 0, 0.12, 0.08, 0.12));
        for (const s of [1, -1]) grp.add(part(CYL, red, s * 0.14, 0.55, 0, 0.045, 0.1, 0.045, 0, 0, Math.PI / 2));
        grp.add(part(CYL, mat('#F6EFE4'), 0, 0.68, 0, 0.115, 0.05, 0.115));
    } else if (e === 'pizza') {
        grp.add(part(BOX, mat('#E8D3A8'), 0, 0.03, 0, 0.36, 0.05, 0.36));
        grp.add(part(BOX, mat('#C9503A'), 0, 0.057, 0, 0.16, 0.004, 0.16));
    }
    return grp;
}

/** A duck: white or brown, its head up, an orange bill. */
export function makeDuck(brown: boolean): Group {
    const grp = new Group(), body = mat(brown ? '#8A6A48' : '#F2EFE6');
    grp.add(part(SPHERE, body, 0, 0.1, 0, 0.13, 0.09, 0.19));
    grp.add(part(SPHERE, mat(brown ? '#2F6B3E' : '#F2EFE6'), 0, 0.24, -0.13, 0.065, 0.07, 0.065));
    grp.add(part(BOX, mat('#E8902A'), 0, 0.22, -0.2, 0.05, 0.02, 0.07));
    grp.add(part(CONE, body, 0, 0.14, 0.17, 0.05, 0.12, 0.05, -1.2));
    return grp;
}

const beamMat = new MeshBasicMaterial({ color: '#F2C14E', transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
const BEAM = g(new CylinderGeometry(0.5, 0.7, 7, 16, 1, true).translate(0, 3.5, 0));

/** A soft yellow column of light over a spot still to be done. */
export const makeBeacon = () => { const m = new Mesh(BEAM, beamMat); m.renderOrder = 2; return m; };

/** A push mower, its handle towards +z (behind), at the player's feet. */
export function makeMower(): Group {
    const grp = new Group();
    grp.add(part(BOX, mat('#C9503A', 0.5), 0, 0.2, 0, 0.5, 0.18, 0.55));
    grp.add(part(BOX, mat('#2E3A5C', 0.6), 0, 0.33, 0.02, 0.32, 0.12, 0.3));
    for (const [x, z] of [[0.24, 0.22], [-0.24, 0.22], [0.24, -0.22], [-0.24, -0.22]]) grp.add(part(CYL, mat('#222'), x!, 0.09, z!, 0.09, 0.05, 0.09, 0, 0, Math.PI / 2));
    for (const s of [1, -1]) grp.add(part(CYL, mat('#9AA3AB', 0.4), s * 0.2, 0.55, 0.45, 0.015, 0.75, 0.015, -0.95));
    grp.add(part(CYL, mat('#222'), 0, 0.78, 0.74, 0.02, 0.44, 0.02, 0, 0, Math.PI / 2));
    return grp;
}

/** Long grass: a tuft of three blades, for an instanced mesh. */
export const TUFT = g(new ConeGeometry(0.16, 0.55, 5).translate(0, 0.275, 0));
export const tuftMat = mat('#5E9A3E', 1);

const marks = new Map<string, SpriteMaterial>();
/** The sign over a person's head: a yellow '!' (a quest to take) or '?' (one to hand in). */
export function markSprite(): Sprite {
    const s = new Sprite(markMat('!'));
    s.scale.set(0.5, 0.75, 1);
    s.renderOrder = 3;
    return s;
}
export function markMat(ch: '!' | '?'): SpriteMaterial {
    let m = marks.get(ch);
    if (m) return m;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 96;
    const x = c.getContext('2d')!;
    x.font = '900 84px Fredoka, Nunito, system-ui, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = '#2E3A5C'; x.lineJoin = 'round';
    x.strokeText(ch, 32, 52);
    x.fillStyle = ch === '!' ? '#F2C14E' : '#FFE8A3';
    x.fillText(ch, 32, 52);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    m = new SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    marks.set(ch, m);
    return m;
}

let sparkMat: SpriteMaterial | null = null;
/** A little yellow sparkle over something to pick up. */
export function sparkle(): Sprite {
    if (!sparkMat) {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d')!;
        const grad = x.createRadialGradient(32, 32, 0, 32, 32, 30);
        grad.addColorStop(0, '#FFF6D0'); grad.addColorStop(0.25, '#F2C14Ecc'); grad.addColorStop(1, '#F2C14E00');
        x.fillStyle = grad; x.fillRect(0, 0, 64, 64);
        x.fillStyle = '#FFFBEA';
        x.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? 6 : 28; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
        x.fill();
        const tex = new CanvasTexture(c);
        tex.colorSpace = SRGBColorSpace;
        sparkMat = new SpriteMaterial({ map: tex, depthWrite: false, transparent: true, blending: AdditiveBlending });
    }
    const s = new Sprite(sparkMat);
    s.scale.set(0.45, 0.45, 1);
    return s;
}
