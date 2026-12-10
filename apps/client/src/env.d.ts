/// <reference types="vite/client" />
/** The townsfolk's walking network (vite.config.ts, `walkNet`). */
declare module 'virtual:walknet' {
    const nets: Record<'walk' | 'ride', import('./townsfolk/net.ts').NetJson>;
    export default nets;
}
