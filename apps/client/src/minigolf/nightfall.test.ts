import { expect, it } from 'vitest';
import { Color, CylinderGeometry, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, PointLight, Scene } from 'three';
import { nightfall } from './nightfall.ts';

it('night falls, and is gone again to the last bit', () => {
    const scene = new Scene(), sun = new DirectionalLight('#ffdfaa', 2.3), pool = new PointLight('#ffd29a', 5), dome = new HemisphereLight('#fff8e8', '#5a8897', 1.65), wall = new Mesh(new CylinderGeometry(), new MeshBasicMaterial());
    scene.fog = new Fog('#334455');
    const now = () => [sun.intensity, pool.intensity, dome.intensity, scene.environmentIntensity, ...[sun.color, dome.color, dome.groundColor, wall.material.color, scene.fog!.color].flatMap((c: Color) => c.toArray())];
    const day = now(), set = nightfall({ scene, sun, pool, dome, wall });
    set(1);
    expect(now().slice(0, 4).every((v, i) => v > 0 && v < day[i]!)).toBe(true);
    expect(wall.material.color.b).toBeGreaterThan(wall.material.color.r);
    set(0);
    expect(now()).toEqual(day);
});
