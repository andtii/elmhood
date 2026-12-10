/// <reference types="vite/client" />
/** The townsfolk's walking network (vite.config.ts, `walkNet`). */
declare module 'virtual:walknet' {
    const net: import('./townsfolk/net.ts').NetJson;
    export default net;
}
