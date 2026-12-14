// by Växjövägen, OSM w1450111539: storey and a half; light grey vertical boards, white trim and porch, storey and a half, black roof (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [4986.1, -9258.2], { wall: '#d2d4d1', roof: '#2e2f31' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
