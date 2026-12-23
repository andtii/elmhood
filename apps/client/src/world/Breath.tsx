// Draws everybody's breath in the cold (breath.ts), once all that moves is where it is.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { AFTER_ALL, useTimedFrame } from '../meter/timing.ts';
import { inHall } from '../hall/geom.ts';
import { knownHalls } from '../hall/Halls.tsx';
import { environment } from '../sky/environment.ts';
import { rideUi } from '../trains/riding.ts';
import { breath, breathAt, pastLens } from './breath.ts';
import { contacts, shownIn } from './contact.ts';
import { Puffs } from './puffs.ts';

export const Breath = component((ctx) => {
    const three = useThree(), puffs = new Puffs('breath', 160, true);
    const put = (x: number, y: number, z: number, big: number, dense: number) => {
        const c = three.camera?.position, seen = c ? pastLens(Math.hypot(x - c.x, y - c.y, z - c.z)) : 1;
        if (seen > 0) puffs.put(x, y, z, big, dense * seen);
    };
    breath.hidden = (x, y, z, whose) => {
        if (rideUi.inside || (whose && !shownIn(whose, contacts.mesh))) return true;
        for (const h of knownHalls) if (inHall(h, x, y, z)) return true;
        return false;
    };
    useTimedFrame('andedräkt', (_, dt) => {
        breath.now = breathAt(environment.airTemperature);
        breath.flush(Math.min(dt, 0.1), put);
        puffs.flush();
    }, AFTER_ALL);
    ctx.onUnmounted(() => { breath.now = 0; puffs.dispose(); });
    return () => <primitive object={puffs.points} />;
});
