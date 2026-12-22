// The physics engine (@dimforge/rapier3d-compat) carries its WebAssembly as text inside its script: 4.1 MB of base64,
// a third more to fetch than the binary and a second of a phone's time to unpack. In a build the script fetches the
// binary, which lies beside it in the package, instead: a file of its own, compiled as it comes. Pure: vite.config.ts's
// `physicsFile` hands it the script. Not in dev or the tests, which take the package as it is.

const INLINE = /\b\w+\.toByteArray\("(AGFz[A-Za-z0-9+/=]+)"\)\.buffer/g;

/** `code` with the binary's text replaced by `get`, and the binary it held. Throws when the package isn't written as it was. */
export function withoutWasm(code: string, get: string): { code: string; wasm: Buffer } {
    const found = [...code.matchAll(INLINE)];
    if (found.length !== 1) throw new Error(`the physics engine's script has its WebAssembly inline ${found.length} times, not once: look at tools/scripts/physicsFile.ts after an update of @dimforge/rapier3d-compat`);
    const [whole, text] = found[0]!, at = found[0]!.index;
    return { code: code.slice(0, at) + get + code.slice(at + whole!.length), wasm: Buffer.from(text!, 'base64') };
}
