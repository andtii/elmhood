// The things the quests' snags bring (twists.ts): a watering can, a ladder, a bag on the wind, a toy
// car with a teddy in it, a snowdrift over a hydrant, a book up a tree, Sigge the dog and a duckling.
// Built from models.ts's shared shapes and colours.
import { Group } from 'three';
import { BOX, CONE, CYL, SPHERE, makeErrand, makeItem, mat, part } from './models.ts';
import type { Tool } from './twists.ts';

/** A thing to fetch, standing on the ground. */
export function makeTool(t: Tool): Group {
    const grp = new Group();
    if (t === 'kanna') {
        const green = mat('#6FA36B', 0.5);
        grp.add(part(CYL, green, 0, 0.17, 0, 0.13, 0.32, 0.13));
        grp.add(part(CYL, green, 0.2, 0.26, 0, 0.025, 0.36, 0.025, 0, 0, -0.9));
        grp.add(part(CYL, mat('#4E7D4B', 0.5), 0.34, 0.38, 0, 0.045, 0.04, 0.045, 0, 0, -0.9));
        grp.add(part(CYL, green, -0.02, 0.36, 0, 0.012, 0.22, 0.012, 0, 0, Math.PI / 2));
    } else if (t === 'stege') {
        const wood = mat('#B88A55');
        // lying against a post: two rails and rungs, leant back
        const l = new Group();
        for (const s of [1, -1]) l.add(part(BOX, wood, s * 0.22, 1.2, 0, 0.05, 2.4, 0.05));
        for (let i = 0; i < 7; i++) l.add(part(BOX, wood, 0, 0.25 + i * 0.32, 0, 0.44, 0.04, 0.04));
        l.rotation.x = -0.25;
        grp.add(l);
    } else {
        grp.add(part(BOX, mat('#C9503A', 0.5), 0, 0.2, 0, 0.3, 0.4, 0.18));
    }
    return grp;
}

/** What blows or rolls away: a white bag, or a red toy car with a teddy in it. */
export function makeRunaway(what: 'pase' | 'nalle'): Group {
    const grp = new Group();
    if (what === 'pase') {
        const white = mat('#F4F1EA', 0.9);
        grp.add(part(SPHERE, white, 0, 0.25, 0, 0.2, 0.24, 0.17));
        grp.add(part(CONE, white, 0, 0.53, 0, 0.07, 0.14, 0.07));
        for (const s of [1, -1]) grp.add(part(SPHERE, white, s * 0.07, 0.62, 0, 0.04, 0.05, 0.02));
    } else {
        grp.add(part(BOX, mat('#C9503A', 0.4), 0, 0.14, 0, 0.32, 0.1, 0.55));
        grp.add(part(BOX, mat('#F2C14E', 0.4), 0, 0.22, 0.12, 0.28, 0.06, 0.2));
        for (const [x, z] of [[0.17, 0.18], [-0.17, 0.18], [0.17, -0.18], [-0.17, -0.18]]) grp.add(part(CYL, mat('#2E3A5C'), x!, 0.07, z!, 0.07, 0.04, 0.07, 0, 0, Math.PI / 2));
        const t = makeItem('nalle');
        t.position.set(0, 0.17, -0.06);
        grp.add(t);
    }
    return grp;
}

/** A snowdrift with the top of a hydrant peeping out. */
export function makeDrift(): Group {
    const grp = new Group();
    grp.add(part(SPHERE, mat('#F6F8FA', 0.95), 0, 0, 0, 0.9, 0.55, 0.8));
    const h = makeErrand('brandpost');
    h.position.y = -0.3;
    grp.add(h);
    return grp;
}

/** A book stuck on a branch, `h` metres up, with a branch under it. */
export function makeBookUp(h: number): Group {
    const grp = new Group();
    const b = makeItem('bok', 1);
    b.position.y = h; b.rotation.z = 0.3;
    grp.add(b);
    grp.add(part(CYL, mat('#6B4A2E'), 0.4, h - 0.05, 0, 0.05, 1.4, 0.05, 0, 0, 1.2));
    return grp;
}

/** Sigge the dog, or a duckling: front towards -z; legs (dog) or feet that move as it goes. */
export function makeFollower(who: 'hund' | 'ankunge'): { g: Group; legs: Group[]; tail: Group | null } {
    const grp = new Group(), legs: Group[] = [];
    let tail: Group | null = null;
    if (who === 'hund') {
        const fur = mat('#A8743F', 1), dark = mat('#5A3A22', 1);
        grp.add(part(SPHERE, fur, 0, 0.36, 0, 0.17, 0.16, 0.32));
        grp.add(part(SPHERE, fur, 0, 0.52, -0.32, 0.13, 0.12, 0.13));
        grp.add(part(SPHERE, mat('#E3C9A0', 1), 0, 0.48, -0.43, 0.07, 0.055, 0.07));
        grp.add(part(SPHERE, mat('#222', 0.4), 0, 0.5, -0.5, 0.025, 0.02, 0.02));
        for (const s of [1, -1]) grp.add(part(SPHERE, dark, s * 0.1, 0.58, -0.28, 0.04, 0.09, 0.03, 0, 0, s * 0.3));
        grp.add(part(BOX, mat('#C9503A'), 0, 0.44, -0.24, 0.2, 0.04, 0.05));
        for (const [x, z] of [[0.09, -0.2], [-0.09, -0.2], [0.09, 0.2], [-0.09, 0.2]]) {
            const leg = new Group();
            leg.position.set(x!, 0.3, z!);
            leg.add(part(CYL, fur, 0, -0.15, 0, 0.035, 0.3, 0.035));
            grp.add(leg); legs.push(leg);
        }
        tail = new Group();
        tail.position.set(0, 0.45, 0.3);
        tail.add(part(CYL, fur, 0, 0.1, 0.04, 0.025, 0.22, 0.025, 0.5));
        grp.add(tail);
    } else {
        const yellow = mat('#F2D04E', 1);
        grp.add(part(SPHERE, yellow, 0, 0.09, 0, 0.08, 0.07, 0.1));
        grp.add(part(SPHERE, yellow, 0, 0.18, -0.07, 0.055, 0.055, 0.055));
        grp.add(part(BOX, mat('#E8902A'), 0, 0.17, -0.13, 0.035, 0.015, 0.045));
        for (const s of [1, -1]) grp.add(part(SPHERE, mat('#222', 0.4), s * 0.035, 0.2, -0.11, 0.01, 0.01, 0.01));
        for (const s of [1, -1]) {
            const leg = new Group();
            leg.position.set(s * 0.035, 0.03, 0);
            leg.add(part(BOX, mat('#E8902A'), 0, -0.02, -0.02, 0.04, 0.01, 0.05));
            grp.add(leg); legs.push(leg);
        }
    }
    return { g: grp, legs, tail };
}
