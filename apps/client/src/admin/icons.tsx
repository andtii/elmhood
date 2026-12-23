// The admin page's icons: lines in the text's colour, 24 × 24.
const ICONS = {
    home: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
    people: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.9c1.9.8 3.1 2.5 3.5 5.1',
    flag: 'M5 21V4M5 4.5c4-2.5 8 2.5 14 0v9c-6 2.5-10-2.5-14 0',
    server: 'M4.5 4h15A1.5 1.5 0 0 1 21 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 9.5v-4A1.5 1.5 0 0 1 4.5 4zM4.5 13h15a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-4A1.5 1.5 0 0 1 4.5 13zM7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6',
    board: 'M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v13h-4z',
    shield: 'M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6zM9 12l2.2 2.2L15.5 10',
    camera: 'M3 8a2 2 0 0 1 2-2h3.5L10 3.5h4L15.5 6H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
    out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    screen: 'M3 4h18v12H3zM9 20h6M12 16v4',
    sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4',
    moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
    next: 'M9 6l6 6-6 6',
    menu: 'M4 7h16M4 12h16M4 17h16',
    shut: 'M6 6l12 12M18 6L6 18',
    search: 'M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M16 16l4.5 4.5',
    plus: 'M12 5v14M5 12h14',
    phone: 'M7 3h10v18H7zM11 18h2',
} as const;
export type IconName = keyof typeof ICONS;

export const icon = (name: IconName, size = 19) => (
    <svg class={`ad-ic ad-ic-${name}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
);
