// The football: twelve dark five-sided patches and twenty white six-sided ones with their seams, worked out by its
// shader from the way each point faces, and rolled the way it goes.
import { IcosahedronGeometry, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';

const PATCHES = /* glsl */`
{
    // the middles of the patches: by the ball's mirror planes a few stand for all. How far out each lies says where two meet
    vec3 n = normalize( vBall ), a = abs( n );
    float five = max( dot( a, vec3( 0.0, 0.5257311, 0.8506508 ) ), max( dot( a, vec3( 0.5257311, 0.8506508, 0.0 ) ), dot( a, vec3( 0.8506508, 0.0, 0.5257311 ) ) ) ) / 2.3274;
    float six = 0.0, next = 0.0;
    #define PATCH( v ) { float t = ( v ) / 2.2673; if ( t > six ) { next = six; six = t; } else next = max( next, t ); }
    PATCH( ( a.x + a.y + a.z ) * 0.5773503 )
    PATCH( a.y * 0.9341724 + a.x * 0.3568221 )  PATCH( a.y * 0.9341724 - a.x * 0.3568221 )
    PATCH( a.z * 0.9341724 + a.y * 0.3568221 )  PATCH( a.z * 0.9341724 - a.y * 0.3568221 )
    PATCH( a.x * 0.9341724 + a.z * 0.3568221 )  PATCH( a.x * 0.9341724 - a.z * 0.3568221 )
    float seam = min( abs( five - six ), five > six ? 1.0 : six - next ), w = fwidth( five - six ) + 0.0008;
    float dark = smoothstep( -w, w, five - six );
    vec3 c = mix( vec3( 0.90, 0.90, 0.86 ), vec3( 0.012, 0.022, 0.050 ), dark );
    diffuseColor.rgb = c * mix( 0.5, 1.0, smoothstep( 0.0, 0.0045 + w, seam ) );
}`;

export function football(r: number) {
    const mat = new MeshStandardMaterial({ roughness: 0.38, emissive: '#2c2c28' });
    mat.defines = { ...mat.defines, NO_WEATHER: '' };
    mat.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBall;').replace('#include <color_fragment>', `#include <color_fragment>\n${PATCHES}`);
    };
    mat.customProgramCacheKey = () => 'elmhood-football';
    const mesh = new Mesh(new IcosahedronGeometry(r, 4), mat);
    mesh.castShadow = true;
    const turn = new Quaternion(), axis = new Vector3();
    return {
        mesh,
        /** Rolls it as far as it goes in `dt` at (vx, vy), and spins on in the air. */
        roll(vx: number, vy: number, dt: number) {
            const v = Math.hypot(vx, vy);
            if (v < 0.02) return;
            axis.set(vy / v, 0, -vx / v);
            mesh.quaternion.premultiply(turn.setFromAxisAngle(axis, Math.min(1.2, v * dt / r)));
        },
        dispose() { mesh.geometry.dispose(); mat.dispose(); },
    };
}
