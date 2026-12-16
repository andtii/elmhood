// Sandgatan, OSM w1450111564: storey and a half; white, red tile roof, behind the trees (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5164.6, -9549.2], { wall: '#eeede8', roof: '#9c4a36' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
