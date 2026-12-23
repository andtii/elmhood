// Draws the patches where people, cars and animals meet the ground (contact.ts): last of all that moves, once they are where they are.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { contacts, stillStands } from './contact.ts';

export const Contacts = component(() => {
    useTimedFrame('markkontakt', () => { stillStands(me.position.x, me.position.z); contacts.flush(); });
    return () => <primitive object={contacts.mesh} />;
});
