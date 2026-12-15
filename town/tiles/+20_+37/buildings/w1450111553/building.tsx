// Föreningsgatan, OSM w1450111553: house; no Street View on Föreningsgatan: like its neighbours (guessed).
// The generated massing in these colours, door towards the street. See ../../refs.md.
import { component } from 'sigx';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { buildHouse } from '../../house.ts';

export default component<BuildingDetailProps>((ctx) => {
    const house = buildHouse(ctx.props.gen, [5050.6, -9458.1], { wall: '#e2c86f', roof: '#5a5b5d' });
    ctx.onUnmounted(() => house.dispose());
    return () => <primitive object={house.mesh} />;
});
