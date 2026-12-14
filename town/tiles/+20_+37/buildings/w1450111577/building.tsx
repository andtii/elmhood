// Växjövägen 304, OSM w1450111577: workshop, Diö Elinstallationer AB; pale yellow brick gable towards the road; roof colour guessed (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5120.8, -9362.4], { wall: '#d8c79b', roof: '#47484b' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
