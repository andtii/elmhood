// A building.tsx's default export in one line: `export default detail('name', (s) => { ... })`.
// The build function fills the site's MeshBuilder and signs (makeSite in @elmhood/town-kit); this
// turns them into one mesh in the shared building material (lit windows at night, weather), the
// signs' one draw call and the drawn badges, and frees them all when the building unloads. A build
// function that is a generator (`function* (s) { …; yield; … }`) is built a part a frame (world/steps.ts).
// `also` hangs something of its own on the building once it is built (a live poster wall: folkan/wall.ts),
// from the same site, and frees it with the building.
import { component } from 'sigx';
import { Group, Mesh, type BufferGeometry, type Object3D } from 'three';
import { createBuildingMaterial, makeSite, type Site } from '@elmhood/town-kit';
import type { BuildingDetailProps } from './detail.ts';
import { inParts } from './steps.ts';
import type { Parts } from './slots.ts';

export function detail(name: string, build: (s: Site) => void | Parts, also?: (s: Site) => { object: Object3D; dispose(): void }) {
    return component<BuildingDetailProps>((ctx) => {
        const s = makeSite(ctx.props.gen, ctx.props.heightAt);
        const group = new Group();
        let made: { dispose(): void } | null = null;
        const finish = (geo: BufferGeometry) => {
            const mat = createBuildingMaterial();
            const mesh = new Mesh(geo, mat);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.name = name;
            const sheet = s.signs.build();
            group.add(mesh, ...(sheet ? [sheet] : []), ...s.marks.meshes);
            const extra = also?.(s);
            if (extra) group.add(extra.object);
            made = { dispose() { geo.dispose(); mat.dispose(); extra?.dispose(); } };
        };
        // a generator yields between its parts: built over the frames to come (world/steps.ts)
        const r = build(s);
        if (r && typeof (r as Parts).next === 'function') {
            void inParts(ctx, group, (function* () { yield* r as Generator; yield; finish(yield* s.m.geometryParts()); })(), name).catch((e) => console.warn(`${name}: not built`, e));
        } else finish(s.m.geometry());
        ctx.onUnmounted(() => { made?.dispose(); s.signs.dispose(); s.marks.dispose(); });
        return () => <primitive object={group} />;
    });
}
