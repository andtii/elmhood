// Linnévägen 4, OSM w1448251013: storey and a half; white boards, dark tile roof with solar panels, behind a tall hedge (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5052.0, -9108.4], { wall: '#eeede8', roof: '#3a3b3e' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
