/// <reference types="vite/client" />
/** The townsfolk's walking network (vite.config.ts, `walkNet`). */
declare module 'virtual:walknet' {
    const nets: Record<'walk' | 'ride', import('./townsfolk/net.ts').NetJson> & { people: number };
    export default nets;
}
/** The region's towns' walking networks, each fetched only near it (vite.config.ts, `walkNet`). */
declare module 'virtual:walknets' {
    const towns: Record<string, () => Promise<{ default: Record<'walk' | 'ride', import('./townsfolk/net.ts').NetJson> & { people: number } }>>;
    export default towns;
}
