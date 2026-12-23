// Hälsningstavlan on the admin page (#halsning, admins only): write a greeting for a day, with a
// photo if you like, see the ones coming, change or delete them. The API is /api/greeting
// (packages/protocol/src/greeting.ts); the billboard on Stortorget is Halsning.tsx. A photo is made
// smaller here before it is sent, is never in git, shows for everybody playing on its day, and is
// deleted the day after by itself, or at once with Radera.
import { component, signal } from 'sigx';
import { GREETING, GREETING_PATH, swedishDay, type Greeting, type GreetingText } from '../../../../packages/protocol/src/greeting.ts';
import { head } from '../admin/Head.tsx';
import { icon } from '../admin/icons.tsx';

type Edit = GreetingText & { day: string };
const blank = (day: string): Edit => ({ day, title: 'Grattis', big: '', names: '', banner: '', fireworks: true });
const editOf = (g: Greeting): Edit => ({ day: g.day, title: g.title, big: g.big, names: g.names, banner: g.banner, fireworks: g.fireworks });

async function ask<T>(path: string, method = 'GET', body?: BodyInit, type?: string): Promise<{ data: T | null; error?: string }> {
    try {
        const r = await fetch(GREETING_PATH + path, { method, credentials: 'same-origin', body, headers: type ? { 'content-type': type } : undefined });
        const b = (await r.json().catch(() => ({}))) as T & { error?: string };
        return r.ok ? { data: b } : { data: null, error: b.error ?? 'Något gick fel. Försök igen.' };
    } catch { return { data: null, error: 'Når inte servern. Försök igen.' }; }
}

/** The photo as a JPEG no larger than the billboard needs. */
async function shrink(file: File): Promise<Blob> {
    const img = await createImageBitmap(file);
    const k = Math.min(1, GREETING.longSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    img.close();
    for (let q = 0.88; ; q -= 0.1) {
        const b = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', q));
        if (!b) throw new Error('Kunde inte läsa fotot.');
        if (b.size <= GREETING.maxBytes || q < 0.5) return b;
    }
}

const nice = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const HalsningAdmin = component(() => {
    const today = swedishDay(Date.now());
    const ui = signal({ list: null as Greeting[] | null, error: '', said: '', busy: false, edit: blank(today), hasFile: false, preview: '' });
    // the chosen photo, kept out of the signal (a signal wraps what it holds, and a File must stay a File)
    let file: File | null = null;

    const load = async () => {
        const r = await ask<{ greetings: Greeting[] }>('/all');
        if (r.data) ui.list = r.data.greetings; else ui.error = r.error!;
    };

    const pick = (f: File | null) => {
        if (ui.preview) URL.revokeObjectURL(ui.preview);
        file = f; ui.hasFile = !!f; ui.preview = f ? URL.createObjectURL(f) : '';
    };
    const save = async (e: Event) => {
        e.preventDefault();
        ui.busy = true; ui.error = ''; ui.said = '';
        const { day, ...text } = ui.edit;
        let r = await ask<{ greeting: Greeting }>(`/${day}`, 'PUT', JSON.stringify(text), 'application/json');
        if (r.data && file) {
            try { r = await ask<{ greeting: Greeting }>(`/${day}/photo`, 'PUT', await shrink(file), 'image/jpeg'); } catch (x) { r = { data: null, error: (x as Error).message }; }
        }
        ui.busy = false;
        if (!r.data) { ui.error = r.error!; return; }
        ui.said = `Sparat. Tavlan visar hälsningen ${day === today ? 'nu (inom fem minuter för den som redan spelar)' : nice(day)}.`;
        pick(null); (e.target as HTMLFormElement).reset();
        await load();
        ui.edit = editOf(r.data.greeting);
    };
    const drop = async (g: Greeting, photoOnly: boolean) => {
        if (!confirm(photoOnly ? `Ta bort fotot för ${nice(g.day)}?` : `Radera hälsningen för ${nice(g.day)}, med foto?`)) return;
        ui.busy = true; ui.error = '';
        const r = await ask(photoOnly ? `/${g.day}/photo` : `/${g.day}`, 'DELETE');
        ui.busy = false;
        if (!r.data) { ui.error = r.error!; return; }
        ui.said = photoOnly ? 'Fotot är raderat.' : 'Hälsningen är raderad.';
        await load();
        if (!photoOnly && ui.edit.day === g.day) ui.edit = blank(today);
    };
    const change = (g: Greeting) => { pick(null); ui.edit = editOf(g); scrollTo({ top: 0, behavior: 'smooth' }); };
    /** Another day: what it already has, or a new greeting with what is written so far. */
    const toDay = (day: string) => { const g = ui.list?.find((x) => x.day === day); ui.edit = g ? editOf(g) : { ...ui.edit, day }; };
    void load().then(() => toDay(ui.edit.day));

    const field = (label: string, key: 'title' | 'big' | 'names' | 'banner', max: number, hint?: string) => (
        <label>{label}{hint && <small style="color: var(--mut); font-weight: 400">{hint}</small>}
            <input type="text" maxLength={max} value={ui.edit[key]} onInput={(e) => { ui.edit = { ...ui.edit, [key]: (e.target as HTMLInputElement).value }; }} />
        </label>
    );

    return () => {
        const e = ui.edit, had = ui.list?.find((g) => g.day === e.day);
        return <>
            {head({ page: 'halsning', admin: true, sub: 'En jättetavla på Stortorget under en dag, med foto om du vill' })}
            {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
            {ui.said && <p class="ad-note" role="status">{ui.said}</p>}
            <section class="ad-card">
                <h2>{had ? `Ändra hälsningen för ${nice(e.day)}` : 'Ny hälsning'}</h2>
                <form class="ad-form" onSubmit={save}>
                    <label>Dag<input type="date" min={today} value={e.day} required onInput={(x) => toDay((x.target as HTMLInputElement).value)} /></label>
                    {field('Rubrik', 'title', GREETING.maxTitle, 'Till exempel "Grattis på bröllopsdagen"')}
                    {field('Stor rad', 'big', GREETING.maxBig, 'Till exempel "37 år"')}
                    {field('Namn', 'names', GREETING.maxNames, 'Till exempel "Ronnie & Itte"')}
                    {field('Banderoll på flygplanen', 'banner', GREETING.maxBanner, 'Tom: inga flygplan')}
                    <label class="ad-tick"><input type="checkbox" checked={e.fireworks} onChange={(x) => { ui.edit = { ...ui.edit, fireworks: (x.target as HTMLInputElement).checked }; }} />Fyrverkerier runt tavlan</label>
                    <label>Foto{had?.photo && !ui.hasFile && <small style="color: var(--mut); font-weight: 400">Har redan ett foto. Välj ett nytt för att byta.</small>}
                        <input type="file" accept="image/*" onChange={(x) => pick((x.target as HTMLInputElement).files?.[0] ?? null)} />
                    </label>
                    {ui.preview && <img src={ui.preview} alt="Fotot som ska upp" style="max-width: 240px; max-height: 240px; border-radius: 8px" />}
                    <p style="color: var(--mut); font-weight: 400">Fotot sparas inte i Git. Det syns för alla som spelar på dagen och raderas av sig självt dagen efter.</p>
                    <div><button class="ad-btn main" type="submit" disabled={ui.busy}>{icon('plus')}{had ? 'Spara ändringen' : 'Sätt upp hälsningen'}</button></div>
                </form>
            </section>
            <section class="ad-card">
                <h2>Kommande</h2>
                {!ui.list ? <p class="ad-none">Hämtar …</p> : !ui.list.length ? <p class="ad-none">Inga hälsningar.</p> : ui.list.map((g) => (
                    <article key={g.day} class="ad-card" style="margin-top: 12px; display: flex; gap: 16px; align-items: center; flex-wrap: wrap">
                        {g.photo && <img src={`${GREETING_PATH}/${g.day}/photo?v=${g.v}`} alt="" style="width: 96px; height: 96px; object-fit: cover; border-radius: 8px" />}
                        <div style="flex: 1; min-width: 200px">
                            <strong>{nice(g.day)}{g.day === today ? ' · idag' : ''}</strong>
                            <p>{[g.title, g.big, g.names].filter(Boolean).join(' · ')}</p>
                            <small style="color: var(--mut); font-weight: 400">{g.banner ? `Flygplan: "${g.banner}"` : 'Inga flygplan'} · {g.fireworks ? 'fyrverkerier' : 'inga fyrverkerier'} · av {g.by}</small>
                        </div>
                        <button class="ad-btn" disabled={ui.busy} onClick={() => change(g)}>Ändra</button>
                        {g.photo && <button class="ad-btn" disabled={ui.busy} onClick={() => void drop(g, true)}>Ta bort fotot</button>}
                        <button class="ad-btn red" disabled={ui.busy} onClick={() => void drop(g, false)}>Radera</button>
                    </article>
                ))}
            </section>
        </>;
    };
});
