import { beforeEach, describe, expect, it } from 'vitest';
import { hud } from '../hudState.ts';
import { OwnEyes } from './ownEyes.ts';

const press = () => { hud.view = hud.view === 'first' ? 'third' : 'first'; };
let eyes: OwnEyes;
beforeEach(() => { hud.view = 'third'; eyes = new OwnEyes(); });

describe('the view where the camera behind has no room', () => {
    it('is first-person in there, and as it was after', () => {
        eyes.hold(false); expect(hud.view).toBe('third');
        eyes.hold(true); eyes.hold(true); expect(hud.view).toBe('first');
        eyes.hold(false); expect(hud.view).toBe('third');
    });
    it('whoever had first-person keeps it', () => {
        hud.view = 'first';
        eyes.hold(true); eyes.hold(false); eyes.hold(false);
        expect(hud.view).toBe('first');
    });
    it('a view the player chooses in there is theirs, in there and after', () => {
        eyes.hold(true); press(); eyes.hold(true); expect(hud.view).toBe('third');
        eyes.hold(false); expect(hud.view).toBe('third');
        // there and back again: first-person was their last word
        eyes.hold(true); press(); eyes.hold(true); press(); eyes.hold(true);
        eyes.hold(false); expect(hud.view).toBe('first');
    });
    it('the same when they had first-person, and the next time begins anew', () => {
        hud.view = 'first';
        eyes.hold(true); press(); eyes.hold(true); eyes.hold(false); expect(hud.view).toBe('third');
        eyes.hold(true); expect(hud.view).toBe('first');
        eyes.hold(false); expect(hud.view).toBe('third');
    });
});
