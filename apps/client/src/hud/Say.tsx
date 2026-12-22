// The short line at the top (say.ts).
import { component } from 'sigx';
import { said } from './say.ts';

export const Say = component(() => () => (said.line ? <div class="hud-say" aria-live="polite">{said.line}</div> : null));
