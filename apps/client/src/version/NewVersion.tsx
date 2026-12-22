// The banner (zone B) when a new version of the game has gone out while this page was open.
import { component } from 'sigx';
import { newVersion } from './watch.ts';
import { savePosition } from '../state.ts';
import { Banner } from '../hud/Banner.tsx';

export const NewVersion = component(() => () =>
    newVersion.on && (newVersion.must || !newVersion.closed)
        ? <Banner text={newVersion.must ? 'Spelet har uppdaterats' : 'En ny version av spelet finns'} act="Ladda om" onAct={() => { savePosition(); location.reload(); }} onClose={newVersion.must ? undefined : () => { newVersion.closed = true; }} />
        : null);
