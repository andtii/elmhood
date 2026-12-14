// Linnévägen 6, OSM w1448251010: villa, two storeys; light grey boards, red sheet-metal roof with cross gables, white balcony (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5042.9, -9061.1], { wall: '#d4d6d3', roof: '#a8493a' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
