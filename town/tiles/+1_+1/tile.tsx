// Hand-placed things for tile +1_+1 (props.ts): one mesh that stays, one with the pavement cafés
// that is out from May to September, and the signs.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildProps } from './props.ts';

export default component<TileLayerProps>((ctx) => {
    const props = buildProps(ctx.props.heightAt);
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
    const root = new Group();
    const add = (m: MeshBuilder, name: string) => {
        const mesh = new Mesh(m.geometry(), mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        root.add(mesh);
        return mesh;
    };
    // one mesh for what stays: the solid things and the rest
    const all = new MeshBuilder();
    for (const k of ['pos', 'col', 'fa', 'fb'] as const) { for (const v of props.solid[k]) all[k].push(v); for (const v of props.soft[k]) all[k].push(v); }
    const stays = add(all, 'furniture'), summer = add(props.summer, 'summer furniture');
    const signs = props.signs.build();
    if (signs) root.add(signs);
    const season = () => { const month = Number(environment.date.slice(5, 7)); summer.visible = month >= 5 && month <= 9; };
    season();
    const timer = setInterval(season, 5000);
    const col = props.solid.trimesh();
    ctx.onUnmounted(() => { clearInterval(timer); stays.geometry.dispose(); summer.geometry.dispose(); mat.dispose(); props.signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
