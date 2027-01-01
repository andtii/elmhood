// The view held first-person for as long as one is somewhere the third-person camera has no room: a hall, a lift's car, a
// tunnel. What the player had is noted as it begins and is theirs again after, unless they chose a view themself meanwhile:
// then that one stays. Nothing of it is remembered by the device. Each place has one of its own. Tested.
import { hud } from '../hudState.ts';

export class OwnEyes {
    private held = false;
    /** what to go back to (null: the player has chosen since) */
    private before: typeof hud.view | null = null;

    /** Every frame: is one in there now? */
    hold(on: boolean) {
        if (on && !this.held) { this.held = true; this.before = hud.view; hud.view = 'first'; }
        else if (this.held && hud.view !== 'first') this.before = null;
        if (!on && this.held) { this.held = false; if (this.before) hud.view = this.before; }
    }
}
