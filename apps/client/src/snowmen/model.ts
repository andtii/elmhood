// The snowman: three balls of snow, coal eyes, smile and buttons, a carrot nose, stick arms, and a
// knitted scarf and hat in the resident's colours. Feet at 0, facing −z like a Kuller figure, as tall
// as one. Three parts so the hat and scarf take an instance colour and the throwing arm can swing;
// the ball and the puff of snow are a ball each. All in the figures' toon material (kuller/material.ts).
import { Color, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { joined, painted, rod } from '../world/painted.ts';

const SNOW = '#f3f6fa', COAL = '#26262b', CARROT = '#ef7a22', WOOD = '#6b4a2e', WHITE = '#ffffff';

/** Where the right arm turns (its shoulder), in the snowman's frame. */
export const SHOULDER = new Vector3(-0.27, 1.1, 0);
/** The hand at the end of the right arm, from the shoulder, with the arm hanging out to the side. */
export const HAND = new Vector3(-0.42, 0.2, 0);

const ball = (r: number, y: number, w = 10, h = 8) => new SphereGeometry(r, w, h).translate(0, y, 0);

/** On the middle ball's front, `a` rad up from its middle (r 0.31 at 1.0). */
function onMiddle(a: number, out = 0.01): [number, number] {
    const r = 0.31 + out;
    return [1.0 + Math.sin(a) * r, -Math.cos(a) * r];
}

/** Snow, coal, carrot and the left arm: never changes colour. */
export function snowmanBody(): BufferGeometry {
    const parts: BufferGeometry[] = [
        painted(ball(0.42, 0.38, 12, 9).scale(1, 0.92, 1), SNOW),
        painted(ball(0.31, 1.0), SNOW),
        painted(ball(0.22, 1.46), SNOW),
    ];
    // eyes and a smile of coal on the head (r 0.22 at 1.46), facing −z
    const onHead = (x: number, y: number) => {
        const z = -Math.sqrt(Math.max(0, 0.22 * 0.22 - x * x - (y - 1.46) ** 2)) - 0.005;
        return new SphereGeometry(0.028, 5, 4).translate(x, y, z);
    };
    parts.push(painted(onHead(-0.075, 1.52), COAL), painted(onHead(0.075, 1.52), COAL));
    // a smile: lowest in the middle, the corners turned up
    for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.42;
        parts.push(painted(onHead(Math.sin(a) * 0.105, 1.37 + (1 - Math.cos(a)) * 0.11), COAL));
    }
    // buttons
    for (const a of [-0.35, 0, 0.35]) {
        const [y, z] = onMiddle(a);
        parts.push(painted(new SphereGeometry(0.035, 5, 4).translate(0, y, z), COAL));
    }
    // the carrot, pointing ahead
    parts.push(painted(new ConeGeometry(0.045, 0.24, 7).rotateX(-Math.PI / 2).translate(0, 1.46, -0.33), CARROT));
    // the left arm, a stick held out and up a little, with two twigs at its end
    const l0 = new Vector3(0.27, 1.1, 0), l1 = new Vector3(0.68, 1.34, 0.02);
    parts.push(painted(rod(l0, l1, 0.022), WOOD));
    parts.push(painted(rod(l1, l1.clone().add(new Vector3(0.1, 0.1, 0)), 0.014), WOOD));
    parts.push(painted(rod(l1, l1.clone().add(new Vector3(0.12, -0.02, -0.03)), 0.014), WOOD));
    return joined(parts);
}

/** The scarf and the hat: white, for the instance colour. */
export function snowmanClothes(): BufferGeometry {
    return joined([
        // the scarf round the neck, and its end hanging down the front
        painted(new TorusGeometry(0.19, 0.055, 6, 14).rotateX(Math.PI / 2).translate(0, 1.27, 0), WHITE),
        painted(new CylinderGeometry(0.06, 0.06, 0.32, 5).scale(1, 1, 0.35).translate(0.11, 1.12, -0.27).rotateZ(0.04), WHITE),
        // a knitted hat with a folded rim and a bobble
        painted(new SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1).translate(0, 1.56, 0), WHITE),
        painted(new CylinderGeometry(0.205, 0.205, 0.07, 12).translate(0, 1.58, 0), WHITE),
        painted(ball(0.065, 1.83, 7, 5), WHITE),
    ]);
}

/** The right arm, from its shoulder at the origin out to the side (−x), with two twigs. */
export function snowmanArm(): BufferGeometry {
    const a = new Vector3(0, 0, 0), b = HAND.clone();
    return joined([
        painted(rod(a, b, 0.022), WOOD),
        painted(rod(b, b.clone().add(new Vector3(-0.1, 0.1, 0)), 0.014), WOOD),
        painted(rod(b, b.clone().add(new Vector3(-0.12, -0.02, -0.03)), 0.014), WOOD),
    ]);
}

/** A snowball (r 0.09). */
export const snowball = () => painted(new SphereGeometry(0.09, 8, 6), SNOW);

/** A bit of a puff of snow (r 1: scaled by the instance). */
export const puffBit = () => painted(new SphereGeometry(1, 6, 4), SNOW);

/** Scarf and hat colours, warm and plain; picked by the resident's number. */
export const KNITS = ['#d23b3b', '#2f6fbf', '#3a9a5b', '#e0a52a', '#8a4bb0', '#e46a9a', '#2aa6a6'].map((c) => new Color(c));
