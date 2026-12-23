import { BoxGeometry, Color, CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { joined, painted, placed, rod } from '../world/painted.ts';

type V = [number, number, number];
const oval = (at: V, size: V, colour: string, turn: V = [0, 0, 0]) =>
    placed(painted(new SphereGeometry(1, 6, 4), colour), at, size, turn);
const stick = (a: V, b: V, r: number, colour: string) =>
    painted(rod(new Vector3(...a), new Vector3(...b), r, 6), colour);

/** Nose towards +x. Vertical bars and orange fins on the perch, long jaw and flecks on the pike. */
export function fishModel(pike: boolean) {
    const fin = pike ? '#9a833a' : '#dc6026';
    const body = placed(painted(new SphereGeometry(1, 20, 8), '#808747'), [0, 0, 0], [0.38, pike ? 0.073 : 0.15, pike ? 0.06 : 0.082]);
    const pos = body.attributes.position, colours = body.attributes.color;
    const back = new Color(pike ? '#485133' : '#4e602d'), belly = new Color('#e6d49a'), c = new Color();
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const mark = pike ? Math.sin(72 * x + 120 * y) > 0.6 : Math.abs(Math.sin(26 * x)) < 0.42;
        c.copy(back).lerp(belly, Math.max(0, Math.min(1, 0.38 - y * (pike ? 6 : 3.2))));
        if (mark && y > -0.035) c.multiplyScalar(pike ? 1.65 : 0.4);
        colours.setXYZ(i, c.r, c.g, c.b);
    }
    const parts = [body, oval([pike ? -0.2 : -0.04, pike ? 0.073 : 0.14, 0], [0.1, 0.048, 0.009], '#666c32', [0, 0, -0.32])];
    if (pike) parts.push(oval([0.36, -0.015, 0], [0.11, 0.029, 0.038], '#a6a362'));
    for (const sign of [-1, 1]) {
        const cheek = sign * (pike ? 0.04 : 0.059);
        parts.push(
            oval([0.263, 0.023, cheek], [0.022, 0.022, 0.009], '#f2ce55'),
            oval([0.269, 0.023, cheek + sign * 0.007], [0.013, 0.013, 0.006], '#1d251b'),
            oval([-0.038, pike ? -0.05 : -0.096, cheek], [0.085, 0.028, 0.01], fin, [0, sign * 0.38, 0.29]),
            oval([-0.399, sign * 0.038, 0], [0.108, 0.043, 0.014], fin, [0, 0, -sign * 0.53]),
        );
    }
    return joined(parts);
}

/** Plants are scaled vertically to the waterline at their roots. */
export function plant(pads: boolean) {
    const parts: BufferGeometry[] = [];
    for (let i = 0; i < (pads ? 4 : 11); i++) {
        const a = i * 2.4, r = 0.19 + i * 0.04, x = r * Math.cos(a), z = r * Math.sin(a);
        const h = pads ? 0.985 : 1.1 + 0.22 * Math.sin(a);
        const colour = pads ? '#537636' : i % 2 ? '#76833b' : '#a59952';
        parts.push(stick([x * 0.52, -0.08, z * 0.52], [x, h, z], pads ? 0.011 : 0.016, colour));
        if (pads) {
            const leaf = new CylinderGeometry(0.165, 0.165, 0.009, 14, 1, false, a, 5.86);
            parts.push(painted(leaf.translate(x, h, z), i % 2 ? '#587830' : '#819d3f'));
        } else parts.push(oval([x * 1.17, h * 0.7, z], [0.024, 0.28, 0.008], colour, [0, a, -0.3]));
    }
    return joined(parts);
}

export function sunkenLog() {
    return joined([
        stick([-1.26, 0.1, 0], [1.26, 0.1, 0], 0.17, '#60412a'),
        stick([-1.27, 0.1, 0], [1.27, 0.1, 0], 0.129, '#aa8152'),
        stick([0.4, 0.1, 0], [0.83, 0.51, 0.22], 0.062, '#553c2b'),
        stick([-0.68, 0.1, 0], [-0.85, 0.19, -0.41], 0.05, '#553c2b'),
        oval([-0.26, 0.23, 0], [0.56, 0.065, 0.13], '#515a2d'),
    ]);
}

export function lostPaddle() {
    return joined([
        stick([-0.7, 0.08, 0], [0.5, 0.08, 0], 0.028, '#bf8540'),
        stick([-0.7, 0.08, -0.095], [-0.7, 0.08, 0.095], 0.039, '#9d4c22'),
        oval([0.56, 0.08, 0], [0.3, 0.025, 0.118], '#ffa832'),
    ]);
}

export function toyBoat() {
    return joined([
        oval([0, 0.085, 0], [0.34, 0.12, 0.16], '#c83826'),
        painted(new BoxGeometry(0.22, 0.135, 0.2).translate(-0.02, 0.235, 0), '#fff4bd'),
        painted(new BoxGeometry(0.27, 0.025, 0.23).translate(-0.02, 0.31, 0), '#295584'),
        stick([-0.074, 0.31, 0], [-0.074, 0.4, 0], 0.042, '#c83826'),
    ]);
}

/** A pale seam of quartz through a dark stone. */
export function stripedStone() {
    const stone = painted(new SphereGeometry(1, 16, 12), '#545458');
    const p = stone.attributes.position, c = stone.attributes.color;
    for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) - 0.18 * p.getY(i) + 0.15 * p.getZ(i);
        if (Math.abs(a) < 0.19 || Math.abs(a - 0.55) < 0.105) c.setXYZ(i, 0.92, 0.85, 0.69);
    }
    return placed(stone, [0, 0.065, 0], [0.39, 0.25, 0.3]);
}
