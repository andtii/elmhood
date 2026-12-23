// The patches under what moves are this picture's, not the last one's: they are sent after everybody has said where they are, also those
// mounted long after (Game.tsx mounts the cars, the buses and the animals once the player stands).
import { component, signal } from 'sigx';
import { createRoot, useFrame } from '@sigx/three';
import { Matrix4 } from 'three';
import { expect, it } from 'vitest';
import { contacts } from './contact.ts';
import { Contacts } from './Contacts.tsx';

it('a car that comes later than the patches has its own where it is now', async () => {
    const s = signal({ late: false }), at = new Matrix4();
    let x = 0;
    const Car = component(() => { useFrame(() => { x += 5; contacts.push(new Matrix4().setPosition(x, 0, 0), 1, 2, 0.7); }); return () => null; });
    const Town = component(() => () => <><Contacts />{s.late ? <Car /> : null}</>);
    const root = createRoot(null, { gl: { render() {} }, frameloop: 'never', size: { width: 10, height: 10 } });
    await root.render(<Town />);
    root.advance(0.016);
    s.late = true;
    await new Promise((r) => setTimeout(r, 0));
    for (let i = 0; i < 3; i++) {
        root.advance(0.016);
        expect(x).toBe(5 * (i + 1));
        expect(contacts.mesh.count).toBe(1);
        contacts.mesh.getMatrixAt(0, at);
        expect(at.elements[12]).toBe(x);
    }
    root.unmount();
});
