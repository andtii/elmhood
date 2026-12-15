// The card somebody sees when a link to elmhood.com is shared (WhatsApp, Facebook, iMessage …):
// the title screen's painted town (title/Scene.tsx) and figures from the game, held still, 1200 x 630.
// Drawn by `pnpm card` (tools/scripts/card.ts) from this page of `pnpm dev`; it isn't in the build.
//   /card/?card=day|evening|photo&pic=<address>
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/fredoka/latin-500.css';
import { component, render } from 'sigx';
import { Scene, type SceneRefs } from '../title/Scene.tsx';
import { palette, titleSky } from '../title/sky.ts';
import { HAIR, JACKET, KNIT, SKIN, TROUSERS, type CharacterLook } from '../kuller/look.ts';
import { DAY, drawPeople, type Light, type Person } from './people.ts';
import '../title/title.css';
import './card.css';

const q = new URLSearchParams(location.search), card = q.get('card') ?? 'day';
const look = (skin: number, style: CharacterLook['style'], hair: number, top: CharacterLook['top'], jacket: number, bottom: CharacterLook['bottom'], trousers: number, hat: CharacterLook['hat'], knit: number, ...accessories: CharacterLook['accessories']): CharacterLook =>
    ({ skin: SKIN[skin]!.value, style, hair: HAIR[hair]!.value, top, jacket: JACKET[jacket]!.value, bottom, trousers: TROUSERS[trousers]!.value, hat, knit: KNIT[knit]!.value, accessories });

const YOU = look(1, 'short', 1, 'jacket', 0, 'trousers', 1, 'none', 1, 'scarf');
const CURLS = look(5, 'curls', 0, 'hoodie', 1, 'trousers', 0, 'none', 0);
const BEARD = look(0, 'short', 2, 'jacket', 2, 'trousers', 2, 'beanie', 1, 'beard');
const BOB = look(3, 'bob', 5, 'tshirt', 5, 'skirt', 0, 'none', 0, 'glasses');
const BUN = look(2, 'bun', 3, 'jacket', 3, 'trousers', 3, 'none', 0, 'bag');
const KID = look(1, 'bob', 3, 'tshirt', 1, 'shorts', 1, 'cap', 0);

type Design = { birds: number; view: string; train: number; /** trees left out (their x in the scene) */ without?: number[]; sky: Parameters<typeof titleSky>[0]; sun: [number, number]; light: Light; people: Person[] };
const FAIR = { cloudCover: 0.1, fog: 0, snowCover: 0, snowfall: 0, rain: 0 };
const DESIGNS: Record<string, Design> = {
    day: {
        birds: 1420, view: '450 302 1140 598.5', train: 1080, without: [1370], sky: { ...FAIR, sunElevation: 45, daylight: 1 }, sun: [1490, 390], light: DAY,
        people: [
            { look: BUN, x: 330, y: 607, size: 150, turn: 0.35, anim: 'wave', at: 1.1 },
            { look: CURLS, x: 468, y: 613, size: 152, turn: 0.2, anim: 'idle' },
            { look: YOU, x: 606, y: 618, size: 158, turn: -0.05, anim: 'wave', at: 1.3 },
            { look: BEARD, x: 745, y: 612, size: 152, turn: -0.3, anim: 'idle' },
            { look: KID, x: 858, y: 614, size: 152, turn: -0.3, anim: 'dance', at: 1.1, child: true },
            { look: BOB, x: 1010, y: 606, size: 142, turn: -1.25, anim: 'bike' },
        ],
    },
    evening: {
        birds: 1345, view: '470 330 1088 571.2', train: 1290, sky: { ...FAIR, sunElevation: -1.5, daylight: 0.42 }, sun: [1160, 560],
        light: { sky: '#8fa0d8', ground: '#6b4a3a', fill: 0.8, sun: '#ffc58a', power: 2.9, from: [2.6, 1.6, 4] },
        people: [
            { look: BUN, x: 330, y: 372, size: 150, turn: 0.3, anim: 'wave', at: 1.1 },
            { look: CURLS, x: 468, y: 366, size: 150, turn: 0.15 },
            { look: YOU, x: 606, y: 360, size: 154, anim: 'wave', at: 1.3 },
            { look: BEARD, x: 742, y: 356, size: 150, turn: -0.2 },
            { look: KID, x: 866, y: 330, size: 150, turn: -0.3, anim: 'dance', at: 1.1, child: true },
        ],
    },
};

const Logo = () => <h1 class="ti-logo">{'Elmhood'.split('').map((c) => <span>{c}</span>)}</h1>;

const Card = component(() => {
    const refs: SceneRefs = { sun: null, moon: null, moonShade: null }, d = DESIGNS[card];
    const paint = (el: HTMLElement | null) => {
        // (the children come after it)
        if (el && d) requestAnimationFrame(() => draw(el, d));
    };
    const draw = (el: HTMLElement, d: Design) => {
        const sky = titleSky(d.sky), s = el.style;
        for (const [k, v] of Object.entries({ '--sky-top': sky.top, '--sky-mid': sky.mid, '--sky-low': sky.low, '--night': sky.night, '--glow': sky.glow, '--snow': 0, '--day': sky.day, ...palette(sky) })) s.setProperty(k, String(v));
        const svg = el.querySelector('.ti-scene')!, put = (what: string, t: string) => svg.querySelectorAll<SVGElement>(what).forEach((g) => { g.style.transform = t; });
        svg.setAttribute('viewBox', d.view);
        put('.ti-train', `translateX(${d.train}px)`);
        put('.ti-bus, .ti-plane', 'translateX(-2000px)');
        put('.ti-cloud', 'none');
        put('.ti-birds', `translate(${d.birds}px, 480px)`);
        for (const x of d.without ?? []) svg.querySelectorAll<SVGElement>(`g[transform^="translate(${x} "]`).forEach((g) => { g.style.display = 'none'; });
        put('.ti-moon', 'translateX(-3000px)');
        put('.ti-sun', `translate(${d.sun[0]}px, ${d.sun[1]}px)`);
        drawPeople(el.querySelector<HTMLCanvasElement>('canvas.people')!, 1200, 630, d.people, d.light);
    };
    return () => (
        <div class="card title" ref={paint}>
            {d ? <><Scene refs={refs} /><canvas class="people" /></> : <img class="photo" src={q.get('pic') ?? ''} />}
            {card === 'evening' ? (
                <div class="paper">
                    <div class="band">BILJETT · ENKEL RESA</div>
                    <Logo />
                    <div class="perf" />
                    <div class="route">Till hela Älmhult, gratis</div>
                </div>
            ) : (
                <div class="words"><Logo /><p class="line">Hela Älmhult som spel</p></div>
            )}
        </div>
    );
});

render(<Card />, document.getElementById('card')!);
void Promise.all([document.fonts.load('600 100px Fredoka', 'Elmhoodåäö'), document.fonts.ready]).then(() => { document.body.dataset.ready = '1'; });
