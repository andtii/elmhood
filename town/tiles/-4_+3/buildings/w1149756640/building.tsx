// Rådjursvägen, OSM w1149756640: a small outbuilding, colours guessed from its neighbours.
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [-918.6, -793.4], { wall: '#eeede7', roof: '#4a4d50', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
