// Draws the patches where people, cars and animals meet the ground (contact.ts): last of all that moves, once they are where they are.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { contacts } from './contact.ts';

export const Contacts = component(() => {
    useTimedFrame('markkontakt', () => contacts.flush());
    return () => <primitive object={contacts.mesh} />;
});
