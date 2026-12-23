// The glass in the windows of a car whose inside is drawn (fleet.ts, HOLLOW): a faint tint and the sky in it, more the flatter one looks at it, and
// drops while it rains. The car's own panes are left open there, so this is the only thing in them. One draw call for a kind of car, over all that is
// opaque; only from outside: whoever sits in there looks out through nothing.
import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from 'three';
import { SKY_TO, SKY_UNIFORMS, skyUniforms } from '../../vehicles/coat.ts';
import { rainfall } from '../../sky/worldShading.ts';
import { DROPS } from '../../vehicles/wear.ts';
import { LEAF, PANE } from './build.ts';
import { BOXED, IN_PANE } from './material.ts';

/** The panes of a car's near model one can look in through (not the cab's), on the model's own vertices. */
export function panesOf(car: BufferGeometry): BufferGeometry {
    const [from, count] = car.userData.near as [number, number], index = car.index!.array, kind = car.attributes.aKind!, data = car.attributes.aData!, to: number[] = [];
    for (let i = from; i < from + count; i += 3) if (kind.getX(index[i]!) === PANE && data.getZ(index[i]!) > 0) to.push(index[i]!, index[i + 1]!, index[i + 2]!);
    const g = new BufferGeometry();
    for (const k of ['position', 'normal', 'aKind', 'aData']) g.setAttribute(k, car.attributes[k]!);
    g.setIndex(new BufferAttribute(Uint32Array.from(to), 1));
    g.userData.near = g.userData.far = [0, to.length];
    return g;
}

function make() {
    const m = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, skyUniforms(), { uRain: { value: rainfall } });
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 aKind, aData, iMove;\nvarying vec4 vData;\nvarying vec3 vSpot, vFace, vViewPosition;')
            // (an open door's pane is dark glass, drawn with the leaf: none here)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
vData = aData; vSpot = position;
if ( aKind.y == ${LEAF}.0 && ( position.z > 0.0 ? iMove.y : iMove.z ) > 0.05 ) transformed = vec3( 0.0 );`)
            .replace('#include <project_vertex>', '#include <project_vertex>\nvViewPosition = - mvPosition.xyz;\nvFace = normalMatrix * mat3( instanceMatrix ) * normal;');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nvarying vec4 vData;\nvarying vec3 vSpot, vFace, vViewPosition;\n${SKY_UNIFORMS}\n${SKY_TO}\n${BOXED}`)
            // (a plain material isn't told of the weather: the rain is all it needs of it)
            .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n#define WORLD_SHADING\nuniform vec2 uRain;\nconst float wxLies = 0.0;')
            .replace('#include <color_fragment>', `
if ( ! ( ${IN_PANE} ) ) discard;
vec3 normal = normalize( vFace );
${DROPS('vSpot')}
vec3 gv = normalize( vViewPosition );
vec3 to = inverseTransformDirection( reflect( - gv, normal ), viewMatrix );
float gf = pow( 1.0 - saturate( dot( normal, gv ) ), 4.0 ), day = min( uGlassLight, 1.0 );
// (what stands across the track, trees and roofs, dark against the sky: an even sheen looks like haze, not like glass)
float way = atan( to.x, to.z ), roofs = 0.13 + 0.05 * sin( way * 9.0 ) + 0.03 * sin( way * 23.0 + 1.0 );
vec3 seen = mix( uSkyGround * 0.7, skyTo( max( to.y, 0.0 ) ), smoothstep( roofs - 0.012, roofs + 0.012, to.y ) );
diffuseColor = vec4( seen * uGlassLight, ( 0.1 + 0.2 * day ) + 0.6 * gf );
diffuseColor.a = max( diffuseColor.a, 0.6 * bead );`);
    };
    m.customProgramCacheKey = () => 'train-glass';
    return m;
}
let material: MeshBasicMaterial | null = null;
/** Shared by every pane. Never dispose it. */
export const paneGlass = () => material ??= make();
