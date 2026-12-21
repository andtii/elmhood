// Every game the arcade's machines can run, by id (the `game` of a machine in a tile's arcade.ts).
import { ALGEN_CABINET } from './algenPreview.ts';
import { dartCard } from './dartCard.ts';
import type { Link } from '../link.ts';
import { watched } from '../../version/watch.ts';
import { drawPreview } from './tablePreview.ts';
import { LAYOUTS } from './tables.ts';
import { LUFTPUCK } from './luftpuck.ts';
import { railCard } from './railCard.ts';
import { rollCard } from './rollCard.ts';
import { SPARVAXEL_CARD } from './sparvaxelPreview.ts';
import { tegelCard } from './tegelCard.ts';
import type { Game, GameDef, Pad } from './types.ts';
import { depotCard } from './depotCard.ts';

export const STANDARD = [LUFTPUCK];

export interface GameView {
    element: HTMLElement;
    playbackRate?: number;
    paused?: boolean;
    toggleCamera?(): void;
    draw(game: Game, t: number, phase: 'ready' | 'play' | 'over', record: string, remainder: number): void;
    dispose(): void;
}
export interface CabinetControls {
    readonly link: Link | null;
    readonly localPair: boolean;
    tap(key: keyof Pad): void;
}
export interface FullScreen {
    view(game: Game, canvas: HTMLCanvasElement, start: () => void, controls: CabinetControls): GameView;
    begin(game: Game): void;
    definition(id: string): GameDef;
}

type LazyCabinet = Omit<GameDef, 'make' | 'howto'> & {
    preview(g: CanvasRenderingContext2D, t: number): void;
    load(): Promise<FullScreen>;
};

const loadPinball = watched(() => import('../pinball/play.ts'));
const lazy: LazyCabinet[] = [
    { ...SPARVAXEL_CARD, load: watched(() => import('../sparvaxel/play.ts')) },
    { ...dartCard, load: watched(() => import('../dart/play.ts')) },
    { ...rollCard, load: watched(() => import('../rullboll/play.ts')) },
    { ...railCard, load: watched(() => import('../rail/play.ts')) },
    { ...tegelCard, load: watched(() => import('../tegel/play.ts')) },
    { ...ALGEN_CABINET, load: watched(() => import('../algen/play.ts')) },
    { ...depotCard, load: watched(() => import('../depot/play.ts')) },
    ...LAYOUTS.map((table): LazyCabinet => ({
        ...table, tag: 'FLIPPER', load: loadPinball,
        preview: (g, t) => drawPreview(g, table, t),
    })),
];

export const CABINETS: Record<string, GameDef | LazyCabinet> = Object.fromEntries(
    [...STANDARD, ...lazy].map(d => [d.id, d]),
);
