import { BoxGeometry, Color, CylinderGeometry, SphereGeometry, Vector3, BufferGeometry, Float32BufferAttribute } from 'three';
import { joined, painted, placed, rod } from '../world/painted.ts';

type V = [number, number, number];
const oval = (at: V, size: V, colour: string, turn: V = [0, 0, 0]) =>
    placed(painted(new SphereGeometry(1, 6, 4), colour), at, size, turn);
const stick = (a: V, b: V, r: number, colour: string) =>
    painted(rod(new Vector3(...a), new Vector3(...b), r, 6), colour);

// From the nose back, each section gives x, the back, belly and half breadth.
// The pike's jaw widens again towards its tip, below the line of the eye.
type Section = [number, number, number, number];
const jaw: Section[] = [
    [0.47, -0.02, -0.02, 0], [0.463, -0.008, -0.032, 0.029], [0.44, -0.006, -0.038, 0.039],
    [0.425, -0.005, -0.04, 0.039], [0.394, -0.004, -0.042, 0.037], [0.35, 0.009, -0.046, 0.035], [0.311, 0.036, -0.052, 0.041],
    [0.28, 0.05, -0.058, 0.047], [0.236, 0.06, -0.065, 0.052], [0.19, 0.064, -0.071, 0.053],
    [0.13, 0.07, -0.076, 0.058], [0.045, 0.074, -0.077, 0.061], [-0.06, 0.07, -0.071, 0.058],
    [-0.15, 0.063, -0.06, 0.049], [-0.22, 0.054, -0.049, 0.041], [-0.28, 0.034, -0.034, 0.026],
    [-0.332, 0.026, -0.026, 0.016], [-0.365, 0, 0, 0],
];
const arch: Section[] = [
    [0.38, -0.018, -0.018, 0], [0.372, 0.001, -0.037, 0.024], [0.346, 0.021, -0.055, 0.036],
    [0.306, 0.053, -0.077, 0.047], [0.26, 0.084, -0.096, 0.061], [0.212, 0.11, -0.116, 0.07],
    [0.16, 0.144, -0.129, 0.079], [0.1, 0.164, -0.133, 0.084], [0.03, 0.17, -0.129, 0.085],
    [-0.045, 0.161, -0.117, 0.078], [-0.12, 0.13, -0.098, 0.064], [-0.18, 0.099, -0.078, 0.05],
    [-0.248, 0.06, -0.051, 0.034], [-0.297, 0.039, -0.036, 0.024], [-0.33, 0.033, -0.03, 0.017],
    [-0.365, 0, 0, 0],
];

// A thin fan, with the rim shared between its two faces.
function fan(x: number, y: number, colour: string, ...rim: number[]) {
    const points = [];
    for (let i = 0; i < rim.length; i += 2) {
        const j = (i + 2) % rim.length;
        points.push(x, y, 0.004, rim[i]!, rim[i + 1]!, 0, rim[j]!, rim[j + 1]!, 0,
            x, y, -0.004, rim[j]!, rim[j + 1]!, 0, rim[i]!, rim[i + 1]!, 0);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    return painted(g, colour);
}

/** Nose towards +x. Use the sphere's rings as cross sections, with one continuous skin. */
export function fishModel(pike: boolean) {
    const fin = pike ? '#ad883d' : '#e55c22', dorsal = pike ? '#868343' : '#838844';
    const rows = pike ? jaw : arch;
    const body = painted(new SphereGeometry(1, 12, rows.length - 1), '#ffffff');
    const pos = body.attributes.position, colours = body.attributes.color;
    const back = new Color('#354929'), side = new Color(pike ? '#778545' : '#b0b343');
    const belly = new Color('#efe1ac'), c = new Color();
    for (let i = 0; i < pos.count; i++) {
        const [x, top, bottom, width] = rows[Math.floor(i / 13)]!;
        const angle = (i % 13) * Math.PI / 6, h = Math.cos(angle);
        pos.setXYZ(i, x, bottom + (top - bottom) * (1 + h) / 2, width * Math.sin(angle));
        c.copy(side).lerp(h > 0 ? back : belly, h * h);
        colours.setXYZ(i, c.r, c.g, c.b);
    }
    body.computeVertexNormals();
    const parts = [body, fan(-0.385, 0, fin, -0.31, 0.021, -0.465, 0.113, -0.5, 0.112,
        -0.453, 0, -0.5, -0.112, -0.465, -0.113, -0.31, -0.021)];
    if (pike) {
        parts.push(fan(-0.229, 0.065, dorsal, -0.136, 0.046, -0.19, 0.11, -0.22, 0.132, -0.277, 0.13,
            -0.306, 0.104, -0.29, 0.088, -0.269, 0.065, -0.272, 0.024, -0.194, 0.04));
    } else {
        parts.push(
            fan(0.034, 0.176, dorsal, 0.154, 0.119, 0.111, 0.259, 0.087, 0.237,
                0.067, 0.273, 0.048, 0.242, 0.024, 0.266, 0.005, 0.232, -0.019, 0.25,
                -0.032, 0.21, -0.063, 0.225, -0.097, 0.125),
            fan(-0.166, 0.119, dorsal, -0.095, 0.115, -0.152, 0.181,
                -0.222, 0.134, -0.202, 0.066),
        );
    }
    const a = pike ? -0.22 : -0.16, b = pike ? -0.05 : -0.088;
    parts.push(fan(a, b - 0.012, fin, a + 0.063, b + 0.028, a - 0.05, b + 0.039,
        a - 0.085, b - 0.042, a - 0.033, b - 0.061));
    for (const sign of [-1, 1]) {
        const x = pike ? 0.288 : 0.272, y = pike ? 0.021 : 0.026, z = sign * (pike ? 0.039 : 0.055);
        const r = pike ? 0.014 : 0.023;
        parts.push(
            oval([x, y, z], [r, r, 0.009], '#ffcf52'),
            oval([x + 0.003, y, z + sign * 0.007], [r * 0.59, r * 0.59, 0.005], '#19231b'),
            oval([0.081, pike ? -0.05 : -0.094, sign * (pike ? 0.057 : 0.078)],
                [0.082, 0.025, 0.006], fin, [0, sign * 0.42, 0.42]),
        );
    }
    const skin = body.index!.count;
    const fish = joined(parts);
    fish.setAttribute('flank', new Float32BufferAttribute(new Float32Array(fish.attributes.position.count).fill(1, 0, skin), 1));
    return fish;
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
