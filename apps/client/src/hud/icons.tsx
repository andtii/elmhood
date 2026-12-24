// Line icons for the HUD (24 × 24, drawn with the text colour). Inline SVG, so they need no
// requests and scale with the button.
const PATHS = {
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
    map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
    menu: 'M4 6h16M4 12h16M4 18h16',
    train: 'M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10h14M8 21l2-4M16 21l-2-4',
    board: 'M3 10c1 2 2 3 4 3h10c2 0 3-1 4-3M6.5 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0zM14.5 16a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0z',
    bike: 'M6 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM18 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 16l4-7h6l2 7M10 9l3 7H6M8.5 6.5h3M16 9l-1-3h3',
    car: 'M3 16v-4l3-1 2-4h8l3 4 2 1v4zM6.5 11h12M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    bus: 'M3 6h13l5 5v6H3zM3 11h18M8 6v5M13 6v5M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    balloon: 'M12 2a7 7 0 0 0-7 7c0 4 4 6 5 9h4c1-3 5-5 5-9a7 7 0 0 0-7-7zM10 20h4v2h-4zM12 2v16',
    plane: 'M21 15v-2l-8-4V4.5a1.5 1.5 0 0 0-3 0V9l-8 4v2l8-2v4.5L8 19v1.5l3.5-1 3.5 1V19l-2-1.5V13z',
    boat: 'M3 14h18l-3 5H7zM6 14V9h7l3 5M9 9V5M3 22c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1',
    games: 'M5 21V4h11l-2 4 2 4H5',
    figure: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
    friends: 'M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 13.5a7 7 0 0 1 4 6.5',
    smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14a5 5 0 0 0 8 0M9 9h.01M15 9h.01',
    home: 'M3 11l9-7 9 7M5 10v10h14V10',
    share: 'M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9.5h14V11h-1',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01',
    mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
    micOff: 'M3 3l18 18M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.7-1.3M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3',
    camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
    calm: 'M3 12h4l3-7 4 14 3-7h4',
    fly: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.5A4 4 0 1 1 17 18z',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    bug: 'M9 9h6v8a3 3 0 0 1-6 0zM12 4v5M5 12h4M15 12h4M5 18l4-2M19 18l-4-2M6 6l3 3M18 6l-3 3',
    gauge: 'M4 18a9 9 0 1 1 16 0M12 15l4-5',
    run: 'M13 5l7 7-7 7M5 5l7 7-7 7',
    up: 'M12 19V5M5 12l7-7 7 7',
    down: 'M12 5v14M5 12l7 7 7-7',
    hand: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM4 12h16M12 4a12 12 0 0 1 0 16',
    torch: 'M8 3h8v4l-2 4v10h-4V11L8 7zM8 7h8M12 14v2',
    chat: 'M4 5h16v11H10l-4 4v-4H4z',
    send: 'M4 12l16-8-6 16-3-7z',
    close: 'M6 6l12 12M18 6L6 18',
    sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
    soundOff: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
    swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
    leave: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4',
    chute: 'M3 10a9 7 0 0 1 18 0c-3-1.5-6-1.5-9 0-3-1.5-6-1.5-9 0zM3 10l7.5 8M21 10l-7.5 8M12 10v8M10 18h4v3h-4z',
    lift: 'M5 3h14v18H5zM12 6l-3 3.5h6zM12 18l-3-3.5h6z',
    music: 'M9 17.5a3 3 0 1 1-2-2.8V5l12-2v12.5a3 3 0 1 1-2-2.8V7.3L9 8.6z',
    spray: 'M7 10h8v11H7zM8.5 10V7h5v3M11 7V4M15 4h.01M18 3h.01M18 6h.01M21 2h.01M21 5h.01M21 8h.01',
    radio: 'M4 9h16v11H4zM7 9l10-5M9 12.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM14 13h3M14 16.5h3',
} as const;

export type IconName = keyof typeof PATHS;

export const Icon = (props: { name: IconName; size?: number }) => (
    <svg viewBox="0 0 24 24" width={props.size ?? 20} height={props.size ?? 20} aria-hidden="true">
        <path d={PATHS[props.name]} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
);
