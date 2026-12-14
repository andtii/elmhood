// Linnévägen, by Växjövägen, OSM w1448251023: old outbuilding; grey-white boards, red tile roof, on the bank above the road (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [4990.4, -9041.4], { wall: '#d9dad6', roof: '#8c4733', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
