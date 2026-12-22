// Each hole's colours: its felt, walls, posts, flag and sign. `ownPosts`: deco.ts draws the posts.
import { Color } from 'three';

export type Theme = { felt: Color; felt2: Color; wall: Color; top: Color; post: Color; flag: Color; sign: string; accent: string; ownPosts?: boolean; decks?: Record<string, Pick<Theme, 'felt' | 'felt2' | 'wall' | 'top'>> };

const T = (felt: string, wall: string, top: string, post: string, flag: string, sign: string, accent: string, ownPosts = false): Theme => {
    const f = new Color(felt);
    return { felt: f, felt2: f.clone().multiplyScalar(0.93), wall: new Color(wall), top: new Color(top), post: new Color(post), flag: new Color(flag), sign, accent, ownPosts };
};

const THEMES: Record<string, Theme> = {
    station: T('#2f8a4c', '#7a3b2e', '#c9b79a', '#d23b2f', '#d23b2f', '#7a3b2e', '#f2c14e'),
    tower: T('#2b7fa0', '#d8d4cc', '#f1efe9', '#5aa9d6', '#2b7fa0', '#2b6f8f', '#e6f2f7'),
    flatpack: T('#2f5fae', '#f2c230', '#ffe27a', '#f2c230', '#f2c230', '#1d4f9e', '#f2c230'),
    lake: T('#3a9a5a', '#8a6b4a', '#bfa27c', '#8a6b4a', '#ffffff', '#2c6a8c', '#9fd4f0'),
    football: T('#3fa14e', '#1d4f9e', '#f2c230', '#e8463a', '#f2c230', '#1d4f9e', '#ffffff', true),
    garden: T('#4a9b3c', '#7d5a3c', '#a07a52', '#c0623a', '#e85a9a', '#3f7a2d', '#f6c3dd', true),
    bridge: T('#33884f', '#7c7b78', '#a9a8a4', '#7c7b78', '#f08a3c', '#4d4c4a', '#f08a3c'),
    moose: T('#3d8c3f', '#5b4128', '#8a6a48', '#5b4128', '#e8463a', '#4a3520', '#e8b35a'),
    hide: T('#2f8f5e', '#2e6b3a', '#4f9a5c', '#e0e0d8', '#f2c14e', '#245a30', '#f2c14e'),
    windmill: T('#5aa04a', '#b54b3a', '#e8dcc8', '#b54b3a', '#ffffff', '#9a3b2c', '#e8dcc8'),
    loop: T('#7a3fb0', '#2c2c34', '#e94f9a', '#e94f9a', '#e94f9a', '#3a2a55', '#e94f9a'),
    ice: T('#7fb4d6', '#ffffff', '#e8f4fb', '#ffffff', '#2f7fd6', '#4f8ab8', '#ffffff', true),
    rabbits: T('#58a043', '#6b4f35', '#9b7a55', '#6b4f35', '#ffffff', '#4f7a30', '#f6e6c8'),
    bus: T('#4a4f57', '#2d8a4e', '#f2c14e', '#f2c14e', '#2d8a4e', '#2d8a4e', '#f2c14e'),
    radio: T('#24304e', '#36d6b8', '#9ff0e0', '#ff5aa5', '#36d6b8', '#2E3A5C', '#36d6b8', true),
    square: T('#8a8580', '#5d5a57', '#b8b2aa', '#9aa0a6', '#d23b2f', '#5d5a57', '#e8e2d8', true),
    bun: T('#d8a35c', '#7a4a22', '#f3e6cf', '#7a4a22', '#7a4a22', '#7a4a22', '#f3e6cf'),
    finale: T('#2f8a4c', '#1d4f9e', '#f2c230', '#f2c230', '#f2c230', '#1d4f9e', '#f2c230'),
};

export const themeOf = (k: string): Theme => THEMES[k] ?? THEMES.station!;
