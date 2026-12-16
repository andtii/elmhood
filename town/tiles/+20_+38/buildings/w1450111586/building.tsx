// Svanströmsgatan, by Isgatan, OSM w1450111586: storey and a half; light blue-grey boards, white trim, dark grey roof (Street View).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5134.9, -9600.3], { wall: '#b9c2c8', roof: '#3f4144' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
