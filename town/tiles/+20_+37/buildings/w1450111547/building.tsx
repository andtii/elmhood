// Svanströmsgatan 2, OSM w1450111547: storey and a half; white, brown-red roof with a dormer (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5074.2, -9412.8], { wall: '#efeee9', roof: '#7c4335' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
