// In a tunnel the view goes first-person, as in a hall: from behind one saw only the wall over its mouth. On foot, on a
// bicycle or a board, and driving a car; a bus and a train have cameras of their own.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { mine as car } from '../taxi/taxis.ts';
import { trainRide } from '../trains/riding.ts';
import { ridden } from '../vehicles/rider.ts';
import { roofOver } from '../world/ground/groundRay.ts';
import { genTileAt } from '../world/terrain.ts';
import { byTunnel, InTunnel, ROOF } from './inTunnel.ts';
import { OwnEyes } from './ownEyes.ts';

/** How far from under the roof the camera behind is out too (m): on foot and on a bicycle, and behind a car. */
const BEHIND = 5.2, BEHIND_CAR = 9;

export const TunnelEyes = component((ctx) => {
    const tunnel = new InTunnel(), eyes = new OwnEyes();
    useTimedFrame('tunnel', () => {
        const { x, y, z } = me.position, roads = ridden() || trainRide.id ? undefined : genTileAt(x, z)?.roads;
        eyes.hold(tunnel.step(!!roads && byTunnel(roads, x, z) && roofOver(x, y, z, ROOF), x, y, z, car.on ? BEHIND_CAR : BEHIND));
    });
    ctx.onUnmounted(() => eyes.hold(false));
    return () => null;
});
