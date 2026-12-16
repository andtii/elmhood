// Rådjursvägen, OSM w1149756636: a small outbuilding, colours guessed from its neighbours.
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '@elmhood/town-kit';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [-937.4, -783.6], { wall: '#d9dbd8', roof: '#55585b', plain: true });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
