// Hand-placed things for tile +19_+37 (Diö): a caravan on the lawn behind a house on Åspromenaden, its door
// towards the house, with a lit string of bulbs and a lantern after dark (husvagn.ts). Made up, not
// from a photo: a caravan such as stands on many Swedish lawns.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group } from 'three';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { buildCaravan, type CaravanAt } from './husvagn.ts';

/** Behind the house, on the grass: its middle, along the plot, the door side towards the house. */
const CARAVAN: CaravanAt = { x: 4789.5, z: -9414, angle: 0.1307, door: 1 };

export default component<TileLayerProps>((ctx) => {
    const caravan = buildCaravan('tile +19_+37 husvagn', CARAVAN, ctx.props.heightAt);
    const root = new Group();
    root.name = 'tile +19_+37';
    root.add(...caravan.objects);
    ctx.onUnmounted(() => caravan.dispose());
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[caravan.collider.vertices, caravan.collider.indices]} />
        </group>
    );
});
