// The banner (zone B) when a new version of the game has gone out while this page was open.
import { component } from 'sigx';
import { newVersion } from './watch.ts';
import { savePosition } from '../state.ts';
import './version.css';

export const NewVersion = component(() => () =>
    newVersion.on && !newVersion.closed
        ? <div class="new-version" role="status">
            <span>En ny version av spelet finns</span>
            <button class="nv-reload" onClick={() => { savePosition(); location.reload(); }}>Ladda om</button>
            <button class="nv-close" aria-label="Stäng" onClick={() => { newVersion.closed = true; }}>✕</button>
        </div>
        : null);
