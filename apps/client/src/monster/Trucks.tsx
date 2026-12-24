// The monster trucks in the world: standing at their track, left somewhere, or driven (by us or by
// others), wherever the car fleet says they are (taxi/taxis.ts). Their wheels turn with the speed;
// one's own sinks on its springs as it lands (car.ts's `landed`). Two trucks, a few meshes each.
import { component } from 'sigx';
import { Group } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { bikes } from '../bikes/store.ts';
import { mine, taxis } from '../taxi/taxis.ts';
import { TRUCK_BAYS } from './depot.ts';
import { LOOKS, WHEEL, makeTruck, makeWheel, type TruckMesh } from './model.ts';
import { truckFeel } from './feel.ts';

/** Drawn this near (m). */
const VIEW = 400;

export const Trucks = component((ctx) => {
    const root = new Group();
    const wheel = makeWheel();
    const trucks = new Map<number, TruckMesh & { roll: number }>();
    TRUCK_BAYS.forEach((b, i) => {
        const t = { ...makeTruck(LOOKS[i % LOOKS.length]!, wheel.geo, wheel.mat), roll: 0 };
        t.group.visible = false;
        root.add(t.group);
        trucks.set(b.id, t);
    });

    useTimedFrame('monstertruck', (_, dt) => {
        for (const t of trucks.values()) t.group.visible = false;
        const { list, n } = taxis(performance.now()), p = me.position;
        for (let i = 0; i < n; i++) {
            const c = list[i]!, t = c.kind === 'monster' ? trucks.get(c.id) : undefined;
            if (!t || (c.x - p.x) ** 2 + (c.z - p.z) ** 2 > VIEW * VIEW || (mine.hidden && c.id === bikes.mine)) continue;
            t.group.visible = true;
            t.group.position.set(c.x, c.y, c.z);
            t.group.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
            t.roll -= (c.v * dt) / WHEEL.r;
            for (const w of t.wheels) w.rotation.x = t.roll;
            // one's own body dips on its springs after a landing, and leans a little in a bend
            const own = c.id === bikes.mine;
            t.body.position.y = own ? -truckFeel.dip : 0;
            t.body.rotation.z = own ? truckFeel.lean : 0;
        }
    });
    ctx.onUnmounted(() => { for (const t of trucks.values()) t.dispose(); wheel.geo.dispose(); wheel.mat.dispose(); });
    return () => <primitive object={root} />;
});
