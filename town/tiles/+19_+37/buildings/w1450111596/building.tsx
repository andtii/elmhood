// by Store Backegatan, OSM w1450111596: low house; light grey, grey roof (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [4929.5, -9495.3], { wall: '#c9cbc8', roof: '#5d6064' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
