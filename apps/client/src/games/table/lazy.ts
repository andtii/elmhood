import { useThree } from '@sigx/three';
import type { Scene, WebGLRenderer } from 'three';

/** Own the render override for exactly the time spent at one built table. */
export function useTableRoom<B, V extends { dispose(): void }>(
    load: () => Promise<{ room(gl: WebGLRenderer, town: Scene, table: B): V }>,
    note: (message: string) => void, failure = 'Bordsvyn kunde inte laddas',
) {
    const three = useThree();
    let module: Awaited<ReturnType<typeof load>> | undefined;
    let loading = false, shown: B | null = null, view: V | undefined;
    return (table: B | null) => {
        if (table && !module && !loading) {
            loading = true;
            void load().then(m => { module = m; }).catch(() => note(failure));
        }
        if (!table && !module) loading = false;
        const wanted = module ? table : null;
        if (shown !== wanted) {
            view?.dispose();
            shown = wanted;
            view = wanted ? module!.room(three.gl as unknown as WebGLRenderer, three.scene as unknown as Scene, wanted) : undefined;
        }
        return view;
    };
}
