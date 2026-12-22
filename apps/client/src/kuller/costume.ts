// Costumes over a Kuller figure, for a day's event (heroes/day.ts): the suit takes the jacket's and
// the trousers' place, gauntlets the hands', boots the shoes', and the parts here go on top:
// a helmet with a face plate, a metal mask, a hood, a cape, an eye mask or a cowl, a glowing disc
// or an emblem on the chest, a belt. Still one mesh with the figure (figure.ts calls addCostume
// before it merges), so a costumed figure is one draw call like any other.
//
// 'rustning' is the one a player may wear (packages/protocol/src/costume.ts); the others are the
// tyrant's and the heroes' (heroes/cast.ts). The 'lia-…' ones are Liatorp Adventures' armours
// (adventure/shop.ts): an open helmet or a wreath, so the face shows. Colours are the Kuller
// palette where it has one.
import {
    BoxGeometry, Color, ConeGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2,
    type BufferGeometry,
} from 'three';
import { KULLER, type CharacterLook } from './look.ts';

export type Helm = 'armor' | 'mask' | 'eyemask' | 'cowl' | 'open' | 'wreath';

export interface Costume {
    suit: string;
    legs: string;
    hands: string;
    boots: string;
    helm: Helm;
    /** the helmet, mask or cowl; the eye mask's band */
    helmColour: string;
    /** a helmet's face plate */
    plate?: string;
    /** eye slits (armour: glowing, mask: dark) or an eye mask's lenses */
    eyes?: string;
    hood?: string;
    cape?: string;
    /** a glowing disc on the chest */
    chest?: string;
    /** a diamond on the chest */
    emblem?: string;
    belt?: string;
    /** shoulder plates */
    shoulders?: string;
    /** a bird's beak under the eyes */
    beak?: string;
    /** a crest along the top of an open helmet */
    crest?: string;
}

const GOLD = '#E3B341', RED = '#B3262A';

export const COSTUMES = {
    /** The red and gold armour a player may put on. */
    rustning: { suit: RED, legs: RED, hands: GOLD, boots: RED, helm: 'armor', helmColour: RED, plate: GOLD, eyes: '#EFFBFF', chest: '#BDF3FF', belt: GOLD, shoulders: GOLD },
    /** The tyrant: grey armour, a metal mask, a green hood and cloak. */
    tyrann: { suit: '#5F666C', legs: '#4E5459', hands: '#7A8288', boots: '#33373B', helm: 'mask', helmColour: '#858C92', plate: '#A7AEB4', eyes: '#16191C', hood: '#2E6B3B', cape: '#2E6B3B', belt: '#5A4527', shoulders: '#7A8288' },
    // the heroes
    blixt: { suit: KULLER.smorgul, legs: KULLER.skymning, hands: KULLER.skymning, boots: KULLER.skymning, helm: 'eyemask', helmColour: KULLER.skymning, eyes: '#FFFFFF', emblem: '#3FD45A', belt: KULLER.skymning },
    sjo: { suit: KULLER.mockeln, legs: '#2F6F99', hands: KULLER.bjorkvit, boots: KULLER.bjorkvit, helm: 'cowl', helmColour: '#2F6F99', eyes: '#FFFFFF', cape: KULLER.bjorkvit, emblem: KULLER.bjorkvit },
    falun: { suit: KULLER.falurott, legs: '#8E3426', hands: KULLER.smorgul, boots: KULLER.smorgul, helm: 'eyemask', helmColour: KULLER.smorgul, eyes: '#FFFFFF', cape: KULLER.smorgul, belt: KULLER.smorgul },
    mossa: { suit: KULLER.mossa, legs: '#3F6E3C', hands: KULLER.skymning, boots: KULLER.skymning, helm: 'armor', helmColour: KULLER.mossa, plate: KULLER.skymning, eyes: '#C8FFD0', chest: '#7CFF8E', belt: KULLER.skymning },
    glod: { suit: KULLER.fonsterglod, legs: '#B25A2A', hands: KULLER.skymning, boots: KULLER.skymning, helm: 'eyemask', helmColour: '#B25A2A', eyes: '#FFFFFF', emblem: '#3FD45A', cape: '#B25A2A' },
    // Liatorp Adventures (adventure/shop.ts)
    'lia-vandrare': { suit: KULLER.mossa, legs: '#7A5A3A', hands: '#7A5A3A', boots: '#4E3A26', helm: 'open', helmColour: '#8B6A43', belt: '#4E3A26' },
    'lia-lader': { suit: '#8B5A2B', legs: '#5E3C1E', hands: '#5E3C1E', boots: '#3E2814', helm: 'open', helmColour: '#7A4E26', shoulders: '#6B4421', belt: '#3E2814', emblem: KULLER.smorgul },
    'lia-jarn': { suit: '#9AA3AB', legs: '#6E767D', hands: '#B8C0C7', boots: '#4A5056', helm: 'open', helmColour: '#B8C0C7', shoulders: '#C9D0D6', belt: '#5A4527', crest: KULLER.falurott, emblem: KULLER.skymning },
    'lia-guld': { suit: '#E3B341', legs: '#B88A2A', hands: '#F2D27A', boots: '#8E6A1E', helm: 'open', helmColour: KULLER.smorgul, shoulders: '#F2D27A', belt: '#8E6A1E', crest: KULLER.bjorkvit, emblem: KULLER.skymning },
    'lia-lingon': { suit: KULLER.falurott, legs: '#8E3426', hands: KULLER.bjorkvit, boots: '#5A2018', helm: 'open', helmColour: '#B3262A', crest: KULLER.mossa, belt: KULLER.bjorkvit },
    'lia-blabar': { suit: '#3B4F8F', legs: KULLER.skymning, hands: KULLER.mockeln, boots: '#1F2740', helm: 'open', helmColour: '#4A5FA8', crest: KULLER.mossa, belt: KULLER.mockeln },
    'lia-mossa': { suit: '#5E8A4E', legs: '#3F6E3C', hands: '#A9C98F', boots: '#2E4A28', helm: 'open', helmColour: KULLER.mossa, shoulders: '#A9C98F', crest: KULLER.smorgul, belt: '#2E4A28' },
    'lia-blomster': { suit: KULLER.bjorkvit, legs: KULLER.mockeln, hands: KULLER.smorgul, boots: KULLER.skymning, helm: 'wreath', helmColour: KULLER.mossa, emblem: KULLER.smorgul, belt: KULLER.mockeln },
    /** A wetsuit with its hood, on water skis while the lake is cold (waterski/). */
    vatdrakt: { suit: '#20262D', legs: '#20262D', hands: '#20262D', boots: '#15191E', helm: 'open', helmColour: '#20262D', emblem: KULLER.mockeln },
    // the rare townsfolk (townsfolk/rare.ts)
    kraka: { suit: '#23262C', legs: '#1A1C21', hands: '#2F333B', boots: KULLER.smorgul, helm: 'cowl', helmColour: '#23262C', eyes: '#FFFFFF', beak: KULLER.smorgul, cape: '#2F333B' },
    glitter: { suit: GOLD, legs: '#C8932A', hands: KULLER.bjorkvit, boots: KULLER.kind, helm: 'eyemask', helmColour: KULLER.kind, eyes: '#FFFFFF', emblem: KULLER.kind, belt: KULLER.bjorkvit, shoulders: '#F2D27A' },
    rymd: { suit: KULLER.bjorkvit, legs: '#E4E0D8', hands: KULLER.falurott, boots: '#9AA3AB', helm: 'armor', helmColour: KULLER.bjorkvit, plate: KULLER.skymning, eyes: '#BFE3F2', chest: KULLER.mockeln, belt: '#9AA3AB', shoulders: KULLER.falurott },
    skymning: { suit: KULLER.skymning, legs: '#1F2740', hands: KULLER.kind, boots: KULLER.kind, helm: 'cowl', helmColour: '#1F2740', eyes: '#FFFFFF', emblem: KULLER.kind, belt: KULLER.kind },
} satisfies Record<string, Costume>;

export type CostumeId = keyof typeof COSTUMES;

/** The costume called `id`, or undefined for none or an unknown one. */
export const costumeOf = (id: string | undefined): Costume | undefined =>
    id && Object.hasOwn(COSTUMES, id) ? COSTUMES[id as CostumeId] : undefined;

/** The look a costume is built on: its suit for clothes, nothing in the hair, on the head or round the neck. */
export function suited(look: CharacterLook, c: Costume): CharacterLook {
    return { ...look, top: 'tshirt', jacket: c.suit, bottom: 'trousers', trousers: c.legs, style: 'buzz', hat: 'none', accessories: [] };
}

/** What figure.ts knows of the figure it is building, for the parts to fit. */
export interface CostumeFrame {
    k: number; top: number; R: number; yc: number; yb: number; base: number;
    jacketTop: number; eyeY: number; mouthY: number;
    /** the jacket's radius */
    J: number;
    DEPTH: number;
    /** z of the capsule's front at (x, y) */
    front: (x: number, y: number) => number;
    /** a part facing -z turned to the surface at (x, y), `out` metres off it */
    faceAt: (g: BufferGeometry, x: number, y: number, out?: number) => BufferGeometry;
    /** body bone */
    body: number;
}

type Add = (geo: BufferGeometry, colour: Color, bone: number) => void;

/** A lathe from a profile listed top to bottom. */
const latheDown = (pts: number[][], seg: number, start?: number, len?: number) =>
    new LatheGeometry(pts.slice().reverse().map(([r, y]) => new Vector2(r!, y!)), seg, start, len);

/** A dome from the top down to `y0` at radius r round the head's centre, then straight down to y1. */
function shellProfile(r: number, yc: number, y1: number) {
    const pts: number[][] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i / 8) * (Math.PI / 2); pts.push([r * Math.cos(a) + 1e-4, yc + r * Math.sin(a)]); }
    pts.push([r, y1]);
    return pts;
}

/** Puts on the costume's parts. The suit's colours are in the look already (suited). */
export function addCostume(add: Add, f: CostumeFrame, c: Costume) {
    const { k, R, yc, yb, base, jacketTop, eyeY, mouthY, J, DEPTH, body } = f;
    const col = (s: string) => new Color(s);
    const FRONT = Math.PI;   // a lathe's angle for the front (-z)

    // --- the head
    if (c.helm === 'open') {
        // a rounded helmet over the top of the head down to the brows, a rim round it, the face free
        const r = R + 0.025 * k, rim = f.top - 0.17 * k;
        const lo = Math.asin(Math.max(-1, Math.min(1, (rim - yc) / r)));
        const pts: number[][] = [];
        for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 - (i / 8) * (Math.PI / 2 - lo); pts.push([r * Math.cos(a) + 1e-4, yc + r * Math.sin(a)]); }
        add(latheDown(pts, 28).scale(1, 1, DEPTH), col(c.helmColour), body);
        const rr = r * Math.cos(lo);
        add(new TorusGeometry(rr, 0.016 * k, 6, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, rim, 0), new Color(c.helmColour).multiplyScalar(0.75), body);
        if (c.crest) {
            // a crest from the brow over the top to the back
            for (let i = 0; i <= 6; i++) {
                const a = -1.1 + (i / 6) * 2.2, y = yc + (r + 0.03 * k) * Math.cos(a), z = (r + 0.03 * k) * Math.sin(a) * DEPTH;
                add(new SphereGeometry(0.035 * k, 8, 6).scale(0.6, 1, 1).translate(0, y, z), col(c.crest), body);
            }
        }
    } else if (c.helm === 'wreath') {
        // a wreath of leaves round the head with flowers in it
        const y = f.top - 0.13 * k, r = Math.sqrt(Math.max((R + 0.02 * k) ** 2 - (y - yc) ** 2, 0)) + 0.01 * k;
        add(new TorusGeometry(r, 0.03 * k, 6, 24).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, y, 0), col(c.helmColour), body);
        const blooms = [KULLER.smorgul, KULLER.bjorkvit, KULLER.kind, '#9B7FD1'];
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            add(new SphereGeometry(0.03 * k, 8, 6).translate(Math.sin(a) * r, y + 0.012 * k, Math.cos(a) * r * DEPTH), col(blooms[i % 4]!), body);
        }
    } else if (c.helm === 'armor' || c.helm === 'mask') {
        const r = R + 0.03 * k;
        add(latheDown(shellProfile(r, yc, jacketTop - 0.012 * k), 28).scale(1, 1, DEPTH), col(c.helmColour), body);
        // the face plate: a band over the front from the brows to the chin
        const pr = r + 0.012 * k, w = c.helm === 'armor' ? 1.5 : 1.9;
        add(latheDown([[pr, eyeY + 0.075 * k], [pr + 0.004 * k, eyeY], [pr, mouthY - 0.06 * k]], 20, FRONT - w / 2, w).scale(1, 1, DEPTH), col(c.plate ?? c.helmColour), body);
        // eyes: slits on the plate
        const er = pr + 0.006 * k;
        for (const s of [1, -1]) {
            const x = s * 0.075 * k, z = -DEPTH * Math.sqrt(Math.max(er * er - x * x, 0));
            const eye = new BoxGeometry(0.07 * k, (c.helm === 'armor' ? 0.016 : 0.022) * k, 0.01 * k).rotateZ(s * (c.helm === 'armor' ? -0.12 : 0.08));
            add(eye.rotateY(-Math.atan2(x, -z / DEPTH)).translate(x, eyeY, z), col(c.eyes ?? '#FFFFFF'), body);
        }
        if (c.helm === 'mask') {
            // a grille over the mouth
            for (let i = 0; i < 3; i++) {
                const y = mouthY + (0.01 - i * 0.022) * k, z = -DEPTH * (er - 0.002 * k);
                add(new BoxGeometry(0.09 * k, 0.008 * k, 0.01 * k).translate(0, y, z), col('#2A2E32'), body);
            }
        } else {
            // the armour's mouth line
            add(new BoxGeometry(0.07 * k, 0.007 * k, 0.01 * k).translate(0, mouthY - 0.005 * k, -DEPTH * er), col(c.helmColour), body);
        }
    } else {
        // an eye mask, or a cowl over the head with the mask in it; lenses over the eyes
        if (c.helm === 'cowl') {
            const r = R + 0.02 * k;
            add(new SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(0.32).scale(1, 1, DEPTH).translate(0, yc, 0), col(c.helmColour), body);
        }
        const br = R + 0.012 * k;
        add(latheDown([[br, eyeY + 0.038 * k], [br + 0.003 * k, eyeY], [br, eyeY - 0.032 * k]], 28).scale(1, 1, DEPTH), col(c.helmColour), body);
        for (const s of [1, -1]) {
            const g = new SphereGeometry(1, 10, 6).scale(0.032 * k, 0.022 * k, 0.006 * k).rotateZ(s * -0.25);
            add(f.faceAt(g, s * 0.082 * k, eyeY + 0.002 * k, 0.017 * k), col(c.eyes ?? '#FFFFFF'), body);
        }
    }

    if (c.beak) add(f.faceAt(new ConeGeometry(0.065 * k, 0.24 * k, 10).rotateX(-Math.PI / 2).scale(1.1, 0.75, 1), 0, (eyeY + mouthY) / 2 - 0.005 * k, 0.1 * k), col(c.beak), body);

    // --- hood and cape (the back is +z, a lathe's angle 0)
    if (c.hood) {
        const r = R + 0.06 * k;
        add(latheDown(shellProfile(r, yc + 0.01 * k, jacketTop - 0.03 * k), 24, FRONT + 1.05, Math.PI * 2 - 2.1).scale(1, 1, DEPTH + 0.04), col(c.hood), body);
    }
    if (c.cape) {
        const pts = [[J + 0.03 * k, jacketTop + 0.01 * k], [J + 0.05 * k, jacketTop - 0.1 * k], [J + 0.1 * k, yb - 0.1 * k], [J + 0.15 * k, base + 0.03 * k]];
        // both sides of the cloth: one lathe facing out, one in
        add(latheDown(pts, 16, -1.35, 2.7).scale(1, 1, DEPTH + 0.05), col(c.cape), body);
        add(new LatheGeometry(pts.map(([r, y]) => new Vector2(r! - 0.006 * k, y!)), 16, -1.35, 2.7).scale(1, 1, DEPTH + 0.05), new Color(c.cape).multiplyScalar(0.8), body);
        // a clasp at the neck
        add(new TorusGeometry(J + 0.02 * k, 0.016 * k, 6, 24).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, jacketTop + 0.005 * k, 0), new Color(c.cape).multiplyScalar(0.7), body);
    }

    // --- the chest, the belt and the shoulders
    const chestY = jacketTop - 0.2 * k;
    if (c.chest) {
        add(f.faceAt(new CylinderGeometry(0.05 * k, 0.05 * k, 0.012 * k, 18).rotateX(Math.PI / 2), 0, chestY, 0.016 * k), col(c.plate ?? GOLD), body);
        add(f.faceAt(new CylinderGeometry(0.036 * k, 0.036 * k, 0.012 * k, 18).rotateX(Math.PI / 2), 0, chestY, 0.022 * k), col(c.chest), body);
    }
    if (c.emblem) {
        add(f.faceAt(new BoxGeometry(0.07 * k, 0.07 * k, 0.01 * k).rotateZ(Math.PI / 4), 0, chestY, 0.016 * k), col(c.emblem), body);
    }
    if (c.belt) {
        add(new TorusGeometry(J + 0.006 * k, 0.02 * k, 6, 28).rotateX(Math.PI / 2).scale(1, 1, DEPTH).translate(0, yb - 0.035 * k, 0), col(c.belt), body);
    }
    if (c.shoulders) {
        for (const s of [1, -1]) {
            add(new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.075 * k, 0.05 * k, 0.09 * k).translate(s * (J - 0.04 * k), jacketTop - 0.035 * k, 0), col(c.shoulders), body);
        }
    }
}
