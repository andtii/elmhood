// Draws everybody's breath in the cold (breath.ts), once all that moves is where it is.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { inHall } from '../hall/geom.ts';
import { knownHalls } from '../hall/Halls.tsx';
import { environment } from '../sky/environment.ts';
import { rideUi } from '../trains/riding.ts';
import { breath, breathAt } from './breath.ts';
import { contacts, shownIn } from './contact.ts';
import { Puffs } from './puffs.ts';

export const Breath = component((ctx) => {
    const puffs = new Puffs('breath', 160, true), put = puffs.put.bind(puffs);
    breath.hidden = (x, y, z, whose) => {
        if (rideUi.inside || (whose && !shownIn(whose, contacts.mesh))) return true;
        for (const h of knownHalls) if (inHall(h, x, y, z)) return true;
        return false;
    };
    useTimedFrame('andedräkt', (_, dt) => {
        breath.now = breathAt(environment.airTemperature);
        breath.flush(Math.min(dt, 0.1), put);
        puffs.flush();
    });
    ctx.onUnmounted(() => { breath.now = 0; puffs.dispose(); });
    return () => <primitive object={puffs.points} />;
});
