// A Kuller figure: head and body are one tall soft capsule (about 1 : 3), with short rounded
// legs in shoes and small round hands floating free beside the body (no arms). The jacket covers
// the lower part of the capsule from just under the chin; the face sits on the capsule.
//
// Everything is merged into ONE SkinnedMesh with vertex colours and the shared toon material,
// so a figure is a single draw call. Each part follows one bone rigidly; facial expressions
// swap parts by scaling their bones to zero. Built standing on y = 0, facing -z, the
// figure's right hand on +x. Adult ~1.75 m, child ~70 % with a shorter body.
import {
    Bone, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, LatheGeometry,
    SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, Uint16BufferAttribute,
    Vector2, Vector3, BoxGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KULLER, type CharacterLook } from './look.ts';
import { figureDepthMaterial, figureMaterial } from './material.ts';
import { FigureSkeleton } from './bones.ts';
import { addCostume, suited, type Costume } from './costume.ts';

/** Bone indices. */
export const FB = {
    root: 0, body: 1, handR: 2, handL: 3, legR: 4, legL: 5,
    browR: 6, browL: 7, smile: 8, oh: 9, flat: 10, lids: 11, eyes: 12,
} as const;
const PARENT = [-1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1];

/** Measurements of a built figure (metres), used by the animation. */
export interface FigureDims {
    k: number;          // feature scale (1 adult, 0.8 child)
    top: number;        // top of the capsule (height)
    R: number;          // capsule radius
    base: number;       // bottom of the capsule
    hip: number;        // body pivot height
    hand: Vector3;      // right hand rest position (left is mirrored)
    leg: number;        // leg pivot height
    legX: number;
}

const DEPTH = 0.88;     // the capsule is a little flatter front to back
const INK = new Color(KULLER.skymning);
const WHITE = new Color('#ffffff');

class Builder {
    parts: BufferGeometry[] = [];
    add(geo: BufferGeometry, colour: Color, bone: number) {
        geo.deleteAttribute('uv');
        const g = geo; // every three.js primitive used here is indexed
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
            col[i * 3] = colour.r; col[i * 3 + 1] = colour.g; col[i * 3 + 2] = colour.b;
            si[i * 4] = bone; sw[i * 4] = 1;
        }
        g.setAttribute('color', new Float32BufferAttribute(col, 3));
        g.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4));
        g.setAttribute('skinWeight', new Float32BufferAttribute(sw, 4));
        this.parts.push(g);
    }
}

const shade = (c: Color, f: number) => c.clone().multiplyScalar(f);

/**
 * A figure's parts, each with its bone's number, not yet put on its bones: the one recipe for all who are seen from close by. `fine`: how many
 * sides they have, 1 for whoever walks about; with fewer, for those who only sit in a vehicle (vehicles/sitters.ts), what is too small to miss is left out.
 */
function figureParts(look: CharacterLook, child = false, costume?: Costume, fine = 1) {
    const whole = fine === 1, sides = (n: number, least = 4) => (whole ? n : Math.max(least, Math.round(n * fine)));
    const ell = (rx: number, ry: number, rz: number, w = 12, h = 8) => new SphereGeometry(1, sides(w, 5), sides(h, 3)).scale(rx, ry, rz);
    if (costume) look = suited(look, costume);
    const k = child ? 0.8 : 1;
    const top = child ? 1.225 : 1.75;
    const R = 0.24 * k, base = 0.27 * k;
    const yc = top - R;              // centre of the top (head) dome
    const yb = base + R;             // centre of the bottom dome
    const jacketTop = top - 0.53 * k;
    const eyeY = top - 0.275 * k, browY = top - 0.2 * k, noseY = top - 0.33 * k, cheekY = top - 0.355 * k, mouthY = top - 0.39 * k;
    const legX = 0.1 * k, legTop = 0.36 * k;
    const hand = new Vector3(R + 0.1 * k, base + 0.45 * (jacketTop - base), -0.01 * k);
    const hasAcc = (a: string) => look.accessories.includes(a as never);

    const skin = new Color(look.skin), hair = new Color(look.hair), jacket = new Color(look.jacket);
    const trousers = new Color(look.trousers), knit = new Color(look.knit);
    const kinder = skin.clone().lerp(new Color(KULLER.kind), 0.45);
    const nose = shade(skin, 0.86).lerp(new Color('#a0522d'), 0.08);
    const shoes = new Color(costume?.boots ?? '#26304A');
    const handColour = costume ? new Color(costume.hands) : child ? knit : skin;

        /** Lathe from a profile listed top to bottom (lathes face outwards when listed bottom-up). */
    const latheDown = (pts: number[][], seg: number, start?: number, len?: number) =>
        new LatheGeometry(pts.slice().reverse().map(([r, y]) => new Vector2(r, y)), sides(seg, 6), start, len);
    /** z of the capsule's front surface at (x, y). */
    const front = (x: number, y: number) => {
        const dy = y > yc ? y - yc : y < yb ? yb - y : 0;
        const rr = Math.sqrt(Math.max(R * R - dy * dy, 0));
        return -DEPTH * Math.sqrt(Math.max(rr * rr - x * x, 0));
    };
    /** Turn a part that faces -z so it faces along the surface normal at x. */
    const faceAt = (g: BufferGeometry, x: number, y: number, out = 0) => {
        const z = front(x, y);
        g.rotateY(-Math.atan2(x, -z / DEPTH));
        return g.translate(x, y, z - out);
    };

    const b = new Builder();

    // --- the capsule (skin) and the jacket over its lower part
    const cap: Vector2[] = [];
    const low = sides(8, 3), high = sides(10, 4);
    // (what the jacket covers is seen by nobody)
    if (!whole) cap.push(new Vector2(R, jacketTop - 0.06 * k));
    else for (let i = 0; i <= low; i++) { const a = -Math.PI / 2 + (i / low) * (Math.PI / 2); cap.push(new Vector2(R * Math.cos(a) + 1e-4, yb + R * Math.sin(a))); }
    for (let i = 0; i <= high; i++) { const a = (i / high) * (Math.PI / 2); cap.push(new Vector2(R * Math.cos(a) + 1e-4, yc + R * Math.sin(a))); }
    b.add(new LatheGeometry(cap, sides(28)).scale(1, 1, DEPTH), skin, FB.body);

    const d = 0.014 * k, J = R + d;
    const top_ = look.top;
    // a t-shirt ends a little lower at the neck, and thinner over the body
    const neck = top_ === 'tshirt' ? jacketTop - 0.035 * k : jacketTop;
    const jp: Vector2[] = [];
    for (let i = 0; i <= low; i++) { const a = -Math.PI / 2 + (i / low) * (Math.PI / 2); jp.push(new Vector2(J * Math.cos(a) + 1e-4, yb + J * Math.sin(a))); }
    jp.push(new Vector2(J, neck));
    b.add(new LatheGeometry(jp, sides(28)).scale(1, 1, DEPTH), jacket, FB.body);
    if (top_ === 'jacket') {
        // soft neckline and a zip
        if (!hasAcc('scarf')) b.add(new TorusGeometry(J - 0.004 * k, 0.026 * k, sides(8, 3), sides(28, 5)).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, neck, 0), shade(jacket, 0.9), FB.body);
        b.add(new BoxGeometry(0.012 * k, neck - yb + 0.06 * k, 0.01 * k).translate(0, (neck + yb - 0.06 * k) / 2, -J * DEPTH - 0.002 * k), shade(jacket, 0.72), FB.body);
        // pockets
        if (whole) for (const s of [1, -1]) b.add(faceAt(new BoxGeometry(0.075 * k, 0.012 * k, 0.012 * k), s * 0.12 * k, yb + 0.06 * k, d), shade(jacket, 0.8), FB.body);
    } else if (top_ === 'hoodie') {
        // the hood lies on the back of the neck; a pouch pocket in front and two drawstrings
        if (!hasAcc('scarf')) b.add(new TorusGeometry(J + 0.004 * k, 0.034 * k, sides(8, 3), sides(28, 5), Math.PI * 1.3).rotateZ(-Math.PI * 0.15).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 1, DEPTH).translate(0, neck + 0.005 * k, 0), shade(jacket, 0.88), FB.body);
        b.add(ell(0.15 * k, 0.09 * k, 0.05 * k, 12, 8).translate(0, neck - 0.04 * k, (R * DEPTH) + 0.02 * k), shade(jacket, 0.9), FB.body);
        b.add(faceAt(new BoxGeometry(0.17 * k, 0.07 * k, 0.012 * k), 0, yb + 0.07 * k, d), shade(jacket, 0.84), FB.body);
        if (whole) for (const s of [1, -1]) b.add(faceAt(new BoxGeometry(0.008 * k, 0.07 * k, 0.008 * k), s * 0.035 * k, neck - 0.04 * k, d + 0.004 * k), new Color(KULLER.bjorkvit), FB.body);
    } else {
        // a t-shirt: a ribbed round collar
        if (!hasAcc('scarf')) b.add(new TorusGeometry(J - 0.002 * k, 0.012 * k, sides(6, 3), sides(28, 5)).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, neck, 0), shade(jacket, 0.8), FB.body);
    }

    // --- face
    for (const s of [1, -1]) {
        const ex = s * 0.082 * k;
        b.add(faceAt(ell(0.026 * k, 0.038 * k, 0.012 * k), ex, eyeY, 0.003 * k), INK, FB.eyes);
        b.add(faceAt(ell(0.0095 * k, 0.0095 * k, 0.004 * k, 8, 6), ex + s * 0.008 * k, eyeY + 0.015 * k, 0.012 * k), WHITE, FB.eyes);
        // eyelids (tired): skin caps over the top half of the eyes, hidden unless needed
        if (whole) b.add(faceAt(new SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.031 * k, 0.043 * k, 0.017 * k).rotateX(-0.25), ex, eyeY, 0.004 * k), skin, FB.lids);
        // cheeks: Kind at ~45 %
        b.add(faceAt(ell(0.036 * k, 0.024 * k, 0.005 * k, 10, 6), s * 0.135 * k, cheekY, 0.0), kinder, FB.body);
    }
    b.add(faceAt(new BoxGeometry(0.05 * k, 0.012 * k, 0.01 * k).rotateZ(0.12), 0.085 * k, browY, 0.002 * k).translate(-0.085 * k, -browY, 0), shade(hair, 0.85), FB.browR);
    b.add(faceAt(new BoxGeometry(0.05 * k, 0.012 * k, 0.01 * k).rotateZ(-0.12), -0.085 * k, browY, 0.002 * k).translate(0.085 * k, -browY, 0), shade(hair, 0.85), FB.browL);
    b.add(ell(0.026 * k, 0.021 * k, 0.019 * k, 10, 8).translate(0, noseY, front(0, noseY) - 0.006 * k), nose, FB.body);
    // mouths: smile (glad), O (surprised), flat line (cold, tired); the bones show one
        const mz = front(0, mouthY) - 0.002 * k;
    b.add(new TorusGeometry(0.03 * k, 0.0075 * k, sides(6, 3), sides(12, 5), Math.PI).rotateZ(Math.PI).translate(0, 0.015 * k, mz), INK, FB.smile);
    if (whole) b.add(ell(0.016 * k, 0.022 * k, 0.007 * k, 10, 8).translate(0, 0, mz), INK, FB.oh);
    if (whole) b.add(ell(0.026 * k, 0.0065 * k, 0.007 * k, 10, 6).translate(0, 0, mz), INK, FB.flat);

    // --- hair and headwear
    // (with few sides a head's corners would come through what lies close to it; a hat lies over the hair)
    const over = whole ? 0 : 0.014 * k;
    const hairCap = (theta: number, tilt: number, r = R + 0.016 * k) =>
        new SphereGeometry(r + over, whole ? 24 : sides(28), sides(10), 0, Math.PI * 2, 0, theta).rotateX(tilt).scale(1, 1, DEPTH).translate(0, yc, 0);
    const style = look.style, hat = look.hat;
    if (style === 'short' || style === 'bun') b.add(hairCap(Math.PI * 0.56, 0.45), hair, FB.body);
    // a buzz cut: a thin cap close to the head
    if (style === 'buzz') b.add(hairCap(Math.PI * 0.5, 0.45, R + 0.006 * k), shade(hair, 0.95), FB.body);
    if (style === 'bob') {
        b.add(hairCap(Math.PI * 0.56, 0.42), hair, FB.body);
        const pr = [[R + 0.01 * k, yc + 0.03 * k], [R + 0.032 * k, yc - 0.03 * k], [R + 0.036 * k, yc - 0.17 * k], [R + 0.028 * k, yc - 0.205 * k], [R + 0.006 * k, yc - 0.215 * k]];
        b.add(latheDown(pr, 20, Math.PI + 0.95, Math.PI * 2 - 1.9).scale(1, 1, DEPTH), hair, FB.body);
    }
    if (style === 'bun' && hat === 'none') b.add(ell(0.078 * k, 0.07 * k, 0.078 * k, 14, 10).translate(0, top + 0.045 * k, 0.03 * k), hair, FB.body);
    if (style === 'curls') {
        b.add(hairCap(Math.PI * 0.52, 0.3), hair, FB.body);
        const ring = (h: number, n: number, gap: number, r: number) => {
            const rr = Math.sqrt(Math.max(R * R - h * h, 0)) + 0.012 * k;
            for (let i = 0; i < n; i++) {
                const phi = Math.PI + gap + (i / (n - 1)) * (Math.PI * 2 - 2 * gap);
                b.add(ell(r, r, r, 8, 6).translate(rr * Math.sin(phi), yc + h, rr * Math.cos(phi) * DEPTH), hair, FB.body);
            }
        };
        ring(0.0, 7, 0.95, 0.052 * k); ring(0.1 * k, 8, 0.55, 0.055 * k); ring(0.19 * k, 6, 0.3, 0.05 * k);
        b.add(ell(0.06 * k, 0.05 * k, 0.06 * k, 8, 6).translate(0, top + 0.01 * k, 0), hair, FB.body);
    }
    if (hat === 'beanie') {
        b.add(new SphereGeometry(R + 0.03 * k + over * 2, whole ? 24 : sides(28), sides(10), 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 1.05, DEPTH).translate(0, yc + 0.005 * k, 0), knit, FB.body);
        const band = [[R + 0.028 * k, yc + 0.125 * k], [R + 0.044 * k, yc + 0.11 * k], [R + 0.046 * k, yc + 0.065 * k], [R + 0.03 * k, yc + 0.052 * k]];
        b.add(latheDown(band, 28).scale(1, 1, DEPTH), shade(knit, 0.86), FB.body);
        b.add(ell(0.056 * k, 0.056 * k, 0.056 * k, 12, 8).translate(0, top + 0.06 * k, 0), knit.clone().lerp(WHITE, 0.55), FB.body); // tofs
    }
    if (hat === 'sunhat') {
        // a soft sun hat: a round crown and a wide, slightly drooping brim
        b.add(new SphereGeometry(R + 0.03 * k + over * 2, whole ? 24 : sides(28), sides(10), 0, Math.PI * 2, 0, Math.PI * 0.4).scale(1, 1.1, DEPTH).translate(0, yc + 0.01 * k, 0), knit, FB.body);
        const brim = [[R + 0.03 * k, yc + 0.075 * k], [R + 0.11 * k, yc + 0.05 * k], [R + 0.14 * k, yc + 0.03 * k], [R + 0.135 * k, yc + 0.02 * k], [R + 0.02 * k, yc + 0.06 * k]];
        b.add(latheDown(brim, 28).scale(1, 1, DEPTH), shade(knit, 0.9), FB.body);
        b.add(latheDown([[R + 0.034 * k, yc + 0.1 * k], [R + 0.036 * k, yc + 0.075 * k]], 28).scale(1, 1, DEPTH), shade(knit, 0.7), FB.body);
    }
    if (hat === 'cap') {
        b.add(new SphereGeometry(R + 0.026 * k + over * 2, whole ? 24 : sides(28), sides(10), 0, Math.PI * 2, 0, Math.PI * 0.43).scale(1, 0.92, DEPTH).translate(0, yc + 0.008 * k, 0), knit, FB.body);
        b.add(new CylinderGeometry(0.16 * k, 0.16 * k, 0.018 * k, sides(18), 1, false, Math.PI / 2, Math.PI).scale(1, 1, 0.9).rotateX(-0.12)
            .translate(0, yc + 0.062 * k, -(R + 0.01 * k) * DEPTH + 0.03 * k), shade(knit, 0.75), FB.body);
        b.add(ell(0.018 * k, 0.012 * k, 0.018 * k, 8, 6).translate(0, top + 0.012 * k, 0), shade(knit, 0.82), FB.body);
    }

    // --- accessories
    if (hasAcc('glasses')) {
        for (const s of [1, -1]) b.add(faceAt(new TorusGeometry(0.044 * k, 0.0075 * k, sides(6, 3), sides(18, 5)), s * 0.085 * k, eyeY + 0.002 * k, 0.016 * k), INK, FB.body);
        b.add(new BoxGeometry(0.03 * k, 0.008 * k, 0.008 * k).translate(0, eyeY + 0.008 * k, front(0, eyeY) - 0.018 * k), INK, FB.body);
    }
    if (hasAcc('scarf')) {
        b.add(new TorusGeometry(J + 0.012 * k, 0.042 * k, sides(10, 3), sides(28, 5)).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, jacketTop + 0.01 * k, 0), knit, FB.body);
        b.add(new BoxGeometry(0.068 * k, 0.22 * k, 0.03 * k).rotateZ(0.08).translate(0.075 * k, jacketTop - 0.12 * k, -J * DEPTH - 0.03 * k), shade(knit, 0.9), FB.body);
    }
    if (hasAcc('beard')) {
        const br = [[R + 0.002 * k, mouthY - 0.012 * k], [R + 0.024 * k, mouthY - 0.03 * k], [R + 0.03 * k, mouthY - 0.08 * k], [R + 0.018 * k, jacketTop + 0.01 * k], [R + 0.0, jacketTop]];
        b.add(latheDown(br, 18, Math.PI - 1.35, 2.7).scale(1, 1, DEPTH), hair, FB.body);
    }
    if (hasAcc('bag')) {
        const bag = look.jacket === KULLER.falurott ? new Color(KULLER.smorgul) : new Color('#A8432F');
        const bx = -(J + 0.05 * k);
        b.add(new BoxGeometry(0.075 * k, 0.2 * k, 0.24 * k).translate(bx, yb - 0.04 * k, 0.03 * k), bag, FB.body);
        b.add(new BoxGeometry(0.08 * k, 0.05 * k, 0.245 * k).translate(bx, yb + 0.04 * k, 0.03 * k), shade(bag, 0.85), FB.body);
        b.add(new BoxGeometry(0.02 * k, jacketTop - yb, 0.03 * k).rotateZ(-0.12).translate(-(J + 0.012 * k), (jacketTop + yb) / 2 + 0.05 * k, 0.02 * k), shade(bag, 0.75), FB.body);
    }

    // --- hands (mittens for children) and legs
    for (const s of [1, -1]) {
        b.add(ell(0.062 * k, 0.062 * k, 0.062 * k, 12, 10).translate(s * hand.x, hand.y, hand.z), handColour, s > 0 ? FB.handR : FB.handL);
        const bone = s > 0 ? FB.legR : FB.legL;
        const lp = [[0.0001, legTop], [0.074 * k, legTop - 0.02 * k], [0.074 * k, 0.09 * k], [0.0001, 0.08 * k]];
        if (look.bottom === 'trousers') b.add(latheDown(lp, 12).translate(s * legX, 0, 0), trousers, bone);
        else {
            // bare legs, then shorts over the top half (a skirt hangs from the body instead)
            b.add(latheDown([[0.0001, legTop], [0.066 * k, legTop - 0.02 * k], [0.066 * k, 0.09 * k], [0.0001, 0.08 * k]], 12).translate(s * legX, 0, 0), skin, bone);
            if (look.bottom === 'shorts') b.add(latheDown([[0.0001, legTop + 0.005 * k], [0.078 * k, legTop - 0.02 * k], [0.08 * k, legTop - 0.13 * k], [0.0001, legTop - 0.135 * k]], 12).translate(s * legX, 0, 0), trousers, bone);
        }
        b.add(ell(0.082 * k, 0.058 * k, 0.12 * k, 14, 8).translate(s * legX, 0.056 * k, -0.035 * k), shoes, bone);
    }

    if (look.bottom === 'skirt') {
        // an A-line skirt from under the jacket's hem to above the knees, on the body
        const sk = [[J - 0.002 * k, yb - 0.02 * k], [J + 0.02 * k, yb - R + 0.01 * k], [J + 0.055 * k, legTop - 0.11 * k], [0.0001, legTop - 0.1 * k]];
        b.add(latheDown(sk, 24).scale(1, 1, DEPTH), trousers, FB.body);
    }

    if (costume) addCostume((g, c, bone) => b.add(g, c, bone), { k, top, R, yc, yb, base, jacketTop, eyeY, mouthY, J, DEPTH, front, faceAt, body: FB.body }, costume);

    return { parts: b.parts, k, top, R, base, hand, legTop, legX, browY, mouthY, eyeY };
}

/** A figure's parts with few sides, for one that only sits there: each its geometry, coloured, at its place on somebody standing, and its bone (brows and mouth: about their middle, which is given). */
export function coarseFigure(look: CharacterLook, fine: number): { geo: BufferGeometry; bone: number }[] {
    const { parts, browY, mouthY } = figureParts(look, false, undefined, fine);
    return parts.map((geo) => {
        const bone = geo.attributes.skinIndex!.getX(0);
        if (bone === FB.browR || bone === FB.browL) geo.translate(bone === FB.browR ? 0.085 : -0.085, browY, 0);
        if (bone === FB.smile) geo.translate(0, mouthY, 0);
        geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight');
        return { geo, bone };
    });
}

/** `costume`: a suit over the figure for a day's event (costume.ts). */
export function buildFigure(look: CharacterLook, child = false, costume?: Costume) {
    if (costume) look = suited(look, costume);
    const { parts, k, top, R, base, hand, legTop, legX, browY, mouthY, eyeY } = figureParts(look, child, costume);
    const geo = mergeGeometries(parts, false)!;
    for (const g of parts) g.dispose();

    // --- bones (world rest positions)
    const P: Vector3[] = [];
    P[FB.root] = new Vector3();
    P[FB.body] = new Vector3(0, base + 0.06 * k, 0);
    P[FB.handR] = hand.clone(); P[FB.handL] = new Vector3(-hand.x, hand.y, hand.z);
    P[FB.legR] = new Vector3(legX, legTop, 0); P[FB.legL] = new Vector3(-legX, legTop, 0);
    P[FB.browR] = new Vector3(0.085 * k, browY, 0); P[FB.browL] = new Vector3(-0.085 * k, browY, 0);
    P[FB.smile] = new Vector3(0, mouthY, 0); P[FB.oh] = new Vector3(0, mouthY, 0); P[FB.flat] = new Vector3(0, mouthY, 0);
    P[FB.lids] = new Vector3(0, eyeY, 0); P[FB.eyes] = new Vector3(0, eyeY, 0);
    // parts were built at their world rest place, except brows and mouths, built around their bone
    const local = new Set<number>([FB.browR, FB.browL, FB.smile, FB.oh, FB.flat]);
    { // move those parts to their bone's place, so the bind pose matches the rest pose
        const si = geo.attributes.skinIndex, pos = geo.attributes.position as Float32BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
            const bi = si.getX(i);
            if (local.has(bi)) pos.setXYZ(i, pos.getX(i) + P[bi].x, pos.getY(i) + P[bi].y, pos.getZ(i) + P[bi].z);
        }
    }
    const bones = P.map(() => new Bone());
    bones.forEach((bn, i) => {
        const p = PARENT[i];
        bn.position.copy(P[i]);
        if (p >= 0) { bn.position.sub(P[p]); bones[p].add(bn); }
    });
    const mesh = new SkinnedMesh(geo, figureMaterial);
    mesh.userData.look = look;
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    const skeleton = new FigureSkeleton(bones);
    mesh.bind(skeleton);
    // (its vertices know their bones by the number in the texture everybody's lie in)
    const index = geo.attributes.skinIndex.array as Uint16Array;
    for (let i = 0; i < index.length; i++) index[i] += skeleton.first;
    mesh.boundingSphere = new Sphere(new Vector3(0, top / 2, 0), top * 0.75);
    mesh.castShadow = true;
    mesh.customDepthMaterial = figureDepthMaterial;
    mesh.receiveShadow = true;
    bones[FB.lids].scale.setScalar(0);
    bones[FB.oh].scale.setScalar(0);
    bones[FB.flat].scale.setScalar(0);

    const dims: FigureDims = { k, top, R, base, hip: P[FB.body].y, hand, leg: legTop, legX };
    return { mesh, bones, dims };
}
