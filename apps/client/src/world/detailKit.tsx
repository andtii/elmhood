// A building.tsx's default export in one line: `export default detail('name', (s) => { ... })`.
// The build function fills the site's MeshBuilder and signs (makeSite in @elmhood/town-kit); this
// turns them into one mesh in the shared building material (lit windows at night, weather), the
// signs' one draw call and the drawn badges, and frees them all when the building unloads.
import { component } from 'sigx';
import { Group, Mesh } from 'three';
import { createBuildingMaterial, makeSite, type Site } from '@elmhood/town-kit';
import type { BuildingDetailProps } from './detail.ts';

export function detail(name: string, build: (s: Site) => void) {
    return component<BuildingDetailProps>((ctx) => {
        const s = makeSite(ctx.props.gen, ctx.props.heightAt);
        build(s);
        const geo = s.m.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        const group = new Group();
        const sheet = s.signs.build();
        group.add(mesh, ...(sheet ? [sheet] : []), ...s.marks.meshes);
        ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); s.signs.dispose(); s.marks.dispose(); });
        return () => <primitive object={group} />;
    });
}
