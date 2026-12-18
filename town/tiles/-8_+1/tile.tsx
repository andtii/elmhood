// Hand-placed things for tile -8_+1: OakValley bowling (made up; measures in oakvalley.ts), a
// dark box of a hall with its name over the glass doors, the car park before it with painted bays,
// the bicycle hoops by the way in, a sign by the road; and inside, what one sees on coming in: the
// yellow path on the floor to the ball rack straight ahead under its lit sign, the counter to the
// right, then the seats behind the eight lanes (the lanes, pins and screens are the game's,
// bowling/ in the client), the ball returns between them, a lounge along the south wall. No terrace.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import { LocalFrame, MeshBuilder, Signs, bench, bikeHoops, flowerBarrel, frameBox, litterBin, tallLamp, type SignStyle, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { BACK_X, CEIL, COUNTER, DOOR_W, DOOR_Z, FLOOR, FOUL_X, HEIGHT, LANES, LANE_LEN, LANE_W, RACK, RACK_LEN, WALL, X0, X1, Z0, Z1, laneZ } from './oakvalley.ts';

const C = (h: string) => new Color(h);
const SLATE = C('#2b3242'), STRIPE = C('#f08a24'), ROOF = C('#4a4d52'), WOOD = C('#8a5a35'), NAVY = C('#1c2550'), CARPET = C('#1a1f3d'), CEILING = C('#11152a');
const STEEL = C('#6d737c'), DARK = C('#202226'), TOP = C('#e9e4da'), ASPHALT = C('#3a3c40'), PAVING = C('#9a978f'), PAINT = C('#f2f2ee'), PATH = C('#ffcf2a');
const SEATS = [C('#e0662f'), C('#2fb3a8')];
const BALL_COLOURS = ['#ff6fae', '#ffd23f', '#3ccf6e', '#2f8cff', '#9b5cff', '#e0402f'];

/** The name, yellow on navy with a pin and a ball. */
const nameSign: SignStyle = { bg: '#1c2550', draw: (c, w, h) => {
    c.fillStyle = '#ffd23f'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `800 ${h * 0.5}px Fredoka, Nunito, Helvetica, Arial, sans-serif`;
    c.fillText('OakValley', h * 0.9, h * 0.42, w - h * 1.2);
    c.fillStyle = '#ffffff'; c.font = `600 ${h * 0.24}px Nunito, Helvetica, Arial, sans-serif`;
    c.fillText('B O W L I N G', h * 0.95, h * 0.8, w - h * 1.2);
    // a pin and a ball before the name
    c.fillStyle = '#f6f3ec'; c.beginPath(); c.ellipse(h * 0.4, h * 0.55, h * 0.13, h * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(h * 0.4, h * 0.2, h * 0.08, h * 0.1, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d0202a'; c.fillRect(h * 0.31, h * 0.29, h * 0.18, h * 0.04);
    c.fillStyle = '#2f8cff'; c.beginPath(); c.arc(h * 0.62, h * 0.74, h * 0.15, 0, Math.PI * 2); c.fill();
} };
/** Over the rack: where the balls are. */
const rackSign: SignStyle = { bg: '#ffd23f', draw: (c, w, h) => {
    c.fillStyle = '#1c2550'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${h * 0.4}px Fredoka, Nunito, Helvetica, Arial, sans-serif`;
    c.fillText('VÄLJ KLOT HÄR', w / 2, h * 0.4, w * 0.94);
    c.strokeStyle = '#1c2550'; c.lineWidth = h * 0.025;
    for (let i = 0; i < 6; i++) { c.fillStyle = BALL_COLOURS[i]!; c.beginPath(); c.arc(w * (0.2 + i * 0.12), h * 0.78, h * 0.12, 0, Math.PI * 2); c.fill(); c.stroke(); }
} };
const plainSign = (text: string, bg: string, fg: string): SignStyle => ({ bg, fg, font: 'Fredoka, Nunito, Helvetica, Arial, sans-serif', weight: '800', lines: [{ text }] });

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.topAt, month: Number(environment.date.slice(5, 7)) };
    const glow = new MeshBuilder(), glass = new MeshBuilder(), signs = new Signs(), lamps: Lamp[] = [];
    const m = b.m, s = b.solid, h = ctx.props.heightAt;
    /** The floor's frame: P(x, z, y) is world (x, FLOOR + y, z). */
    const W = new LocalFrame(0, 0, 0, FLOOR);
    const box = (mb: MeshBuilder, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, col: Color) => frameBox(mb, W, x0, x1, z0, z1, y0, y1, col);
    /** Solid and drawn. */
    const both = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, col: Color) => { box(m, x0, x1, z0, z1, y0, y1, col); box(s, x0, x1, z0, z1, y0, y1, col); };
    const ix0 = X0 + WALL, ix1 = X1 - WALL, iz0 = Z0 + WALL, iz1 = Z1 - WALL;

    // ---- the box: walls from below the ground to the roof, the way in left open
    const low = Math.min(h(X0, Z0), h(X1, Z0), h(X0, Z1), h(X1, Z1)) - FLOOR - 0.3;
    both(X0, X1, Z0, iz0, low, HEIGHT, SLATE);
    both(X0, X1, iz1, Z1, low, HEIGHT, SLATE);
    both(X0, ix0, iz0, iz1, low, HEIGHT, SLATE);
    const d0 = DOOR_Z - DOOR_W / 2, d1 = DOOR_Z + DOOR_W / 2, g0 = DOOR_Z - 4.5, g1 = DOOR_Z + 4.5;
    both(ix1, X1, iz0, g0, low, HEIGHT, SLATE);
    both(ix1, X1, g1, iz1, low, HEIGHT, SLATE);
    both(ix1, X1, g0, g1, 2.8, HEIGHT, SLATE);
    both(ix1, X1, g0, g1, low, 0, SLATE);
    // the glazed front either side of the doors (the hall layer draws the sliding doors themselves)
    for (const [a, c] of [[g0, d0], [d1, g1]] as const) {
        glass.quad(W.P(X1 - 0.12, a, 0), W.P(X1 - 0.12, c, 0), W.P(X1 - 0.12, c, 2.8), W.P(X1 - 0.12, a, 2.8), C('#9fc4d8'), [1, 0, 0]);
        box(s, ix1, X1, a, c, 0, 2.8, DARK);
        for (const z of [a, c]) box(m, ix1, X1 + 0.02, z - 0.05, z + 0.05, 0, 2.8, DARK);
    }
    box(m, ix1, X1 + 0.02, g0, g1, 2.75, 2.85, DARK);
    // the orange band round the top, the wood round the way in, the roof and its edge
    for (const [x0, x1, z0, z1] of [[X0 - 0.03, X1 + 0.03, Z0 - 0.03, Z0], [X0 - 0.03, X1 + 0.03, Z1, Z1 + 0.03], [X0 - 0.03, X0, Z0, Z1], [X1, X1 + 0.03, Z0, Z1]] as const) box(m, x0, x1, z0, z1, HEIGHT - 1.1, HEIGHT - 0.8, STRIPE);
    box(m, X1, X1 + 0.06, g0 - 0.6, g0, 0, HEIGHT - 1.1, WOOD);
    box(m, X1, X1 + 0.06, g1, g1 + 0.6, 0, HEIGHT - 1.1, WOOD);
    box(m, X0, X1, Z0, Z1, HEIGHT - 0.05, HEIGHT, ROOF);
    for (const [x0, x1, z0, z1] of [[X0, X1, Z0, Z0 + 0.25], [X0, X1, Z1 - 0.25, Z1], [X0, X0 + 0.25, Z0, Z1], [X1 - 0.25, X1, Z0, Z1]] as const) box(m, x0, x1, z0, z1, HEIGHT, HEIGHT + 0.4, SLATE);
    // a canopy over the way in
    box(m, X1, X1 + 2.2, g0, g1, 2.95, 3.1, DARK);
    for (let i = 0; i < 8; i++) glow.quad(W.P(X1 + 0.3 + (i % 4) * 0.5, DOOR_Z - 3 + Math.floor(i / 4) * 6, 2.94), W.P(X1 + 0.5 + (i % 4) * 0.5, DOOR_Z - 3 + Math.floor(i / 4) * 6, 2.94), W.P(X1 + 0.5 + (i % 4) * 0.5, DOOR_Z - 2.6 + Math.floor(i / 4) * 6, 2.94), W.P(X1 + 0.3 + (i % 4) * 0.5, DOOR_Z - 2.6 + Math.floor(i / 4) * 6, 2.94), C('#fff3d0'), [0, -1, 0]);
    signs.add([W.P(X1 + 0.08, DOOR_Z + 5, 3.3), W.P(X1 + 0.08, DOOR_Z - 5, 3.3)], 1.5, nameSign);
    signs.add([W.P(X0 + 4, Z1 + 0.08, 3.4), W.P(X0 + 16, Z1 + 0.08, 3.4)], 1.5, nameSign);

    // ---- inside: the floor, the ceiling with its light, the walls' colours
    box(s, ix0, ix1, iz0, iz1, -0.6, 0, CARPET);
    box(m, ix0, ix1, iz0, iz1, -0.02, 0, CARPET);
    // the front room's floor lighter, where one comes in
    box(m, FOUL_X + 4.6, ix1, iz0, iz1, -0.01, 0.002, C('#2a3158'));
    box(m, ix0, ix1, iz0, iz1, CEIL, CEIL + 0.05, CEILING);
    for (const [x0, x1, z0, z1] of [[ix0, ix1, iz0, iz0 + 0.02], [ix0, ix1, iz1 - 0.02, iz1], [ix0, ix0 + 0.02, iz0, iz1], [ix1 - 0.02, ix1, iz0, iz1]] as const) box(m, x0, x1, z0, z1, 0, CEIL, NAVY);
    // light strips over every lane and round the front room
    for (let i = 0; i < LANES; i++) { const z = laneZ(i); glow.quad(W.P(FOUL_X - LANE_LEN + 1, z - 0.06, CEIL - 0.01), W.P(FOUL_X + 3, z - 0.06, CEIL - 0.01), W.P(FOUL_X + 3, z + 0.06, CEIL - 0.01), W.P(FOUL_X - LANE_LEN + 1, z + 0.06, CEIL - 0.01), C('#dfe8ff'), [0, -1, 0]); }
    for (const x of [-1959, -1955, -1952.5]) glow.quad(W.P(x - 0.1, iz0 + 1, CEIL - 0.01), W.P(x + 0.1, iz0 + 1, CEIL - 0.01), W.P(x + 0.1, iz1 - 1, CEIL - 0.01), W.P(x - 0.1, iz1 - 1, CEIL - 0.01), C('#fff3d0'), [0, -1, 0]);
    // the neon line along the walls, pink and blue
    for (const [z, col] of [[iz0 + 0.03, '#ff4fa0'], [iz1 - 0.03, '#36c6ff']] as const) glow.quad(W.P(ix0, z, 3.1), W.P(ix1, z, 3.1), W.P(ix1, z, 3.18), W.P(ix0, z, 3.18), C(col), [0, 0, z < DOOR_Z ? 1 : -1]);

    // ---- the masking wall over the pins, the pinsetters' room behind it
    both(BACK_X - 0.2, BACK_X, iz0, iz1, 0, CEIL, NAVY);
    for (let i = 0; i < 6; i++) glow.quad(W.P(BACK_X + 0.01, iz1 - 1 - i * 4, 2.2 + (i % 2) * 0.4), W.P(BACK_X + 0.01, iz1 - 3 - i * 4, 1.9 + ((i + 1) % 2) * 0.4), W.P(BACK_X + 0.01, iz1 - 3 - i * 4, 2.1 + ((i + 1) % 2) * 0.4), W.P(BACK_X + 0.01, iz1 - 1 - i * 4, 2.4 + (i % 2) * 0.4), C(i % 2 ? '#36c6ff' : '#ff4fa0'), [1, 0, 0]);

    // ---- rails along the lanes' sides, so the lanes are walked onto only from the approaches
    const zN = laneZ(0) - LANE_W / 2, zS = laneZ(LANES - 1) + LANE_W / 2, xA = FOUL_X + 0.2;
    for (const z of [zN - 0.05, zS + 0.05]) { both(BACK_X, xA, z - 0.04, z + 0.04, 0, 0.9, STEEL); }

    // ---- between the lanes, on the approach: the ball returns, a couple of balls on each
    const balls: [number, number, number, number][] = [];
    for (let k = 0; k < LANES / 2; k++) {
        const z = laneZ(2 * k) + LANE_W / 2, x0 = FOUL_X + 2.2, x1 = FOUL_X + 3.9;
        both(x0, x1, z - 0.26, z + 0.26, 0, 0.62, DARK);
        box(m, x1 - 0.5, x1, z - 0.3, z + 0.3, 0.62, 0.95, C('#3a4a90'));
        for (let j = 0; j < 3; j++) balls.push([x0 + 0.3 + j * 0.25, 0.62 + 0.11, z + (j % 2 ? 0.06 : -0.06), (k * 3 + j * 2) % 6]);
    }
    // ---- the seats behind the approaches: a sofa and a small table for every two lanes, with room between them to walk
    //      through to the approaches (straight, not round the table: a U shut the way)
    for (let k = 0; k < LANES / 2; k++) {
        const z = laneZ(2 * k) + LANE_W / 2, col = SEATS[k % 2]!;
        both(-1959.3, -1958.6, z - 1.05, z + 1.05, 0, 0.45, col);
        both(-1958.6, -1958.35, z - 1.05, z + 1.05, 0, 0.95, col);
        both(-1960.5, -1959.9, z - 0.4, z + 0.4, 0, 0.55, TOP);
    }
    box(m, -1961.3, -1957.6, zN - 0.5, zS + 0.5, 0, 0.004, C('#232a4f'));

    // ---- the front room: the yellow path from the doors to the rack, the rack under its sign
    const pathFrom: [number, number] = [ix1 - 0.4, DOOR_Z], pathTo: [number, number] = [RACK.x + 0.55, RACK.z + 0.2];
    {
        const dx = pathTo[0] - pathFrom[0], dz = pathTo[1] - pathFrom[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz * 0.32, nz = ux * 0.32;
        const P = (t: number, side: number, w = 1): [number, number] => [pathFrom[0] + ux * t + nx * side * w, pathFrom[1] + uz * t + nz * side * w];
        const q = (a: [number, number], c: [number, number], d: [number, number], e: [number, number], col: Color) => m.quad(W.P(a[0], a[1], 0.006), W.P(c[0], c[1], 0.006), W.P(d[0], d[1], 0.006), W.P(e[0], e[1], 0.006), col, [0, 1, 0]);
        q(P(0, -1), P(0, 1), P(L, 1), P(L, -1), PATH);
        // arrows on it, dark, pointing to the rack
        for (let t = 0.6; t < L - 0.4; t += 1.1) {
            const a = P(t, -0.55), c = P(t, 0.55), tip = P(t + 0.5, 0);
            m.quad(W.P(a[0], a[1], 0.009), W.P(c[0], c[1], 0.009), W.P(tip[0], tip[1], 0.009), W.P(tip[0], tip[1], 0.009), NAVY, [0, 1, 0]);
        }
        // and a round spot before the rack
        for (let i = 0; i < 16; i++) {
            const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2, r = 0.75, cx = pathTo[0], cz = pathTo[1];
            m.quad(W.P(cx, cz, 0.007), W.P(cx + Math.cos(a0) * r, cz + Math.sin(a0) * r, 0.007), W.P(cx + Math.cos(a1) * r, cz + Math.sin(a1) * r, 0.007), W.P(cx, cz, 0.007), PATH, [0, 1, 0]);
        }
    }
    const rz0 = RACK.z - RACK_LEN / 2, rz1 = RACK.z + RACK_LEN / 2, rx = RACK.x;
    both(rx - 0.6, rx, rz0, rz1, 0, 0.12, DARK);
    for (const z of [rz0, RACK.z, rz1]) both(rx - 0.6, rx - 0.5, z - 0.04, z + 0.04, 0, 1.45, STEEL);
    for (const [y, k] of [[0.32, 0], [0.74, 1], [1.16, 2]] as const) {
        box(m, rx - 0.55, rx - 0.02, rz0, rz1, y - 0.04, y, STEEL);
        box(s, rx - 0.55, rx - 0.02, rz0, rz1, y - 0.04, y, STEEL);
        for (let j = 0; j < 12; j++) balls.push([rx - 0.25, y + 0.11, rz0 + 0.14 + j * ((RACK_LEN - 0.28) / 11), (j + k) % 6]);
    }
    signs.add([W.P(rx - 0.3, rz1 + 0.2, 2.2), W.P(rx - 0.3, rz0 - 0.2, 2.2)], 0.8, rackSign);
    for (const z of [rz0, rz1]) box(m, rx - 0.32, rx - 0.28, z - 0.01, z + 0.01, 3, CEIL, STEEL);
    // the counter to the right on the way in, its sign, shoes on shelves behind
    both(COUNTER.x0, COUNTER.x1, COUNTER.z0, COUNTER.z1, 0, 1.05, WOOD);
    box(m, COUNTER.x0 - 0.05, COUNTER.x1 + 0.05, COUNTER.z0 - 0.05, COUNTER.z1 + 0.1, 1.05, 1.1, TOP);
    signs.add([W.P(COUNTER.x0 + 0.6, COUNTER.z1 + 0.05, 2.3), W.P(COUNTER.x1 - 0.6, COUNTER.z1 + 0.05, 2.3)], 0.55, plainSign('KASSA · SKOR', '#2fb3a8', '#ffffff'));
    for (const y of [0.4, 0.9, 1.4, 1.9]) {
        box(m, COUNTER.x0, COUNTER.x1, iz0, iz0 + 0.4, y - 0.03, y, WOOD);
        for (let j = 0; j < 14; j++) box(m, COUNTER.x0 + 0.15 + j * 0.33, COUNTER.x0 + 0.38 + j * 0.33, iz0 + 0.08, iz0 + 0.34, y, y + 0.1, j % 3 ? C('#c94a3a') : C('#3a5fc9'));
    }
    // a sign over the way to the lanes
    signs.add([W.P(-1957.8, DOOR_Z + 2.2, 2.6), W.P(-1957.8, DOOR_Z - 2.2, 2.6)], 0.5, plainSign('◀ BANOR 1–8', '#1c2550', '#ffd23f'));

    // ---- the lounge along the south wall: tables and chairs, looking at the lanes
    for (let x = -1983; x < -1962; x += 3.5) {
        both(x - 0.45, x + 0.45, iz1 - 2.6, iz1 - 1.9, 0, 0.75, TOP);
        for (const e of [-1, 1]) { both(x - 0.25, x + 0.25, iz1 - 2.25 + e * 0.75 - 0.22, iz1 - 2.25 + e * 0.75 + 0.22, 0, 0.45, SEATS[(x | 0) & 1]!); box(m, x - 0.25, x + 0.25, iz1 - 2.25 + e * 0.95 - 0.04, iz1 - 2.25 + e * 0.95 + 0.04, 0.45, 0.9, SEATS[(x | 0) & 1]!); }
    }
    // high tables in the front room's south corner
    for (const [x, z] of [[-1955.5, iz1 - 1.6], [-1953, iz1 - 1.6]]) { both(x - 0.35, x + 0.35, z - 0.35, z + 0.35, 0, 1.1, TOP); box(m, x - 0.05, x + 0.05, z - 0.05, z + 0.05, 0, 1.1, STEEL); }
    for (const [x, z] of [[-1983, -312], [-1975, -312], [-1967, -312], [-1958, -306], [-1954, -312], [-1954, -320]]) lamps.push({ x, y: FLOOR + CEIL - 0.3, z, r: 9, k: 0.55 });

    // ---- outside: the paving before the doors, the car park with its bays, the drive to the road
    const lay = (x0: number, x1: number, z0: number, z1: number, col: Color, up: number, cell = 2) => {
        const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
            const a = x0 + ((x1 - x0) * i) / nx, c = x0 + ((x1 - x0) * (i + 1)) / nx, d = z0 + ((z1 - z0) * j) / nz, e = z0 + ((z1 - z0) * (j + 1)) / nz;
            m.quad([a, h(a, d) + up, d], [a, h(a, e) + up, e], [c, h(c, e) + up, e], [c, h(c, d) + up, d], col, [0, 1, 0]);
        }
    };
    lay(X1, -1948, -330, -292, PAVING, 0.05, 1.5);
    lay(-1948, -1932, -334, -288, ASPHALT, 0.04);
    lay(-1932, -1916.5, -301, -295, ASPHALT, 0.04);
    // a step up to the floor at the doors
    box(m, X1, X1 + 1.2, DOOR_Z - 2.4, DOOR_Z + 2.4, Math.min(-0.12, h(X1 + 1, DOOR_Z) - FLOOR + 0.05), -0.12, PAVING);
    box(s, X1, X1 + 1.2, DOOR_Z - 2.4, DOOR_Z + 2.4, h(X1 + 1, DOOR_Z) - FLOOR - 0.4, -0.12, PAVING);
    // the bays: two rows either side of the aisle, the lines painted
    const line = (x0: number, x1: number, z0: number, z1: number) => {
        const a = (x: number, z: number): [number, number, number] => [x, h(x, z) + 0.055, z];
        m.quad(a(x0, z0), a(x0, z1), a(x1, z1), a(x1, z0), PAINT, [0, 1, 0]);
    };
    for (let z = -333; z <= -289; z += 2.5) { line(-1948, -1943, z - 0.06, z + 0.06); line(-1937, -1932, z - 0.06, z + 0.06); }
    line(-1943.06, -1942.94, -333, -289); line(-1937.06, -1936.94, -333, -289);
    // the bays nearest the doors are for wheelchairs: blue
    for (const z of [-313, -310.5]) { const a = (x: number, zz: number): [number, number, number] => [x, h(x, zz) + 0.052, zz]; m.quad(a(-1947.8, z + 0.1), a(-1947.8, z + 2.4), a(-1943.2, z + 2.4), a(-1943.2, z + 0.1), C('#2f6fc9'), [0, 1, 0]); }
    for (const z of [-330, -311, -292]) tallLamp(b, -1930.5, z, Math.PI / 2, lamps, false, 8);
    // the bicycle hoops by the doors, a bench, a bin, flowers
    bikeHoops(b, -1949.3, DOOR_Z - 6, Math.PI / 2, 6, 0.6);
    bench(b, -1949.4, DOOR_Z + 6, -Math.PI / 2, 1.8);
    litterBin(b, -1949.4, DOOR_Z + 3.4, -Math.PI / 2);
    for (const z of [DOOR_Z - 3, DOOR_Z + 3]) flowerBarrel(b, X1 + 0.9, z, z);
    // the sign by the road, both ways
    const sx = -1919.5, sz = -305;
    for (const e of [-1.4, 1.4]) { box(m, sx - 0.08, sx + 0.08, sz + e - 0.08, sz + e + 0.08, h(sx, sz) - FLOOR - 0.2, h(sx, sz) - FLOOR + 3.9, STEEL); box(s, sx - 0.08, sx + 0.08, sz + e - 0.08, sz + e + 0.08, h(sx, sz) - FLOOR - 0.2, h(sx, sz) - FLOOR + 3.9, STEEL); }
    box(m, sx - 0.1, sx + 0.1, sz - 1.6, sz + 1.6, h(sx, sz) - FLOOR + 2.2, h(sx, sz) - FLOOR + 3.8, C('#1c2550'));
    signs.add([W.P(sx + 0.11, sz + 1.5, h(sx, sz) - FLOOR + 2.3), W.P(sx + 0.11, sz - 1.5, h(sx, sz) - FLOOR + 2.3)], 1.4, nameSign);
    signs.add([W.P(sx - 0.11, sz - 1.5, h(sx, sz) - FLOOR + 2.3), W.P(sx - 0.11, sz + 1.5, h(sx, sz) - FLOOR + 2.3)], 1.4, nameSign);

    // ---- what is drawn: the lit things unlit by the sun, the glass, the balls in one instanced mesh
    const geo = m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const glowGeo = glow.geometry(), glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const glassGeo = glass.geometry(), glassMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), lit = new Mesh(glowGeo, glowMat), pane = new Mesh(glassGeo, glassMat);
    mesh.castShadow = mesh.receiveShadow = true;
    const ballGeo = new SphereGeometry(0.105, 14, 10), ballMat = new MeshStandardMaterial({ roughness: 0.15 });
    const ballMesh = new InstancedMesh(ballGeo, ballMat, balls.length), mx = new Matrix4();
    ballMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    balls.forEach(([x, y, z, k], i) => { mx.makeTranslation(x, FLOOR + y, z); ballMesh.setMatrixAt(i, mx); ballMesh.setColorAt(i, C(BALL_COLOURS[k]!)); });
    const root = new Group();
    root.name = 'tile -8_+1';
    root.add(mesh, lit, pane, ballMesh, ...signs.meshes);
    addLamps('oakvalley -8_+1', lamps);
    const col = s.trimesh();
    ctx.onUnmounted(() => { removeLamps('oakvalley -8_+1'); geo.dispose(); mat.dispose(); glowGeo.dispose(); glowMat.dispose(); glassGeo.dispose(); glassMat.dispose(); ballGeo.dispose(); ballMat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
