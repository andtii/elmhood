// A light in the sky over the secret portal, which only who stands on the southern lookout tower's deck sees (its wish: that
// one gets curious and goes to look for what it is). Nothing says what it is: no word, no mark, no lamp on the ground, and
// from the ground, from the train and from the air there is none. One picture standing over the wood, behind the trees.
import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Environment } from '../sky/environment.ts';
import { LOOKOUTS, onDeck, towerAt } from '../world/lookout/places.ts';
import { WOOD } from './place.ts';

const TOWER = LOOKOUTS.utkikstorn, [TX, TZ] = towerAt(TOWER);
/** How wide and how high it stands (m); the portal is 270 m from the tower. */
const WIDE = 230, HIGH = 170;

/** Does one see it from (x, y, z)? `ground`: the land's height. */
export function glowing(x: number, y: number, z: number, ground: (x: number, z: number) => number | null | undefined): boolean {
    if (Math.abs(x - TX) > 5 || Math.abs(z - TZ) > 5) return false;
    const g = ground(TX, TZ);
    return g != null && onDeck(TOWER, x, z, y - g);
}

/** How strong it is: a glow in the dark, still to be seen by day, and lost in thick fog. */
export const strength = (e: Pick<Environment, 'daylight' | 'fog'>) => (0.85 - 0.3 * e.daylight) * (1 - 0.8 * e.fog);

const FRAG = /* glsl */`
uniform float k, t, day; varying vec2 p;   // p: -1..1 across, 0..1 up
void main() {
    float up = p.y, x = p.x;
    // light that spreads out as it rises, and soft rays that wander in it
    float body = exp(-x * x / (0.012 + 0.16 * up)) * exp(-2.6 * up);
    float a = x / (0.16 + up);
    float ray = 0.5 + 0.28 * sin(a * 9. + t * 0.23) + 0.22 * sin(a * 17. - t * 0.31 + 1.7);
    float breath = 0.88 + 0.12 * sin(t * 0.7);
    // (nothing at the picture's own edges)
    float edge = smoothstep(1., 0.6, abs(x)) * smoothstep(1., 0.55, up);
    float s = body * mix(0.62, 1., ray) * breath * edge * k;
    // gold nearest the trees, then the sea's green blue, which no sunset has
    vec3 c = mix(vec3(1., 0.78, 0.40), vec3(0.16, 0.86, 0.80), smoothstep(0.10, 0.26, up));
    c = mix(c, vec3(0.16, 0.50, 0.95), smoothstep(0.34, 0.70, up));
    // over a bright sky it covers, over a dark one it shines
    gl_FragColor = vec4(c * s, s * mix(0.25, 0.9, day));
    #include <colorspace_fragment>
}`;

/** `ground`: the land's height at the portal. */
export function makeGlow(ground: number) {
    const u = { k: { value: 0 }, t: { value: 0 }, day: { value: 0 } };
    const geo = new PlaneGeometry(WIDE, HIGH), mat = new ShaderMaterial({
        name: 'glow over the wood', uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, side: 2, fragmentShader: FRAG,
        vertexShader: `varying vec2 p; void main() { p = vec2(uv.x * 2. - 1., uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    });
    const object = new Mesh(geo, mat);
    object.position.set(WOOD.x, ground + HIGH / 2, WOOD.z);
    object.rotation.y = Math.atan2(TX - WOOD.x, TZ - WOOD.z);
    return {
        object,
        tick(lit: number, t: number, e: Pick<Environment, 'daylight' | 'fog'>) { u.k.value = lit * lit * (3 - 2 * lit) * strength(e); u.t.value = t; u.day.value = e.daylight; },
        dispose() { geo.dispose(); mat.dispose(); },
    };
}
