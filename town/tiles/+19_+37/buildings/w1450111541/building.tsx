// by Store Backegatan, OSM w1450111541: storey and a half; red brick, storey and a half, white trim, black tile roof (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [4905.9, -9453.6], { wall: '#9a4a38', roof: '#2e2f31' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
