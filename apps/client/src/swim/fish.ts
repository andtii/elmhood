import { InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { placeChance } from '@elmhood/town-kit';
import { waterAt } from '../world/light/state.ts';
import { BASIN } from '../world/water/lake.ts';
import { heightAt } from '../world/terrain.ts';
import { fishModel } from './lakeModels.ts';
import { Fish } from './shoal.ts';

/** Fish belong only to the local view. Their homes and markings stay put between dives. */
export function shoal(pike: boolean, sees: (x: number, y: number, z: number, r: number) => boolean) {
    const radius = 2, spacing = 7, count = pike ? 1 : 4;
    const tails = { value: 0 };
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
    mat.defines = { NO_WEATHER: '', ...(pike ? { PIKE: 1 } : {}) };
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uFins = tails;
        shader.vertexShader = 'uniform float uFins; attribute float flank; varying vec3 vFish;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            vFish = vec3(position.xy, flank);
            float tail = smoothstep(0.06, 0.49, -position.x);
            transformed.z += 0.124 * tail * sin(uFins + 6.0 * position.x + instanceMatrix[3].x);
        `);
        // Mark the skin in body space before the tail bends. Fade subpixel detail at a distance.
        shader.fragmentShader = 'varying vec3 vFish;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            if (vFish.z > 0.5) {
                float along = vFish.x, up = vFish.y;
                #ifdef PIKE
                    vec2 cell = vec2(17.0 * along, 35.0 * up + 0.5);
                    float px = max(fwidth(cell.x), fwidth(cell.y));
                    cell.x += 0.48 * floor(cell.y) + 1.8 * up;
                    float spot = length(fract(cell) - 0.5);
                    float fleck = 1.0 - smoothstep(0.19 - px, 0.22 + px, spot);
                    fleck *= (1.0 - smoothstep(0.036, 0.052, abs(up))) * (1.0 - smoothstep(0.18, 0.25, along));
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.81, 0.74, 0.32), fleck * (1.0 - smoothstep(0.3, 1.3, px)));
                #else
                    float band = (along + 0.258 + up * (0.09 - along)) / 0.089;
                    float px = fwidth(band);
                    float width = 0.115 + 0.11 * smoothstep(-0.06, 0.12, up);
                    float bar = 1.0 - smoothstep(width - px, width + px + 0.015, abs(fract(band) - 0.5));
                    bar *= smoothstep(-0.081, -0.025, up + 0.016 * mod(floor(band), 2.0));
                    if (band >= 0.0 && band < 6.0) diffuseColor.rgb *= 1.0 - 0.88 * bar * (1.0 - smoothstep(0.3, 1.2, px));
                #endif
            }
        `);
    };
    const size = 2 * radius + 1;
    const mesh = new InstancedMesh(fishModel(pike), mat, size * size * count);
    mesh.name = pike ? 'pike' : 'perch';
    mesh.frustumCulled = false;
    const cells = Array.from({ length: size * size }, () => ({
        x: Infinity, z: Infinity, present: false,
        fish: Array.from({ length: count }, (_, n) => new Fish(pike, 0.7 + n * 1.3)),
    }));
    const scale = new Vector3(), m = new Matrix4();
    let cx = Infinity, cz = Infinity;
    function frame(x: number, y: number, z: number, level: number, dt: number, t: number) {
        const a = Math.round(x / spacing), b = Math.round(z / spacing);
        // Keep the overlap from the last window. Only new cells get a new home.
        if (cx !== a || cz !== b) {
            cx = a; cz = b;
            for (let i = a - radius; i <= a + radius; i++) for (let j = b - radius; j <= b + radius; j++) {
                const cell = cells[((i % size + size) % size) * size + (j % size + size) % size]!;
                if (cell.x === i && cell.z === j) continue;
                cell.x = i; cell.z = j; cell.present = false;
                if (placeChance(i, j, 14) < (pike ? 0.82 : 0.38)) continue;
                const px = spacing * (i + placeChance(i, j, pike ? 5 : 6) * 0.7 - 0.35);
                const pz = spacing * (j + placeChance(i, j, 8) * 0.7 - 0.35);
                const water = waterAt(px, pz);
                if (water == null || Math.abs(level - water) > 0.3) continue;
                const g = heightAt(px, pz);
                if (g == null || level - g < 1.35 || level - g > BASIN + 0.5) continue;
                cell.present = true;
                const heading = placeChance(i, j, 23) * Math.PI * 2;
                for (const f of cell.fish) {
                    const x0 = px + 0.72 * Math.cos(f.phase), z0 = pz + 0.6 * Math.sin(f.phase);
                    const bed = heightAt(x0, z0);
                    if (bed == null || level - bed < 1) f.place(px, g + 0.6, pz, heading);
                    else f.place(x0, bed + 0.6, z0, heading);
                }
            }
        }
        let n = 0;
        tails.value = t * (pike ? 5 : 11);
        for (let k = 0; k < cells.length; k++) {
            const cell = cells[k]!;
            if (!cell.present) continue;
            for (let i = 0; i < cell.fish.length; i++) {
                const f = cell.fish[i]!;
                if (Math.hypot(f.x - x, f.z - z) > 12) continue;
                f.step(t, dt, x, y, z, level, heightAt);
                const length = pike ? 0.78 : 0.26 + 0.035 * i;
                if (!sees(f.x, f.y, f.z, 0.54 * length)) continue;
                mesh.setMatrixAt(n++, m.makeRotationY(Math.atan2(-f.vz, f.vx)).scale(scale.setScalar(length)).setPosition(f.x, f.y, f.z));
            }
        }
        mesh.visible = n > 0;
        mesh.count = n;
        if (n) mesh.instanceMatrix.needsUpdate = true;
    }
    return { mesh, frame, dispose() { mesh.dispose(); mat.dispose(); mesh.geometry.dispose(); } };
}
