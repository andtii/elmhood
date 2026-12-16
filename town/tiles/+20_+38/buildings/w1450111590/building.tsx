// Skyttegatan 4, OSM w1450111590: garage; white double garage behind the yellow house (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5037.6, -9538.0], { wall: '#eeede8', roof: '#6c6e70', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
