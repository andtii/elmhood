// Whether the player moves, by any of the ways there are: what closes a match's end screen
// (sides.ts `EndScreen`), in every match alike.
import { gamepad } from '../input/pad.ts';
import { touch } from '../touch/input.ts';
import { MOVE_KEYS } from './sides.ts';

/** A key that walks is down (`keys`: those held), or the gamepad's or the touch stick is pushed. */
export function moving(keys: ReadonlySet<string>): boolean {
    for (const k of keys) if (MOVE_KEYS.has(k)) return true;
    const gp = gamepad();
    return (!!gp && Math.hypot(gp.axes[0] ?? 0, gp.axes[1] ?? 0) > 0.2) || Math.hypot(touch.moveX, touch.moveY) > 0.1;
}
