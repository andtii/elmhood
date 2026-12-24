// The photo page (elmhood.com/foto/, AGENTS.md section 34), for admins: choose a building on the map,
// photograph it from every side, say what is new, send. It becomes a photo job, which an agent
// builds from (`pnpm photos get <n>`).
import { component, type Define } from 'sigx';
import { sidesOf, type JobReply, type PhotoJob } from '@elmhood/protocol';
import { Icon } from '../hud/icons.tsx';
import { passkeySignIn } from '../admin/api.ts';
import { writePos } from '../share/pos.ts';
import { api } from './api.ts';
import { Camera, FilePick } from './Camera.tsx';
import { FotoMap } from './FotoMap.tsx';
import { missingText, Outline, sideLabel } from './Outline.tsx';
import { followCompass, followPlace } from './phone.ts';
import { otherStop, ROUNDS, stopName, stopsOf, type RoundKind } from './round.ts';
import { covered, keepDraft, loadJobs, opened, phoneMoved, photographHere, pump, removeJob, removeShot, sendDraft, setJobState, shapeOf, st, start, startRound, throwAway, ui } from './state.ts';

const day = new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' });
const photos = (n: number) => (n === 1 ? '1 bild' : `${n} bilder`);

/** Not in: an admin signs in with their passkey, as on /admin/. What is kept on the phone waits. */
const Locked = component((ctx) => {
    const f = ctx.signal({ busy: false });
    const go = async () => {
        f.busy = true;
        const error = await passkeySignIn();
        f.busy = false;
        if (error) ui.msg = error; else opened();
    };
    return () => (
        <div class="foto-locked">
            <h1>Fotojobb</h1>
            {ui.gate === 'no'
                ? <p>Här fotar admins det riktiga Älmhult. Det konto som är inloggat här är inte admin.</p>
                : <p>Här fotar admins det riktiga Älmhult. Logga in med din passkey.</p>}
            <button class="foto-btn yellow" disabled={f.busy} onClick={() => void go()}>{ui.gate === 'no' ? 'Logga in med en annan passkey' : 'Logga in med passkey'}</button>
            {ui.msg && <p class="foto-warn">{ui.msg}</p>}
            <p>Ingen passkey på den här telefonen? Skapa en under Konto i spelets meny.</p>
            <a href={import.meta.env.BASE_URL}>Till spelet</a>
        </div>
    );
});

/** A round is a walk photographed stop by stop, all of it one job: what it is of. */
const StartRound = component((ctx) => {
    const f = ctx.signal({ name: '' });
    const go = (kind: RoundKind) => { void followCompass(phoneMoved); startRound(kind, f.name.trim() || ROUNDS[kind].name); };
    return () => (
        <div class="foto-page">
            <header><button class="foto-btn icon" aria-label="Tillbaka" onClick={() => { ui.screen = 'map'; }}><Icon name="close" /></button><b>Gå en runda</b></header>
            <p>Gå och fota ett stopp i taget. Allt blir ett fotojobb, sorterat efter stopp.</p>
            <input class="foto-input" placeholder="Vad heter platsen?" maxLength={80} value={f.name} onInput={(e: Event) => { f.name = (e.target as HTMLInputElement).value; }} />
            <button class="foto-btn yellow big" onClick={() => go('golf')}>Discgolf, 9 hål</button>
            <button class="foto-btn yellow big" onClick={() => go('golf18')}>Discgolf, 18 hål</button>
            <button class="foto-btn big" onClick={() => go('walk')}>Något annat, stopp för stopp</button>
        </div>
    );
});

/** The bottom of the map on a round. */
const RoundSheet = component(() => () => {
    void ui.tick;
    const v = st.draft;
    if (!v?.round) return null;
    const n = v.shots.length;
    return (
        <section class="foto-sheet">
            <div class="foto-sheet-what"><div><b>{v.label}</b><span>{stopName(v.round)}{n > 0 && `, ${photos(n)} hittills`}</span></div></div>
            <div class="foto-row">
                {n ? <button class="foto-btn" onClick={() => { ui.screen = 'review'; }}>Skicka…</button> : <button class="foto-btn" onClick={() => void throwAway(v)}>Avbryt</button>}
                <button class="foto-btn yellow grow" onClick={() => { void followCompass(phoneMoved); ui.screen = 'camera'; }}><Icon name="camera" /> {n ? 'Fortsätt' : 'Fotografera'}</button>
            </div>
        </section>
    );
});

const RoundButton = () => <button class="foto-btn" onClick={() => { ui.screen = 'round'; }}>Runda</button>;

/** The bottom of the map: the place chosen, and what to do there. */
const Sheet = component(() => () => {
    void ui.tick;
    if (st.draft?.round) return <RoundSheet />;
    const t = st.chosen, d = st.draft, n = d?.shots.length ?? 0;
    const elsewhere = !!(t && d && n && (t.building !== d.building || (!t.building && (t.x !== d.x || t.z !== d.z))));
    const shape = shapeOf(t), here = elsewhere ? null : d;
    const shoot = () => { void followCompass(phoneMoved); photographHere(); ui.screen = 'camera'; };
    if (!t) return <section class="foto-sheet"><div class="foto-row between"><p>Tryck på huset eller platsen du ska fota.</p>{!n && <RoundButton />}</div></section>;
    const jobs = t.building ? st.jobs.filter((j) => j.building === t.building) : [];
    return (
        <section class="foto-sheet">
            <div class="foto-sheet-what">
                <div>
                    <b>{t.label}</b>
                    <span>{n && !elsewhere ? photos(n) : t.building ? (jobs.length ? `Fotojobb ${jobs.map((j) => j.id).join(', ')} finns` : 'Inte fotat än') : 'En plats, inte ett hus'}</span>
                    {shape && n > 0 && !elsewhere && <span>{missingText(shape.ring, covered(here), shape.front)}</span>}
                    {elsewhere && <span class="foto-warn">Du har {photos(n)} av {d!.label} som inte är skickade.</span>}
                </div>
                {shape && <Outline ring={shape.ring} covered={covered(here)} size={72} />}
            </div>
            <div class="foto-row">
                {elsewhere ? (
                    <>
                        <button class="foto-btn" onClick={() => { ui.screen = 'review'; }}>Visa dem</button>
                        <button class="foto-btn yellow" onClick={photographHere}>De hör hit</button>
                    </>
                ) : (
                    <>
                        {n ? <button class="foto-btn" onClick={() => { ui.screen = 'review'; }}>Skicka…</button> : <><RoundButton /><FilePick label="Välj bilder" before={photographHere} /></>}
                        <button class="foto-btn yellow grow" onClick={shoot}><Icon name="camera" /> {n ? 'Fler bilder' : 'Fotografera'}</button>
                    </>
                )}
            </div>
        </section>
    );
});

/** Before sending: which side each photo shows, and what to say to whoever builds it. */
const Review = component(() => () => {
    void ui.tick;
    const v = st.draft;
    if (!v) return null;
    const shape = shapeOf(v), sides = shape ? sidesOf(shape.ring) : [];
    const next = (id: string) => {
        const m = v.shots.find((s) => s.id === id)!.meta, order = [...sides.map((s) => s.i), null];
        m.side = order[(order.indexOf(m.side) + 1) % order.length]!;
        keepDraft();
    };
    return (
        <div class="foto-page">
            <header><button class="foto-btn icon" aria-label="Tillbaka" onClick={() => { ui.screen = 'map'; }}><Icon name="close" /></button><b>{v.label}</b></header>
            {shape && <div class="foto-cover"><Outline ring={shape.ring} covered={covered(v)} size={96} /><p>{missingText(shape.ring, covered(v), shape.front)}{sides.length > 0 && <small>Fel sida på en bild? Tryck på namnet.</small>}</p></div>}
            {v.round && <div class="foto-cover"><p>{stopsOf(v.shots).map(([s, n]) => `${s}: ${n}`).join(' · ')}<small>Fel stopp på en bild? Tryck på namnet.</small></p></div>}
            <div class="foto-shots">
                {v.shots.map((s) => (
                    <figure key={s.id}>
                        <img src={s.thumb} alt="" />
                        <button class="foto-x" aria-label="Ta bort" onClick={() => void removeShot(s.id)}><Icon name="close" size={16} /></button>
                        {v.round && <button class="foto-side" onClick={() => { s.meta.stop = otherStop(v.round!, v.shots, s.meta.stop); keepDraft(); }}>{s.meta.stop}{s.meta.what ? ` · ${s.meta.what}` : ''}</button>}
                        {shape && <button class={`foto-side${s.meta.side === null ? ' ask' : ''}`} onClick={() => next(s.id)}>{sideLabel(sides, s.meta.side, shape.front)}</button>}
                    </figure>
                ))}
            </div>
            <div class="foto-row">
                <button class="foto-btn" onClick={() => { photographHere(); ui.screen = 'camera'; }}><Icon name="camera" /> Fler</button>
                <FilePick label="Välj bilder" />
                <button class="foto-btn" onClick={() => { if (confirm(`Släng alla ${photos(v.shots.length)}?`)) { void throwAway(v); ui.screen = 'map'; } }}>Släng</button>
            </div>
            <textarea placeholder="Vad ska vi veta? Ny färg, ny skylt, något som ser fel ut i spelet…" maxLength={2000} value={v.note} onInput={(e: Event) => { v.note = (e.target as HTMLTextAreaElement).value; keepDraft(); }} />
            <button class="foto-btn yellow big" disabled={!v.shots.length} onClick={sendDraft}><Icon name="send" /> Skicka {photos(v.shots.length)}</button>
        </div>
    );
});

/** A job's photos, fetched when it is opened (they need the key, so an <img src> can't). */
const JobPhotos = component<Define.Prop<'id', number, true>>((ctx) => {
    const f = ctx.signal({ why: '', n: 0 });
    const urls: string[] = [];
    let gone = false;
    void (async () => {
        try {
            const r: JobReply = await api.job(ctx.props.id);
            for (const p of r.photos) {
                const b = await api.photo(r.job.id, p.id);
                if (gone) return;
                urls.push(URL.createObjectURL(b));
                f.n++;
            }
        } catch (e) { f.why = (e as Error).message; }
    })();
    ctx.onUnmounted(() => { gone = true; for (const u of urls) URL.revokeObjectURL(u); });
    return () => <div class="foto-shots">{f.why && <p class="foto-warn">{f.why}</p>}{urls.slice(0, f.n).map((u) => <figure><img src={u} alt="" /></figure>)}</div>;
});

const Jobs = component((ctx) => {
    const f = ctx.signal({ open: 0, copied: 0 });
    void loadJobs();
    const say = (j: PhotoJob) => `Fixa fotojobb ${j.id} (${j.label})`;
    return () => {
        void ui.tick;
        return (
            <div class="foto-page">
                <header><button class="foto-btn icon" aria-label="Tillbaka" onClick={() => { ui.screen = 'map'; }}><Icon name="close" /></button><b>Fotojobb</b></header>
                {st.outgoing.map((v) => (
                    <article class="foto-job">
                        <b>{v.label}</b><span class="foto-warn">{photos(v.shots.filter((s) => !s.sent).length)} kvar på telefonen</span>
                        <div class="foto-row"><button class="foto-btn" onClick={() => void pump()}>Skicka nu</button><button class="foto-btn" onClick={() => { if (confirm('Släng bilderna som inte är skickade?')) void throwAway(v); }}>Släng</button></div>
                    </article>
                ))}
                {!st.jobs.length && <p>Inga fotojobb än.</p>}
                {st.jobs.map((j) => (
                    <article class={`foto-job${j.state === 'done' ? ' done' : ''}`} key={j.id}>
                        <button class="foto-job-head" onClick={() => { f.open = f.open === j.id ? 0 : j.id; }}>
                            <i>{j.id}</i><b>{j.label}</b><span>{photos(j.photos)} · {j.by} · {day.format(j.at)}{j.state === 'done' ? ' · klart' : ''}</span>
                        </button>
                        {f.open === j.id && (
                            <>
                                {j.note && <p>{j.note}</p>}
                                <JobPhotos id={j.id} />
                                <div class="foto-row">
                                    {j.state === 'open' && <button class="foto-btn yellow" onClick={() => { void navigator.clipboard?.writeText(say(j)); f.copied = j.id; }}>{f.copied === j.id ? 'Kopierat' : 'Kopiera till en agent'}</button>}
                                    <a class="foto-btn" href={`${import.meta.env.BASE_URL}?pos=${writePos({ x: j.x, z: j.z })}`} target="_blank">Se i spelet</a>
                                    <button class="foto-btn" onClick={() => void setJobState(j, j.state === 'open' ? 'done' : 'open')}>{j.state === 'open' ? 'Klart' : 'Öppna igen'}</button>
                                    <button class="foto-btn" onClick={() => { if (confirm(`Ta bort fotojobb ${j.id} och dess bilder?`)) void removeJob(j); }}>Ta bort</button>
                                </div>
                            </>
                        )}
                    </article>
                ))}
            </div>
        );
    };
});

export const Foto = component(() => {
    void start();
    followPlace(phoneMoved, (why) => { if (!st.chosen) ui.msg = why; });
    return () => {
        void ui.tick;
        if (ui.gate) return <Locked />;
        const left = st.jobs.filter((j) => j.state === 'open').length;
        return (
            <div class="foto">
                <FotoMap />
                <header class="foto-top">
                    <a class="foto-btn icon" href={import.meta.env.BASE_URL} aria-label="Till spelet"><Icon name="home" /></a>
                    {st.sending && <span class="foto-pill">Skickar {st.sending}</span>}
                    <button class="foto-btn" onClick={() => { ui.screen = 'jobs'; }}>Jobb{left ? ` (${left})` : ''}</button>
                </header>
                <Sheet />
                {ui.screen === 'round' && <StartRound />}
                {ui.screen === 'review' && <Review />}
                {ui.screen === 'jobs' && <Jobs />}
                {ui.screen === 'camera' && <Camera />}
                {ui.msg && <button class="foto-msg" onClick={() => { ui.msg = ''; }}>{ui.msg}</button>}
            </div>
        );
    };
});
