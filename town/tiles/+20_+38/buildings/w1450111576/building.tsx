// Skyttegatan 2, OSM w1450111576: garage; dark garage at the end of the drive (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5066.6, -9589.5], { wall: '#3d3f42', roof: '#2b2c2e', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
