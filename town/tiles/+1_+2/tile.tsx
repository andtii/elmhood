// Hand-placed things for tile +1_+2 (Skolgatan, Brogatan, Folkets Hus): see props.ts. The terrace's
// tables and parasols stand out from May to September.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildProps } from './props.ts';

export default component<TileLayerProps>((ctx) => {
    const { signs, props, glass, summer, collider } = buildProps(ctx.props.heightAt);
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const glassMat = new MeshStandardMaterial({ color: '#a9bcc4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false });
    const root = new Group();
    const solid = new Mesh(props, mat), out = new Mesh(summer, mat);
    solid.castShadow = solid.receiveShadow = out.castShadow = out.receiveShadow = true;
    root.add(solid, out, new Mesh(glass, glassMat));
    const sheet = signs.build();
    if (sheet) root.add(sheet);
    const season = () => { const month = Number(environment.date.slice(5, 7)); out.visible = month >= 5 && month <= 9; };
    season();
    const timer = window.setInterval(season, 5000);
    ctx.onUnmounted(() => {
        clearInterval(timer);
        for (const g of [props, glass, summer]) g.dispose();
        signs.dispose(); mat.dispose(); glassMat.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[collider.vertices, collider.indices]} />
        </group>
    );
});
