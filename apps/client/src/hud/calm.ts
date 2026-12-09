// Calm mode's rule (pure, tested): the toolbar and the corners fade once the player has been
// moving for FADE_AFTER ms with nothing open and no free mouse pointer moving, and come back
// WAKE_AFTER ms after the player stops, at once when the pointer moves or something opens.

export const FADE_AFTER = 2500;
export const WAKE_AFTER = 600;

export type CalmInput = {
    now: number;
    /** walking, running or flying */
    moving: boolean;
    /** when the mouse last moved with the pointer free (not steering), or a touch on the HUD */
    pointerAt: number;
    /** a panel, the map, search, the emote wheel or a prompt is up, or we are talking */
    busy: boolean;
};

export class CalmRule {
    private movingSince = -1;
    private stillSince = -1;
    calm = false;

    step(i: CalmInput): boolean {
        if (i.moving) { if (this.movingSince < 0) this.movingSince = i.now; this.stillSince = -1; }
        else { if (this.stillSince < 0) this.stillSince = i.now; this.movingSince = -1; }
        if (i.busy || i.now - i.pointerAt < FADE_AFTER) this.calm = false;
        else if (i.moving && i.now - this.movingSince >= FADE_AFTER) this.calm = true;
        else if (!i.moving && i.now - this.stillSince >= WAKE_AFTER) this.calm = false;
        return this.calm;
    }
}
