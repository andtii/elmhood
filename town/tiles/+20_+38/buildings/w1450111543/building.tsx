// Isgatan, OSM w1450111543: outbuilding; falu red outbuilding behind the grey house (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5120.9, -9606.2], { wall: '#8e2b20', roof: '#3a3433', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
