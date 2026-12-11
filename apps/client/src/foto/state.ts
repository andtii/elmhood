// What the photo page is doing: the place chosen, the visit being photographed, what is on its way
// to the server, and the jobs there are. Plain data; `ui.tick` goes up when it changes.
import { signal } from 'sigx';
import { PHOTO, sideSeen, type JobState, type PhotoJob, type PhotoMeta, type Pt } from '@elmhood/protocol';
import { api, ApiError } from './api.ts';
import { fotoMap } from './FotoMap.tsx';
import { kept, newId, sendVisit, type Visit } from './outbox.ts';
import { poseNow, SEEKING } from './phone.ts';
import { middleOf, newRound, stopName, type RoundKind } from './round.ts';
import { frontOf, houseById, houseNear, housesIn, labelAt, labelOf, loadAddresses, town, type House } from './town.ts';

export const ui = signal({
    screen: 'map' as 'map' | 'camera' | 'review' | 'jobs' | 'round',
    /** goes up when anything in `st` changes */
    tick: 0,
    /** one line for the person holding the phone */
    msg: '',
    /** '': in, as far as it knows; 'sign-in': an admin has to sign in with their passkey; 'no': the
     *  account signed in here is no admin */
    gate: '' as '' | 'sign-in' | 'no',
});

/** A refusal that says who may not: the page asks to sign in instead. */
function shut(e: unknown): boolean {
    if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) return false;
    ui.gate = e.code === 'sign-in' ? 'sign-in' : 'no';
    ui.msg = e.message;
    return true;
}

export type Target = { building: string | null; x: number; z: number; label: string };

export const st = {
    chosen: null as Target | null,
    /** the place was tapped (not just guessed from the position) */
    tapped: false,
    draft: null as Visit | null,
    outgoing: [] as Visit[],
    jobs: [] as PhotoJob[],
    /** what is being sent right now: "3 av 12" */
    sending: '',
};
export const changed = () => { ui.tick++; };
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---------------------------------------------------------------- places

/** A place's outline and which of its sides is the front, when it is a building that has loaded. */
export function shapeOf(t: Target | Visit | null): { ring: Pt[]; front: number | null } | null {
    const h = t?.building ? houseById(t.building) : null;
    return h && { ring: h.footprint, front: frontOf(h) };
}

function targetOf(x: number, z: number, h: House | null): Target {
    if (!h) return { building: null, x, z, label: labelAt(x, z) };
    const n = h.footprint.length;
    return { building: h.id, label: labelOf(h), x: h.footprint.reduce((s, p) => s + p[0], 0) / n, z: h.footprint.reduce((s, p) => s + p[1], 0) / n };
}

function choose(t: Target, tapped: boolean) {
    st.chosen = t;
    st.tapped = tapped;
    fotoMap.chosen = { x: t.x, z: t.z, ring: shapeOf(t)?.ring };
    fotoMap.draw();
    changed();
}

/** Until somebody taps the map, the place is the house they stand at. */
function guess() {
    if (st.tapped || st.draft) return;
    const p = poseNow();
    if (p.x === undefined || p.z === undefined || p.acc! > 40) return;
    const h = houseNear(p.x, p.z, p.bearing);
    if (h && h.id !== st.chosen?.building) choose(targetOf(p.x, p.z, h), false);
}

let centred = false;
/** The phone's position or direction changed. */
export function phoneMoved() {
    const p = poseNow();
    if (p.x !== undefined && ui.msg === SEEKING) ui.msg = '';
    if (!centred && p.x !== undefined && p.z !== undefined) { centred = true; fotoMap.centre(p.x, p.z); }
    guess();
    if (ui.screen === 'map') fotoMap.draw();
}

// ---------------------------------------------------------------- the visit

const sideOf = (v: Visit, m: PhotoMeta): number | null => {
    const s = shapeOf(v);
    return s && m.src === 'camera' ? sideSeen(s.ring, m) : null;
};

/** The sides of the visit's building that have a photo. */
export const covered = (v: Visit | null) => new Set((v?.shots ?? []).flatMap((s) => (s.meta.side === null ? [] : [s.meta.side])));

/** Makes the chosen place the one being photographed; photos already taken move there too. */
export function photographHere() {
    const t = st.chosen;
    if (st.draft?.round || !t) return; // a round goes wherever you do
    if (!st.draft) st.draft = { key: newId(), state: 'draft', note: '', shots: [], ...t };
    else if (st.draft.building !== t.building || st.draft.x !== t.x || st.draft.z !== t.z) {
        Object.assign(st.draft, t);
        for (const s of st.draft.shots) s.meta.side = sideOf(st.draft, s.meta);
    }
    keepDraft();
}

/** Starts a round: a walk photographed stop by stop. */
export function startRound(kind: RoundKind, name: string) {
    if (st.draft?.shots.length) return;
    if (st.draft) void kept.forget(st.draft).catch(() => {});
    const p = poseNow(), at = p.x !== undefined && p.z !== undefined ? { x: p.x, z: p.z } : fotoMap.middle();
    st.draft = { key: newId(), state: 'draft', note: '', shots: [], building: null, ...at, label: name.trim() || labelAt(at.x, at.z), round: newRound(kind) };
    st.chosen = null;
    fotoMap.chosen = null;
    ui.screen = 'camera';
    keepDraft();
}

export function keepDraft() {
    changed();
    if (st.draft) void kept.keep(st.draft).catch((e) => { ui.msg = `Telefonen kan inte spara: ${why(e)}`; });
}

const canvasOf = (src: CanvasImageSource, w: number, h: number, longSide: number) => {
    const k = Math.min(1, longSide / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
    return c;
};

/** A picture for the visit: drawn anew as a JPEG, so nothing the camera wrote in the file (like
 *  where it was taken) goes with it. */
export async function addPhoto(src: CanvasImageSource, w: number, h: number, how: PhotoMeta['src'], at: number): Promise<void> {
    const v = st.draft, pose = how === 'camera' ? poseNow() : {};
    if (!v) return;
    if (v.shots.length >= PHOTO.perJob) { ui.msg = `Ett jobb har högst ${PHOTO.perJob} bilder. Skicka det här först.`; return; }
    const c = canvasOf(src, w, h, PHOTO.longSide);
    const thumb = canvasOf(c, c.width, c.height, 240).toDataURL('image/jpeg', 0.6);
    let jpeg: Blob | null = null;
    for (const q of [0.88, 0.7, 0.5]) {
        jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q));
        if (jpeg && jpeg.size <= PHOTO.maxBytes) break;
    }
    const meta: PhotoMeta = { at, w: c.width, h: c.height, side: null, src: how, ...pose };
    c.width = c.height = 0; // an iPhone has little room for large canvases
    if (!jpeg) throw new Error('Bilden gick inte att spara.');
    if (v.round) { meta.stop = stopName(v.round); if (v.round.mark) meta.what = v.round.mark; } else meta.side = sideOf(v, meta);
    const id = newId();
    await kept.addPicture(id, jpeg);
    v.shots.push({ id, meta, thumb });
    keepDraft();
}

export async function addFiles(files: Iterable<File>) {
    for (const f of files) {
        try {
            const img = await createImageBitmap(f);
            await addPhoto(img, img.width, img.height, 'file', f.lastModified || Date.now());
            img.close();
        } catch (e) { ui.msg = `${f.name} gick inte att läsa (${why(e)})`; }
    }
}

export async function removeShot(id: string) {
    if (!st.draft) return;
    st.draft.shots = st.draft.shots.filter((s) => s.id !== id);
    await kept.drop(id);
    keepDraft();
}

export async function throwAway(v: Visit) {
    if (st.draft === v) st.draft = null;
    st.outgoing = st.outgoing.filter((x) => x !== v);
    await kept.forget(v);
    changed();
}

// ---------------------------------------------------------------- sending

/** The visit is done: on its way to the server. */
export function sendDraft() {
    const v = st.draft;
    if (!v?.shots.length) return;
    v.state = 'sending';
    if (v.round) Object.assign(v, middleOf(v.shots));
    keepDraft();
    st.draft = null;
    st.outgoing.push(v);
    ui.screen = 'map';
    void pump();
}

let pumping = false, again = 0;
/** Sends what there is to send; with no network, tries again later. */
export async function pump(): Promise<void> {
    if (pumping) return;
    pumping = true;
    clearTimeout(again);
    try {
        for (const v of st.outgoing.filter((x) => x.shots.some((s) => !s.sent && !s.refused) || !x.shots.some((s) => s.refused))) {
            const progress = () => { st.sending = `${v.shots.filter((s) => s.sent).length} av ${v.shots.length}`; changed(); };
            progress();
            await sendVisit(v, { newJob: api.newJob, putPhoto: api.putPhoto, picture: kept.picture, drop: kept.drop, keep: async (x) => { await kept.keep(x); progress(); } });
            const refused = v.shots.filter((s) => s.refused);
            if (refused.length) ui.msg = `Fotojobb ${v.job}: ${refused.length} bilder gick inte att skicka (${refused[0]!.refused})`;
            else {
                ui.msg = `Skickat: fotojobb ${v.job}, ${v.label}`;
                st.outgoing = st.outgoing.filter((x) => x !== v);
                await kept.forget(v);
            }
        }
        st.sending = '';
        await loadJobs();
    } catch (e) {
        st.sending = '';
        if (!shut(e)) {
            ui.msg = e instanceof ApiError && e.status === 0 ? 'Inget nät: bilderna skickas när det kommer tillbaka.' : `Väntar med att skicka: ${why(e)}`;
            again = window.setTimeout(() => void pump(), 20_000);
        }
    } finally {
        pumping = false;
        changed();
    }
}

export async function loadJobs(): Promise<void> {
    try {
        st.jobs = (await api.jobs()).jobs;
        fotoMap.jobs = st.jobs;
        fotoMap.draw();
        changed();
    } catch (e) {
        if (!shut(e) && ui.screen === 'jobs') ui.msg = why(e);
    }
}

export async function setJobState(j: PhotoJob, state: JobState) {
    try { await api.setState(j.id, state); await loadJobs(); } catch (e) { ui.msg = why(e); }
}
export async function removeJob(j: PhotoJob) {
    try { await api.removeJob(j.id); await loadJobs(); } catch (e) { ui.msg = why(e); }
}

// ---------------------------------------------------------------- the start

export async function start() {
    town.changed = () => {
        // a place from a link, or kept from last time, gets its outline once its tile has loaded
        if (st.chosen) fotoMap.chosen = { x: st.chosen.x, z: st.chosen.z, ring: shapeOf(st.chosen)?.ring };
        fotoMap.draw();
        guess();
        changed();
    };
    fotoMap.onTap = (x, z, h) => { if (!st.draft?.round) choose(targetOf(x, z, h), true); };
    fotoMap.trail = () => (st.draft?.shots ?? []).map((s) => s.meta);
    await loadAddresses();
    const q = new URLSearchParams(location.search), x = Number(q.get('x') ?? NaN), z = Number(q.get('z') ?? NaN);
    const linked = Number.isFinite(x) && Number.isFinite(z);
    if (linked) {
        // where somebody stands in the game: its house once that has loaded
        centred = true;
        fotoMap.centre(x, z);
        choose(targetOf(x, z, null), true);
        const loaded = town.changed;
        town.changed = () => {
            const h = houseNear(x, z, undefined, 15);
            if (h && st.chosen && st.chosen.x === x && st.chosen.z === z) choose(targetOf(x, z, h), true);
            loaded();
        };
        housesIn(x - 40, z - 40, x + 40, z + 40);
    }
    try {
        for (const v of await kept.visits()) {
            if (v.state === 'sending') st.outgoing.push(v);
            else st.draft = v;
        }
        // asks the browser not to clear what is kept here when the phone runs out of room
        void navigator.storage?.persist?.();
    } catch (e) { ui.msg = `Telefonen kan inte spara bilder: ${why(e)}`; }
    if (st.draft && !linked) {
        const { building, x: dx, z: dz, label } = st.draft;
        centred = true;
        housesIn(dx - 40, dz - 40, dx + 40, dz + 40);
        fotoMap.centre(dx, dz);
        if (!st.draft.round) choose({ building, x: dx, z: dz, label }, true);
    }
    changed();
    window.addEventListener('online', () => void pump());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void pump(); });
    void pump();
}

/** Signed in now: in again, and what waited is sent. */
export function opened() {
    ui.gate = '';
    ui.msg = '';
    void pump();
}
