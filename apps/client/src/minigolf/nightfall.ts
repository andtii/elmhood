// Dusk to blue night over a hole and all that stands round it: its lights and the painted evening, by one number.
import { Color, type DirectionalLight, type HemisphereLight, type Mesh, type BufferGeometry, type MeshBasicMaterial, type PointLight, type Scene } from 'three';

type Lit = { scene: Scene; sun: DirectionalLight; pool: PointLight; dome: HemisphereLight; wall?: Mesh<BufferGeometry, MeshBasicMaterial> | undefined };

/** Gives what sets it: 0 the evening as it was when this was called, 1 night. Changes nothing while the number stands still. */
export function nightfall({ scene, sun, pool, dome, wall }: Lit) {
    const tints: [Color, Color, Color][] = [], tint = (c: Color | undefined, night: string) => { if (c) tints.push([c, c.clone(), new Color(night)]); };
    tint(sun.color, '#8fb0ff'); tint(dome.color, '#6f8fd8'); tint(dome.groundColor, '#1d2c4a'); tint(wall?.material.color, '#46557f'); tint(scene.fog?.color, '#0c1730');
    const by = { sun: sun.intensity, pool: pool.intensity, dome: dome.intensity, air: scene.environmentIntensity };
    let was = 0;
    return (k: number) => {
        if (k === was) return;
        was = k;
        for (const [c, day, night] of tints) c.copy(day).lerp(night, k);
        sun.intensity = by.sun * (1 - 0.72 * k); pool.intensity = by.pool * (1 - 0.8 * k); dome.intensity = by.dome * (1 - 0.45 * k); scene.environmentIntensity = by.air * (1 - 0.6 * k);
    };
}
