// Svanströmsgatan 1, OSM w1450111560: storey and a half; pale yellow, grey roof (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5027.7, -9348.1], { wall: '#e9dfb5', roof: '#5a5b5d' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
