// What one sees through the large panes of hand-made shops, cafés and entrances: a room that goes in behind the glass, with lamps in its
// ceiling and, by what the place is, goods on shelves, tables under lamps or a plain back wall. It lies behind the frames and moves there as
// one walks by. All the panes near the player are one mesh over the houses' own dark ones: one draw call for the town, and the buildings'
// shader knows nothing of it. Which shop a pane is, whether that is open and what it sells is worked out here, not in the pixels: those
// find where the way they look meets the room's box and read one picture (paneRoomPicture.ts) three times.
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, type Texture } from 'three';
import { buildingUniforms, type HandDoor, type HandPane } from '@elmhood/town-kit';
import { hashString } from '@elmhood/protocol';
import { KINDS, paneRoomPicture, PER, ROW_H, ROWS, SKY_ROW } from './paneRoomPicture.ts';

export type PaneKind = (typeof KINDS)[number];
/** A shop as its panes see it: its door on the street, and what is behind the glass. */
export type PaneShop = { x: number; y: number; z: number; open: boolean; kind: PaneKind };
/** A pane with its room: `lit` 1 in an open shop, 0 in a closed one, below 0 in no shop's: then it goes by the hour as an office does. */
export type PaneRoom = { pane: HandPane; kind: PaneKind; lit: number; /** whose it is */ shop?: PaneShop };

/** Drawn within this far of the player (m); over the last third the room goes over into the flat pane behind it. */
export const ROOMS_FAR = 60;
/** A pane is a shop's within this far of its door (m), where no other shop's is nearer. */
const REACH = 9;
/** Whether one sees a room through a pane of so many metres: a shop's window or a glazed door's leaf. Smaller ones are a window's. */
export const seesIn = (w: number, h: number) => (h >= 1.5 && w * h >= 2.2) || (h >= 1.4 && w >= 0.5 && h / w > 1.6);

/** Whether a pane is the glass of one of `doors`. */
const inDoor = (p: HandPane, doors: readonly HandDoor[]) => doors.some((d) => Math.abs(d.x - p.x) < d.w / 2 + 0.1 && Math.abs(d.z - p.z) < d.w / 2 + 0.1 && p.y > d.y && p.y < d.y + d.h);

/** The rooms behind the panes near (x, z); a shop's door shows its room through smaller glass too. */
export function roomsBy(panes: Iterable<HandPane>, shops: readonly PaneShop[], x: number, z: number, doors: Iterable<HandDoor> = []): PaneRoom[] {
    const out: PaneRoom[] = [], near = [...doors].filter((d) => Math.hypot(d.x - x, d.z - z) < ROOMS_FAR + 2);
    for (const pane of panes) {
        if (Math.hypot(pane.x - x, pane.z - z) > ROOMS_FAR) continue;
        let best = REACH, shop: PaneShop | null = null;
        for (const s of shops) {
            const d = Math.hypot(s.x - pane.x, s.z - pane.z);
            if (d < best && Math.abs(pane.y - s.y) < 2) { best = d; shop = s; }
        }
        if (!seesIn(pane.w, pane.h) && !(shop && inDoor(pane, near))) continue;
        out.push({ pane, ...(shop && { shop }), kind: shop?.kind ?? 'plain', lit: shop ? +shop.open : -0.01 - 0.98 * ((hashString(`${pane.x.toFixed(1)},${pane.z.toFixed(1)}`) >>> 0) % 997) / 997 });
    }
    return out;
}

/** The room's floor lies this far under a pane's lower edge at most (m), and its ceiling so far over the upper one. */
const UNDER = 0.45, OVER = 0.25;
/** How far in the things on the floor stand, and the back wall (m). */
const MID = 1.7, BACK = 4.6;

/** Panes in one wall no farther apart than this (m) have one room behind them, a shop's own all along it; one that is no shop's is at most so long (m). */
const APART = 2.5, LONG = 9;
/** Its side walls stand so far from its outermost panes (m), but half way to the next room's where that is nearer. */
const ASIDE = 0.7;
/** How far along its wall a pane lies, seen from the street, and how far out the wall is. */
const alongOf = ({ x, z, nx, nz }: HandPane) => x * nz - z * nx, outOf = ({ x, z, nx, nz }: HandPane) => x * nx + z * nz;

/** Where the room behind each of the panes ends to both sides, along its wall as `aRoom` has it: or one looking in along the glass would see a room without end. */
export function roomEnds(list: readonly PaneRoom[]): [number, number][] {
    const ends: [number, number][] = list.map(() => [0, 0]), order = list.map((_, i) => i).sort((i, j) => alongOf(list[i]!.pane) - alongOf(list[j]!.pane)), done = new Set<number>();
    const left = (i: number) => alongOf(list[i]!.pane) - list[i]!.pane.w / 2, right = (i: number) => left(i) + list[i]!.pane.w;
    for (const first of order) {
        if (done.has(first)) continue;
        // the panes of its wall and storey, from left to right
        const p = list[first]!.pane, wall = order.filter((j) => { const q = list[j]!.pane; return !done.has(j) && q.nx * p.nx + q.nz * p.nz > 0.995 && Math.abs(outOf(q) - outOf(p)) < 1.2 && Math.abs(q.y - p.y) < 1.5; });
        const rooms: number[][] = [];
        let to = -Infinity;
        for (const j of wall) {
            const last = rooms.at(-1), shop = list[j]!.shop;
            if (!last || left(j) - to > APART || shop !== list[last[0]!]!.shop || (!shop && right(j) - left(last[0]!) > LONG)) rooms.push([j]); else last.push(j);
            to = Math.max(rooms.at(-1)!.length > 1 ? to : -Infinity, right(j));
        }
        const span = rooms.map((r) => [Math.min(...r.map(left)), Math.max(...r.map(right))] as const);
        rooms.forEach((r, k) => {
            const a = span[k]![0] - Math.max(0.02, Math.min(ASIDE, k ? (span[k]![0] - span[k - 1]![1]) / 2 : ASIDE)), b = span[k]![1] + Math.max(0.02, Math.min(ASIDE, k + 1 < rooms.length ? (span[k + 1]![0] - span[k]![1]) / 2 : ASIDE));
            for (const j of r) { ends[j] = [a, b]; done.add(j); }
        });
    }
    return ends;
}

/** Their triangles: aRoom is the place along the wall and up from the room's floor (m), how high its ceiling is, its kind; aEnds where the room's sides are, along the wall too; aLit as PaneRoom.lit. */
export function roomGeometry(list: readonly PaneRoom[]): BufferGeometry {
    const pos: number[] = [], out: number[] = [], room: number[] = [], lit: number[] = [], sides: number[] = [], index: number[] = [], ends = roomEnds(list);
    for (const [i, { pane: p, kind, lit: l }] of list.entries()) {
        const n = pos.length / 3, low = Math.min(UNDER, Math.max(0.05, 2.75 - p.h)), top = p.h + low + OVER, sx = p.nz, sz = -p.nx, along = p.x * sx + p.z * sz;
        for (const [a, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
            pos.push(p.x + sx * a * p.w / 2 + p.nx * 0.004, p.y + y * p.h, p.z + sz * a * p.w / 2 + p.nz * 0.004);
            out.push(p.nx, 0, p.nz);
            room.push(along + a * p.w / 2, y * p.h + low, top, KINDS.indexOf(kind));
            lit.push(l);
            sides.push(...ends[i]!);
        }
        index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(out, 3));
    g.setAttribute('aRoom', new Float32BufferAttribute(room, 4));
    g.setAttribute('aLit', new Float32BufferAttribute(lit, 1));
    g.setAttribute('aEnds', new Float32BufferAttribute(sides, 2));
    g.setIndex(index);
    return g;
}

const f = (n: number) => n.toFixed(4);
const VERT = /* glsl */ `
attribute vec4 aRoom;
attribute float aLit;
attribute vec2 aEnds;
uniform float uNight, uGlassLight, uLitShare;
varying vec2 vAt;
varying vec3 vWay, vOff;
flat varying vec3 vRoom, vNight, vN;   // (ceiling, the kind's rows; the lamps' light in the evening; the way out)
flat varying float vDay;
flat varying vec2 vEnds;
varying float vFlat;
#include <common>
#include <fog_pars_vertex>
void main() {
    vec4 mvPosition = viewMatrix * vec4( position, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
    vOff = position - cameraPosition;
    vN = normal;
    // the way one looks, along the wall, up and in
    vWay = vec3( dot( vOff.xz, vec2( normal.z, - normal.x ) ), vOff.y, - dot( vOff, normal ) );
    vAt = aRoom.xy;
    vEnds = aEnds;
    vRoom = vec3( aRoom.z, 1.0 - ( aRoom.w * 2.0 + vec2( 1.0, 2.0 ) ) * ${f(1 / ROWS)} );
    float lamps = aLit < 0.0 ? 0.6 * step( - aLit, uLitShare ) : aLit;
    vNight = lamps * uNight * 2.9 * ( aLit < 0.0 ? vec3( 1.0, 0.62, 0.28 ) : vec3( 1.0, 0.76, 0.46 ) );
    vDay = uGlassLight * ( aLit > 0.5 ? 0.34 : 0.2 );
    vFlat = smoothstep( ${f(ROOMS_FAR * 0.62)}, ${f(ROOMS_FAR * 0.95)}, length( vOff ) );
    #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
uniform sampler2D uPicture;
uniform vec3 uSkyZenith, uSkyHorizon, uSkyGround, uSunGlow, uSunAt;
uniform float uGlassLight;
varying vec2 vAt;
varying vec3 vWay, vOff;
flat varying vec3 vRoom, vNight, vN;
flat varying float vDay;
flat varying vec2 vEnds;
varying float vFlat;
#include <common>
#include <fog_pars_fragment>
void main() {
    // where this look meets the back wall, or before that the floor or the ceiling
    vec3 d = vec3( vWay.xy, max( vWay.z, 0.001 ) );
    float back = ${f(BACK)} / d.z, flatly = ( d.y > 0.0 ? vRoom.x - vAt.y : vAt.y ) / max( abs( d.y ), 1e-4 );
    // ... or one of its side walls
    float aside = max( d.x > 0.0 ? vEnds.y - vAt.x : vAt.x - vEnds.x, 0.0 ) / max( abs( d.x ), 1e-4 );
    float t = min( min( back, flatly ), aside ), mid = ${f(MID)} / d.z;
    vec2 q = vAt + d.xy * t, m = vAt + d.xy * mid;
    // (the wall runs on up to the ceiling and down to the floor, so a corner is only where the picture ends)
    vec2 a = vec2( ( aside > t ? q.x : q.x + d.z * t ) * ${f(1 / PER)}, vRoom.y + clamp( q.y, 0.03, ${f(ROW_H - 0.03)} ) * ${f(1 / ROW_H / ROWS)} );
    vec2 b = vec2( m.x * ${f(1 / PER)}, vRoom.z + clamp( m.y, 0.0, ${f(ROW_H - 0.03)} ) * ${f(1 / ROW_H / ROWS)} );
    vec3 col = texture2D( uPicture, a ).rgb;
    vec4 thing = texture2D( uPicture, b );
    if ( aside <= t ) col *= 0.8;
    else if ( flatly < back ) {
        // rows of long lamps, and their shine on the floor
        vec2 c = abs( fract( vec2( q.x * 0.5, d.z * t * 0.62 ) ) - 0.5 );
        float lamp = smoothstep( 0.36, 0.33, c.x ) * smoothstep( 0.08, 0.05, c.y );
        col = d.y > 0.0 ? mix( vec3( 0.42, 0.4, 0.36 ), vec3( 2.4, 2.2, 1.8 ), lamp ) : col * ( 0.55 + 0.25 * lamp );
    }
    col = mix( col, thing.rgb, mid < t ? thing.a : 0.0 );
    col = mix( col, vec3( 0.3, 0.26, 0.21 ), vFlat );
    vec3 light = col * ( vNight + vDay * vec3( 1.0, 0.95, 0.86 ) );
    // the street and the sky on the glass, as on the houses' other panes
    vec3 look = normalize( vOff ), r = reflect( look, vN );
    float fres = 0.04 + 0.96 * pow( 1.0 - saturate( - dot( look, vN ) ), 5.0 );
    vec3 sky = mix( uSkyHorizon, uSkyZenith, saturate( r.y * 1.4 ) );
    float sun = max( dot( r, uSunAt ), 0.0 );
    sun *= sun; sun *= sun;
    sky += uSunGlow * sun * sun;
    float edge = texture2D( uPicture, vec2( ( r.x + r.z ) * 0.31 + vAt.x * 0.02, ${f(1 - (SKY_ROW + 0.5) / ROWS)} ) ).r * 0.3 - 0.03;
    vec3 far = uSkyGround * mix( 2.6, 1.0, smoothstep( -0.16, 0.03, r.y ) ) + uSkyHorizon * 0.06;
    sky = mix( far, sky, smoothstep( edge - 0.012, edge + 0.012, r.y ) );
    gl_FragColor = vec4( light + sky * ( 0.4 + 0.6 * fres ) * 0.9 * uGlassLight, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}`;

export class PaneRooms {
    readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
    private picture: Texture | null = null;
    private state = '';
    constructor() {
        const { uNight, uGlassLight, uLitShare, uSkyZenith, uSkyHorizon, uSunGlow, uSunAt } = buildingUniforms;
        const mat = new ShaderMaterial({
            name: 'pane-rooms', vertexShader: VERT, fragmentShader: FRAG, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
            uniforms: { ...UniformsUtils.clone(UniformsLib.fog), uNight, uGlassLight, uLitShare, uSkyZenith, uSkyHorizon, uSunGlow, uSunAt, uSkyGround: { value: new Color('#3f463c') }, uPicture: { value: null } },
        });
        this.mesh = new Mesh(new BufferGeometry(), mat);
        this.mesh.name = 'pane-rooms';
        this.mesh.frustumCulled = false;
        this.mesh.visible = false;
        // before the houses, so that nothing behind it is shaded
        this.mesh.renderOrder = -1;
    }
    /** The rooms to draw now: made anew only when they change. */
    show(list: readonly PaneRoom[]) {
        const state = list.map((r) => `${r.pane.x.toFixed(2)},${r.pane.y.toFixed(2)},${r.pane.z.toFixed(2)}${r.kind}${r.lit.toFixed(2)}`).join('|');
        if (state === this.state) return;
        this.state = state;
        this.mesh.visible = list.length > 0;
        if (!list.length) return;
        this.picture ??= this.mesh.material.uniforms.uPicture!.value = paneRoomPicture();
        this.mesh.geometry.dispose();
        this.mesh.geometry = roomGeometry(list);
    }
    dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.picture?.dispose(); }
}
