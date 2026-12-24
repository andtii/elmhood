// Sharing a link: the device's own share sheet on a phone or a tablet, else the clipboard. Only when somebody presses, and the
// player's own device sends it, if they choose to: the game posts nothing anywhere. Tested in link.test.ts.
import { copy } from '../copy.ts';
import { TOUCH } from '../device.ts';

/** What to say of it: '' when the sheet did it, or was closed. */
export async function shareLink(what: { title: string; text: string; url: string }, copied: string, sheet = TOUCH && !!navigator.share): Promise<string> {
    if (sheet) {
        try { await navigator.share(what); return ''; }
        catch (e) { if ((e as Error).name === 'AbortError') return ''; }
    }
    return (await copy(what.url)) ? copied : 'Det gick inte att kopiera länken';
}
