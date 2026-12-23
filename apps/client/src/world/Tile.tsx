// One loaded tile: generated objects, static colliders, and any hand-detailed content.
import { component, type Define } from 'sigx';
import { objectRef, useThree } from '@sigx/three';
import { solidMesh } from '../physics/solidMesh.ts';
import { timed, useTimedFrame } from '../meter/timing.ts';
import { Group, type PerspectiveCamera } from 'three';
import { useRapier } from '@sigx/three-rapier';
import { MeshBuilder, addBuilding, type GenTile } from '@elmhood/town-kit';
import { drawTile, takeMade, unmake } from './madeTiles.ts';
import { letGo } from './letGo.ts';
import { onePass } from './onePass.ts';
import { onRedraw } from './redraw.ts';
import { inSlots, nearestFirst } from './slots.ts';
import { standStillUnlessMoved } from './standStill.ts';
import { handBuilt } from './steps.ts';
import { fromView } from './fromView.ts';
import { addLamps, platformLamps, removeLamps } from '../sky/lamps.ts';
import { removeSlots, tileSlotsCame } from '../bikes/store.ts';
import { tileBins } from '../places/routine.ts';
import { onPlatform } from './platformThings.ts';
import { hallsOf } from '../hall/found.ts';
import { hallLamps } from '../hall/geom.ts';
import { detailLoaders, tileLayerLoaders, tileData } from './tileIndex.ts';
import { registerTerrain, unregisterTerrain, sampleGrid } from './terrain.ts';
import { topAtOf } from './ground/topAt.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidLater } from '../physics/later.ts';
import { fitDetail } from './lod.ts';
import { doorSteps } from './handSteps.ts';
import { AsIs, type DetailModule, type Made } from './detail.ts';

type Props = Define.Prop<'id', string, true>;

/** Which Tile has each id now: a tile made again (TileStreamer.tsx) is mounted beside the old one, in either order,
 *  and the old one's leaving must not take what the new one has put in the town's lists. */
const owner = new Map<string, object>();

export const Tile = component<Props>((ctx) => {
    const t = tileData.get(ctx.props.id)! as GenTile;
    const me = {};
    owner.set(t.id, me);
    const rapier = useRapier(), three = useThree();
    const heightAt = (x: number, z: number) => sampleGrid(t.terrain[0], x, z), topAt = topAtOf(heightAt);

    // Buildings with a hand-made building.tsx replace their generated massing.
    const details = detailLoaders.get(t.id) ?? new Map<string, () => Promise<DetailModule>>();
    const { key: solidKey, objs, handles, mass } = takeMade(t.id);
    registerTerrain(t);
    tileSlotsCame(t.id, objs.slots);
    let shown = objs;
    const generated = new Group();
    generated.add(objs.root);
    // the halls' ceiling lights
    addLamps(`halls ${t.id}`, hallsOf(t).flatMap((h) => hallLamps(h, h.ceilingY < heightAt(h.floor[0]![0], h.floor[0]![1]) + 1.5)));
    addLamps(`platforms ${t.id}`, t.areas.filter((a) => a.kind === 'platform' && a.top?.length).flatMap((a) => platformLamps(a.ring, a.top![0])).filter((l) => !t.props.some((p) => p.kind === 'lamp' && onPlatform(p) && Math.hypot(p.p[0] - l.x, p.p[1] - l.z) < 22)));

    const R = rapier.rapier!, world = rapier.world!;
    // Hand-detailed buildings are left out of the merged mesh; keep their generated massing as
    // the collider so detail authors get physics for free (they only add visuals). A building.tsx
    // that exports `collider(gen)` (a building you can walk into) replaces its massing with that,
    // once its module has loaded.
    const own = new Set<string>();
    let massHandle = mass;
    const addMass = () => {
        dropCollider(world, massHandle);
        massHandle = -1;
        const detailMass = new MeshBuilder();
        for (const b of t.buildings) if (details.has(b.id) && !own.has(b.id)) addBuilding(detailMass, b);
        if (!detailMass.triangles) return;
        const m = detailMass.trimesh();
        massHandle = solidMesh(world, R, m);
    };
    let gone = false;

    const loaded = ctx.signal({ list: [] as { key: string; what: string; of: () => Made }[] });
    /** how many of its hand-made buildings, and its own things, aren't there yet; the steps up to doors that hang come after them all */
    let left = details.size + (tileLayerLoaders.has(t.id) ? 1 : 0), steps: ReturnType<typeof doorSteps> | null = null;
    /** frames in which to look for new hand-made content, to let go of its vertices once drawn */
    let fresh = 0;
    const mount = (bid: string, gen: GenTile['buildings'][0], m: DetailModule) => {
        if (gone) return;
        if (typeof m.collider === 'function') {
            const c = m.collider(gen);
            handles.push(solidMesh(world, R, c));
            own.add(bid);
            addMass();
        }
        const made: Made = { C: m.default, props: { gen, heightAt } };
        timed('handgjort', () => { loaded.list.push({ key: bid, what: bid, of: () => made }); }, `${t.id} ${bid}`);
        left--;
        fresh = 3;
    };
    for (const [bid, load] of details) {
        const gen = t.buildings.find((b) => b.id === bid);
        if (!gen) { console.warn(`detail for ${bid} but tile ${t.id} has no such building`); left--; continue; }
        load().then((m) => {
            if (!gone) void nearestFirst(() => mount(bid, gen, m), () => fromView(three.camera!, gen.footprint[0]!));
        });
    }
    const layer = tileLayerLoaders.get(t.id), middle: [number, number] = [(t.bounds.minX + t.bounds.maxX) / 2, (t.bounds.minZ + t.bounds.maxZ) / 2];
    // it is built on its ground as the physics has it (topAt): riding, that may still wait (physics/later.ts)
    layer?.().then(async (m) => { await solidLater.ground(solidKey); return m; }).then((m) => nearestFirst(() => {
        if (gone) return;
        const made: Made = { C: m.default, props: { tile: t, heightAt, topAt } };
        timed('handgjort', () => { loaded.list.push({ key: '__tile', what: '__tile', of: () => made }); }, `${t.id} tile`);
        left--;
        fresh = 3;
    }, () => fromView(three.camera!, middle)));

    // hand-made content: no more of it than shows from where the camera is
    const hand = objectRef<Group>();
    let since = Math.random() * 0.3;
    let look: (() => void) | null = null;
    let built = handBuilt.n;
    useTimedFrame('rutor', (_, dt) => {
        if (hand.current) look ??= standStillUnlessMoved(hand.current);
        // what was built in parts (world/steps.ts) is let go of once it is done
        if (built !== handBuilt.n) { built = handBuilt.n; fresh = 3; }
        // (rays find the walls of shops: places/Shops.tsx)
        if (fresh > 0 && hand.current) { fresh--; onePass(hand.current); letGo(hand.current, (m) => (m.geometry.userData.wide ? 'shape' : 'all')); }
        since += dt;
        if (since < 0.3 || !hand.current) return;
        since = 0;
        look!();
        if (!left && !steps && !handBuilt.pending) {
            steps = doorSteps(t, t.buildings.filter((b) => details.has(b.id)), hand.current, topAt, (tileBins.get(t.id) ?? []).map((q) => q.home));
            void inSlots([...steps.parts, () => {
                const col = !gone && steps!.finish(generated);
                if (col) handles.push(solidMesh(world, R, col));
            }]);
        }
        fitDetail(hand.current, three.camera as unknown as PerspectiveCamera, three.gl!.domElement!.height);
    });

    // the graphics card has lost everything: draw it all again; what is solid stays as it is
    let turn = 0;
    const stopRedraw = onRedraw(async () => {
        const mine = ++turn;
        generated.visible = false;
        if (hand.current) hand.current.visible = false;
        const objs = await drawTile(t);
        if (gone || mine !== turn) { objs.dispose(); return; }
        generated.remove(shown.root);
        shown.dispose();
        shown = objs;
        generated.add(objs.root);
        generated.visible = true;
        await inSlots(loaded.list.map(({ what }) => () => {
            if (gone || mine !== turn) return;
            loaded.list = loaded.list.map((l) => (l.what === what ? { ...l, key: `${what} ${mine}` } : l));
            fresh = 3;
        }));
        if (hand.current && mine === turn) hand.current.visible = true;
    });

    ctx.onUnmounted(() => {
        gone = true;
        stopRedraw();
        steps?.dispose();
        if (owner.get(t.id) === me) {
            owner.delete(t.id);
            unregisterTerrain(t.id);
            removeSlots(t.id);
            removeLamps(`halls ${t.id}`);
            removeLamps(`platforms ${t.id}`);
        }
        unmake({ key: solidKey, objs: shown, handles, mass: massHandle }, world);
    });

    return () => (
        <group name={`tile-${t.id}`}>
            <primitive object={generated} />
            <group ref={hand} name="hand-made">
                {loaded.list.map(({ key, of }) => <AsIs key={key} of={of} />)}
            </group>
        </group>
    );
});
