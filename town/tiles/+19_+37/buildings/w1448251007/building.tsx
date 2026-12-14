// by Skyttegatan, OSM w1448251007: low house; falu red boards, grey roof, long and low (Street View, far off).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [4904.8, -9323.3], { wall: '#8e2f26', roof: '#5d6064' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
