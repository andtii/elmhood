// The music player's icons (24 × 24, filled, in the text colour): the transport buttons read better
// solid than as the HUD's line icons.
const PATHS = {
    play: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z',
    pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
    next: 'M5 5.5v13l9-6.5zM15.5 5H18v14h-2.5z',
    prev: 'M19 5.5v13l-9-6.5zM6 5h2.5v14H6z',
    shuffle: 'M16 4l4 3.5-4 3.5V8.6h-1.6c-1.1 0-1.9.5-2.5 1.4l-1 1.5-1.2-1.8.6-.9A5 5 0 0 1 14.4 6.6H16zM3 6.6h2.6a5 5 0 0 1 4.1 2.2l4.3 6.2c.6.9 1.4 1.4 2.5 1.4H16V14l4 3.5-4 3.5v-2.4h-1.4a5 5 0 0 1-4.2-2.2L6.2 10c-.6-.9-1.4-1.4-2.5-1.4H3zM3 15.4h.7c1.1 0 1.9-.5 2.5-1.4l.9-1.3 1.2 1.8-.4.6a5 5 0 0 1-4.2 2.3H3z',
    repeat: 'M7 6h10.5V3.5L21 7l-3.5 3.5V8H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4zM17 18H6.5v2.5L3 17l3.5-3.5V16H17a2 2 0 0 0 2-2v-2h2v2a4 4 0 0 1-4 4z',
    heart: 'M12 20.5l-1.4-1.3C5.4 14.5 2 11.4 2 7.6 2 4.5 4.4 2 7.5 2c1.7 0 3.4.8 4.5 2.1C13.1 2.8 14.8 2 16.5 2 19.6 2 22 4.5 22 7.6c0 3.8-3.4 6.9-8.6 11.6z',
    heartLine: 'M16.5 2c-1.7 0-3.4.8-4.5 2.1C10.9 2.8 9.2 2 7.5 2 4.4 2 2 4.5 2 7.6c0 3.8 3.4 6.9 8.6 11.6l1.4 1.3 1.4-1.3c5.2-4.7 8.6-7.8 8.6-11.6C22 4.5 19.6 2 16.5 2zm-4.4 15.7l-.1.1-.1-.1C7.1 13.3 4 10.5 4 7.6 4 5.6 5.5 4 7.5 4c1.5 0 3 1 3.6 2.4h1.8C13.5 5 15 4 16.5 4c2 0 3.5 1.6 3.5 3.6 0 2.9-3.1 5.7-7.9 10.1z',
    queue: 'M3 5h13v2H3zM3 10h13v2H3zM3 15h8v2H3zM15 14v6l5-3z',
    plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z',
    back: 'M15.4 4.6L16.8 6l-6 6 6 6-1.4 1.4L8 12z',
    down: 'M4.6 8.6L6 7.2l6 6 6-6 1.4 1.4L12 16z',
    words: 'M4 5h16v2H4zM4 9h16v2H4zM4 13h10v2H4zM4 17h7v2H4zM17 13a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
    note: 'M9 17.5a3.5 3.5 0 1 1-2-3.2V4l12-2v13.5a3.5 3.5 0 1 1-2-3.2V6.3L9 7.6z',
    close: 'M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z',
    share: 'M12 2.6l4.7 4.7-1.4 1.4L13 6.4V15h-2V6.4L8.7 8.7 7.3 7.3zM5 11h4v2H7v7h10v-7h-2v-2h4v11H5z',
    volume: 'M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7l-1.4-1.4a3 3 0 0 0 0-4.2zM18.5 6a8.5 8.5 0 0 1 0 12l-1.4-1.4a6.5 6.5 0 0 0 0-9.2z',
} as const;

export type MusicIcon = keyof typeof PATHS;

export const MIcon = (props: { name: MusicIcon; size?: number }) => (
    <svg viewBox="0 0 24 24" width={props.size ?? 20} height={props.size ?? 20} aria-hidden="true">
        <path d={PATHS[props.name]} fill="currentColor" fill-rule="evenodd" />
    </svg>
);
