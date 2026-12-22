// Pictures out of a canvas, for the game's selfies (selfie/) and the photo page (foto/), which has nothing else of the game.

/** `c` as a JPEG, at most `maxBytes` where a lower quality gets it there; null when the browser can't. */
export async function jpegOf(c: HTMLCanvasElement, maxBytes = Infinity): Promise<Blob | null> {
    let jpeg: Blob | null = null;
    for (const q of [0.88, 0.7, 0.5]) {
        jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q));
        if (jpeg && jpeg.size <= maxBytes) break;
    }
    return jpeg;
}
