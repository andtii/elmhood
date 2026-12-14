// Hand-placed things for tile +1_+1 (props.ts): one mesh that stays, one with the pavement cafés
// that is out from May to September, and the signs.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildProps } from './props.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

export default component<TileLayerProps>((ctx) => {
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
    const root = new Group();
    // what is solid of it comes with the last part (tables, benches, racks: none of it a floor)
    const ui = ctx.signal({ col: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [mat];
    let timer = 0;
    ctx.onUnmounted(() => { clearInterval(timer); for (const m of made) m.dispose(); });
    const add = (m: MeshBuilder, name: string) => {
        const geo = m.geometry(), mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        made.push(geo);
        root.add(mesh);
        return mesh;
    };

    // a part a step (world/steps.ts): the things, then what stays, then the summer's and the signs
    void inParts(ctx, root, (function* () {
        const props = buildProps(ctx.props.heightAt);
        made.push(props.signs);
        yield;
        // one mesh for what stays: the solid things and the rest
        const all = new MeshBuilder();
        for (const k of ['pos', 'col', 'fa', 'fb'] as const) { for (const v of props.solid[k]) all[k].push(v); for (const v of props.soft[k]) all[k].push(v); }
        add(all, 'furniture');
        yield;
        const summer = add(props.summer, 'summer furniture');
        const signs = props.signs.build();
        if (signs) root.add(signs);
        const season = () => { const month = Number(environment.date.slice(5, 7)); summer.visible = month >= 5 && month <= 9; };
        season();
        timer = window.setInterval(season, 5000);
        ui.col = props.solid.trimesh();
    })(), `${ctx.props.tile.id} tile`).catch((e: unknown) => console.warn('tile +1_+1:', e));

    return () => (
        <group>
            <primitive object={root} />
            {ui.col && <Collider shape="trimesh" args={[ui.col.vertices, ui.col.indices]} />}
        </group>
    );
});
