// A churchyard as a tile's tile.tsx has it: `export default churchyard('name', { walls, gates, paths, graves, trees, ... })`,
// plain data in world metres. The wall, its gates, hedges, lamps and benches are what each tile says it saw, its large
// trees stand where Lantmäteriet's laser has them, as tall; which stones stand in a quarter is made up from their places,
// and none has a name. What isn't known is left out, and can be a line more in the plan later. Built in parts (steps.ts).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, barePole, bench, churchyardGate, frameBox, headstones, hedge, pathLamp, stepFlight, stoneWall, type V3, type Yard } from '@elmhood/town-kit';
import { environment } from '../sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../sky/lamps.ts';
import { mayStand, type ChurchyardPlan } from './churchyardPlan.ts';
import type { TileLayerProps } from './detail.ts';
import { GRAVEL, gravelPath } from './ground/laidPath.ts';
import { measuredTree, trunkColliders } from './nature/placement.ts';
import { buildTrees } from './nature/trees.ts';
import { inParts } from './steps.ts';
import { buildBarriers, type Barrier } from './nature/barriers.ts';

export const churchyard = (name: string, p: ChurchyardPlan) => component<TileLayerProps>((ctx) => {
    const { tile, heightAt } = ctx.props, b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: heightAt, month: Number(environment.date.slice(5, 7)) };
    const root = new Group(), ui = ctx.signal({ collider: null as null | { vertices: Float32Array; indices: Uint32Array } });
    root.name = name;
    let made: { dispose(): void }[] = [];
    void inParts(ctx, root, (function* () {
        yield;
        for (const w of p.walls ?? []) { stoneWall(b, w.pts as [number, number][], w.h, w.w, w.top); yield; }
        for (const s of p.steps ?? []) stepFlight(b, s.lo, s.hi, s.w, s.rail ? new Color(s.rail) : undefined);
        for (const g of p.gates ?? []) churchyardGate(b, g.at[0], g.at[1], g.angle, g.w, g);
        for (const h of p.hedges ?? []) hedge(b, h.pts as [number, number][], h.w, h.h);
        for (const [x, z, a] of p.benches ?? []) bench(b, x, z, a);
        for (const [x, z] of p.poles ?? []) { const f = new LocalFrame(x, z, 0, heightAt(x, z)); barePole(b.m, f, 0, 0, 0); frameBox(b.solid, f, -0.08, 0.08, -0.08, 0.08, -0.3, 3, GRAVEL); }
        const lights: Lamp[] = (p.lamps ?? []).map(([x, z, kind]) => { const y = pathLamp(b, x, z, kind ? { ball: kind === 'ball' } : p.lamp); return { x, y, z, r: 8, k: 0.6, small: true }; });
        yield;
        const houses = tile.buildings.map((h) => h.footprint as [number, number][]);
        for (const g of p.graves ?? []) { headstones(b, g.at[0], g.at[1], g.angle, g.l, g.w, { ...g, skip: (x, z) => !mayStand(p, houses, x, z) }); yield; }
        const trees = (p.trees ?? []).map(([x, z, high, crown, sp]) => measuredTree(tile, x, z, high, crown, sp)), t = trunkColliders(trees);
        for (let i = 0; i < t.length; i += 5) frameBox(b.solid, new LocalFrame(t[i]!, t[i + 2]!, 0, t[i + 1]!), -t[i + 3]!, t[i + 3]!, -t[i + 3]!, t[i + 3]!, 0, t[i + 4]!, GRAVEL);
        const wood = buildTrees(tile, trees);
        if (wood) { root.add(wood.object); made.push(wood); }
        yield;
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
        made.push(mat);
        const add = (geo: ReturnType<MeshBuilder['geometry']>, shadow: boolean) => { const mesh = new Mesh(geo, mat); mesh.castShadow = shadow; mesh.receiveShadow = true; root.add(mesh); made.push(geo); };
        if (p.paths?.length) {
            const g = new MeshBuilder();
            for (const w of p.paths) gravelPath(tile, g, w.pts, w.w, w.colour ? new Color(w.colour) : GRAVEL);
            add(g.geometry(), false);
            yield;
        }
        // the railings, as the tiles' and the gardens' fences are drawn
        const rails = p.rails && buildBarriers({ ...tile, barriers: p.rails.map((r, i): Barrier => ({ id: `${name}${i}`, kind: 'fence', type: r.iron ? 'iron' : 'railing', h: r.h ?? 1, pts: r.pts as [number, number][], colour: r.colour ?? '#26282a', on: r.on, y: r.y })) });
        if (rails) {
            root.add(rails.object); made.push(rails);
            const { vertices: v, indices: n } = rails.collider!;
            for (let i = 0; i < n.length; i += 3) b.solid.tri(...([0, 1, 2].map((k) => { const at = n[i + k]! * 3; return [v[at]!, v[at + 1]!, v[at + 2]!]; }) as [V3, V3, V3]), GRAVEL);
        }
        const solid = b.solid.trimesh();
        add(yield* b.m.geometryParts(), true);
        addLamps(name, lights);
        if (solid.indices.length) ui.collider = solid;
    })(), name).catch((e) => console.warn(`${name}: not built`, e));
    ctx.onUnmounted(() => { removeLamps(name); for (const d of made) d.dispose(); made = []; });
    return () => (
        <group>
            <primitive object={root} />
            {ui.collider && <Collider shape="trimesh" args={[ui.collider.vertices, ui.collider.indices]} />}
        </group>
    );
});
