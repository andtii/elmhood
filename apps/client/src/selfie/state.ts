// A selfie: open or not, the countdown and the picture taken. The picture is the page's own until the
// player saves it on their device: nothing of it is sent or kept anywhere.
import { signal } from 'sigx';
import { friends } from '../friends/store.ts';
import { view } from '../hud/view.ts';
import type { Pin } from '../player/pin.ts';

export const selfie = signal({
    on: false,
    /** seconds left of the countdown (0: none) */
    count: 0,
    /** the picture taken (a blob's address), '' while aiming */
    url: '', name: '',
    /** friends in the picture, and near enough to be */
    inPic: 0, near: 0,
    /** why there is no selfie now, for a moment */
    note: '',
});
/** Where the phone is held this frame (Player.tsx sets it): what the friends look at. */
export const phone = { at: null as Pin | null, /** take the picture with the next frame */ snap: false, /** the camera was in the phone the frame before */ was: false };

let timer = 0, noteTimer = 0;
const forget = () => { if (selfie.url) URL.revokeObjectURL(selfie.url); selfie.url = ''; };

export function openSelfie() {
    if (selfie.on) return;
    clearTimeout(noteTimer); selfie.note = '';
    selfie.inPic = 0; selfie.near = 0;
    selfie.on = true;
    view.photo = true;   // nothing but the town, as in photo mode
}
export function closeSelfie(note = '') {
    clearInterval(timer);
    forget();
    phone.at = null; phone.snap = false;
    selfie.count = 0;
    if (selfie.on) { selfie.on = false; view.photo = false; }
    if (note) { selfie.note = note; clearTimeout(noteTimer); noteTimer = window.setTimeout(() => { selfie.note = ''; }, 3500); }
}
/** Three, two, one: time for everybody to wave. With a picture up: back to aiming. */
export function shoot() {
    if (!selfie.on || selfie.count || phone.snap) return;
    if (selfie.url) { forget(); return; }
    selfie.count = 3;
    clearInterval(timer);
    timer = window.setInterval(() => { if (--selfie.count <= 0) { clearInterval(timer); selfie.count = 0; phone.snap = true; } }, 800);
}

/** Saves the picture on this device, as a file of the player's own. */
export function savePicture() {
    if (!selfie.url) return;
    const a = document.createElement('a');
    a.href = selfie.url; a.download = selfie.name;
    document.body.append(a); a.click(); a.remove();
}

/** Whether `pid` is a friend: they turn to our phone, on our own screen only. */
export const isFriend = (pid: string) => pid !== '' && !!friends.list?.friends.some((f) => f.pid === pid);
