// Every video gets its own look (colors, fonts, caption style, background, motion,
// transitions), picked deterministically from the content code, or taken from the
// storyboard's own art direction when NORS wrote one. Same code = same look.
import {random} from 'remotion';
import type {StoryLook} from '../types';
import {CAPTION_FONTS, DISPLAY_FONTS, BODY_FONTS, FONTS, fontFromName, type FontKey} from './fonts';

export type Backdrop = 'mesh' | 'grid' | 'dots' | 'stripes' | 'rings' | 'beams' | 'topo';
export type CaptionStyle = 'stroke' | 'pill' | 'box' | 'marker' | 'shadow';
export type TransitionKind = 'whip' | 'slide' | 'wipe' | 'flash' | 'zoom' | 'iris' | 'push' | 'blinds';

export type Look = {
	dark: boolean;
	bg: string;
	bg2: string;
	accent: string;
	accent2: string;
	ink: string;
	muted: string;
	danger: string;
	good: string;
	display: FontKey;
	caption: FontKey;
	body: FontKey;
	captionStyle: CaptionStyle;
	captionY: number; // vertical centre of the caption, px
	align: 'left' | 'center';
	radius: number;
	backdrop: Backdrop;
	motion: 'snappy' | 'smooth';
	transitions: TransitionKind[];
	grain: number;
	tilt: number; // small rotation used by some layouts, degrees
};

type Palette = {bg: string; bg2: string; accent: string; accent2: string; ink: string};

// Curated palettes (accent contrast checked against bg). Dark and light on purpose.
const PALETTES: Palette[] = [
	{bg: '#0B0F14', bg2: '#16202B', accent: '#C6FF3D', accent2: '#3DD6FF', ink: '#F4F7FA'},
	{bg: '#140806', bg2: '#2A130C', accent: '#FF6B2C', accent2: '#FFD23F', ink: '#FFF4EC'},
	{bg: '#04161C', bg2: '#0A3440', accent: '#2EE6C5', accent2: '#FFC857', ink: '#E9FFFB'},
	{bg: '#F3EDE2', bg2: '#E4D9C6', accent: '#E63B2E', accent2: '#1D3557', ink: '#161616'},
	{bg: '#150B26', bg2: '#2A1650', accent: '#B388FF', accent2: '#FF5C8A', ink: '#F6F0FF'},
	{bg: '#E6F4EE', bg2: '#CDEBDF', accent: '#0B8F6A', accent2: '#FF6F3C', ink: '#0E1F1A'},
	{bg: '#0A1033', bg2: '#16215E', accent: '#5B86FF', accent2: '#FFE14D', ink: '#F0F3FF'},
	{bg: '#1B0B1F', bg2: '#3A1235', accent: '#FF7A59', accent2: '#FFD166', ink: '#FFF1EA'},
	{bg: '#FFF6DA', bg2: '#FFE7A1', accent: '#FF3D00', accent2: '#1E5BD8', ink: '#141414'},
	{bg: '#0C1A12', bg2: '#173625', accent: '#7CF29C', accent2: '#F2C14E', ink: '#EEF8F0'},
	{bg: '#0E1116', bg2: '#1C222B', accent: '#00E0FF', accent2: '#FF4D6D', ink: '#F2F5F8'},
	{bg: '#EFE6D6', bg2: '#DCCDB1', accent: '#2B59C3', accent2: '#E4572E', ink: '#1E1E1E'},
	{bg: '#101010', bg2: '#202020', accent: '#FFD400', accent2: '#FF2E63', ink: '#FAFAFA'},
	{bg: '#EAF0FF', bg2: '#D4DFFF', accent: '#4F46E5', accent2: '#F97316', ink: '#0F172A'},
];

// ── color helpers ──
const hex = (c: string) => {
	const n = parseInt(c.replace('#', ''), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number) =>
	'#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => {
	const x = hex(a), y = hex(b);
	return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
};
export const alpha = (c: string, a: number) => {
	const [r, g, b] = hex(c);
	return `rgba(${r},${g},${b},${a})`;
};
const lum = (c: string) => {
	const [r, g, b] = hex(c).map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
	const x = lum(a), y = lum(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Text color that reads on a given fill. */
export const onColor = (fill: string) => (contrast(fill, '#000000') >= contrast(fill, '#FFFFFF') ? '#0B0B0B' : '#FFFFFF');
const rotateHue = (c: string, deg: number) => {
	let [r, g, b] = hex(c).map((v) => v / 255);
	const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
	const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
	let h = 0;
	if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
	h = (h * 60 + deg + 720) % 360;
	const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - C / 2;
	[r, g, b] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
	return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
};

const pick = <T,>(arr: readonly T[], r: number): T => arr[Math.floor(r * arr.length) % arr.length];

export function makeLook(seed: string, story?: StoryLook, category?: string): Look {
	const R = (k: string) => random(`${seed}:${k}`);
	let p: Palette = pick(PALETTES, R('palette'));
	const sp = (story?.palette ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
	if (sp.length >= 2) {
		// NORS v2 art direction: [background, accent, text]
		const bg = sp[0], accent = sp[1];
		const ink = sp[2] && contrast(sp[2], bg) >= 4.5 ? sp[2] : onColor(bg) === '#FFFFFF' ? '#F5F5F5' : '#121212';
		const dark = lum(bg) < 0.3;
		p = {bg, bg2: mix(bg, dark ? '#FFFFFF' : '#000000', dark ? 0.08 : 0.07), accent: contrast(accent, bg) >= 2.2 ? accent : rotateHue(accent, 180), accent2: rotateHue(accent, 150), ink};
	}
	const dark = lum(p.bg) < 0.3;
	const display = fontFromName(story?.display) ?? pick(DISPLAY_FONTS, R('display'));
	const caption = fontFromName(story?.captionFont) ?? pick(CAPTION_FONTS, R('caption'));
	const body = pick(BODY_FONTS.filter((b) => b !== display), R('body'));
	const styles: CaptionStyle[] = ['stroke', 'pill', 'box', 'marker', 'shadow'];
	const cs = (story?.captionStyle && (styles as string[]).includes(story.captionStyle) ? story.captionStyle : pick(styles, R('cstyle'))) as CaptionStyle;
	const motion: Look['motion'] = story?.motion === 'smooth' || story?.motion === 'drift' ? 'smooth' : story?.motion === 'snappy' ? 'snappy' : R('motion') < 0.55 ? 'snappy' : 'smooth';
	// transition family: 3 kinds per video, so one video feels consistent and the next one different
	const all: TransitionKind[] = motion === 'snappy' ? ['whip', 'flash', 'push', 'zoom', 'blinds', 'slide', 'wipe', 'iris'] : ['slide', 'wipe', 'iris', 'zoom', 'push', 'blinds', 'whip', 'flash'];
	const preferred = ({whip: 'whip', flash: 'flash', zoom: 'zoom', slide: 'slide', cut: 'push'} as Record<string, TransitionKind>)[story?.transition ?? ''];
	const family: TransitionKind[] = preferred ? [preferred] : [];
	for (let i = 0; family.length < 3 && i < 40; i++) {
		const t = all[Math.floor(R('tr' + i) * (i < 6 ? 4 : all.length))];
		if (!family.includes(t)) family.push(t);
	}
	const backdrops: Backdrop[] = ['mesh', 'grid', 'dots', 'stripes', 'rings', 'beams', 'topo'];
	const news = (category ?? '').includes('Berita');
	return {
		dark,
		bg: p.bg,
		bg2: p.bg2,
		accent: p.accent,
		accent2: p.accent2,
		ink: p.ink,
		muted: mix(p.ink, p.bg, 0.42),
		danger: dark ? '#FF5A5F' : '#D7263D',
		good: dark ? '#5BE49B' : '#138A4E',
		display,
		caption,
		body,
		captionStyle: cs,
		captionY: Math.round(1300 + R('cy') * 110), // caption band stays between y=1250 and y=1500
		align: FONTS[display].caps || R('align') < 0.5 ? 'center' : 'left',
		radius: pick([0, 10, 18, 28, 40], R('radius')),
		backdrop: news ? 'beams' : pick(backdrops, R('backdrop')),
		motion,
		transitions: family,
		grain: 0.06 + R('grain') * 0.06,
		tilt: (R('tilt') - 0.5) * 4,
	};
}
