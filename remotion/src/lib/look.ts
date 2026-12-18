// The visual system. Four style families, picked per video from the video id:
// consecutive ids always land in different families (id number mod 4), and the palette,
// fonts and motion inside a family rotate with the rest of the id, so two videos of the
// same family still differ. The storyboard writer never picks the style; at most its
// accent colour is used as a hint, and only when it reads well on the family background.
import {random} from 'remotion';
import type {StoryLook} from '../types';
import type {FontKey} from './fonts';

export type Family = 'poster' | 'night' | 'brutal' | 'doc';
export type CaptionStyle = 'marker' | 'glass' | 'block' | 'lower';
export type TransitionKind = 'whip' | 'slide' | 'wipe' | 'flash' | 'zoom' | 'iris' | 'push' | 'blinds';

export type Look = {
	family: Family;
	dark: boolean;
	bg: string;
	bg2: string;
	card: string; // surface of cards / frames
	accent: string;
	accent2: string;
	accentInk: string; // accent that reads as text on bg
	ink: string; // text on bg
	cardInk: string; // text on card
	muted: string;
	line: string; // frame / rule colour
	danger: string;
	good: string;
	display: FontKey;
	caption: FontKey;
	body: FontKey;
	captionStyle: CaptionStyle;
	radius: number;
	border: number; // frame border width, px
	shadow: 'hard' | 'glow' | 'soft' | 'none';
	motion: 'snappy' | 'smooth';
	transitions: TransitionKind[]; // calm cuts for this family
	impact: TransitionKind[]; // used going into numbers, quizzes, reveals
	grain: number;
	tilt: number; // degrees, used by some frames
	leaks: boolean;
};

type Pal = {bg: string; bg2: string; card: string; accent: string; accent2: string; ink: string; cardInk: string};

const PALETTES: Record<Family, Pal[]> = {
	poster: [
		{bg: '#F2EBDC', bg2: '#E6DCC6', card: '#FFFBF1', accent: '#E8442A', accent2: '#2557B7', ink: '#191714', cardInk: '#191714'},
		{bg: '#E7EEE2', bg2: '#D3E0CB', card: '#FAFFF6', accent: '#F2B01E', accent2: '#0F7B5F', ink: '#13201A', cardInk: '#13201A'},
		{bg: '#F6E6DE', bg2: '#EDCFC3', card: '#FFF8F4', accent: '#2F4BD8', accent2: '#E8442A', ink: '#241512', cardInk: '#241512'},
	],
	night: [
		{bg: '#07070D', bg2: '#17163A', card: '#14142A', accent: '#8B6CFF', accent2: '#2DE2E6', ink: '#F5F6FF', cardInk: '#F5F6FF'},
		{bg: '#050B10', bg2: '#0B2A33', card: '#0E1E26', accent: '#38F2B0', accent2: '#FF5C93', ink: '#F0FFFA', cardInk: '#F0FFFA'},
		{bg: '#0D0610', bg2: '#2E0F38', card: '#1C0E24', accent: '#FF4FA3', accent2: '#FFC94A', ink: '#FFF3FA', cardInk: '#FFF3FA'},
	],
	brutal: [
		{bg: '#FFD60A', bg2: '#FFC400', card: '#FFFFFF', accent: '#2B3BFF', accent2: '#FF2E4D', ink: '#0A0A0A', cardInk: '#0A0A0A'},
		{bg: '#FF9ADC', bg2: '#FF84D2', card: '#FFFFFF', accent: '#2B3BFF', accent2: '#0A0A0A', ink: '#0A0A0A', cardInk: '#0A0A0A'},
		{bg: '#7CF2B6', bg2: '#5EE7A3', card: '#FFFFFF', accent: '#FF2E4D', accent2: '#2B3BFF', ink: '#0A0A0A', cardInk: '#0A0A0A'},
	],
	doc: [
		{bg: '#0B1217', bg2: '#1D3440', card: '#121C23', accent: '#F4B942', accent2: '#6FD3C8', ink: '#F4F1EA', cardInk: '#F4F1EA'},
		{bg: '#130C0A', bg2: '#3A1D14', card: '#1D1310', accent: '#FF8A5B', accent2: '#F4D58D', ink: '#FBF1E8', cardInk: '#FBF1E8'},
		{bg: '#090E1C', bg2: '#17284A', card: '#101A30', accent: '#8EC5FF', accent2: '#FFD27A', ink: '#EEF3FF', cardInk: '#EEF3FF'},
	],
};

const DISPLAY: Record<Family, FontKey[]> = {
	poster: ['Fraunces', 'DMSerifDisplay'],
	night: ['Sora', 'Syne', 'Outfit'],
	brutal: ['Anton', 'BebasNeue', 'BarlowCondensed'],
	doc: ['BricolageGrotesque', 'Montserrat', 'Fraunces'],
};
const CAPTION: Record<Family, FontKey> = {poster: 'Poppins', night: 'Sora', brutal: 'Anton', doc: 'Montserrat'};
const BODY: Record<Family, FontKey> = {poster: 'DMSans', night: 'Manrope', brutal: 'SpaceGrotesk', doc: 'Inter'};

export const FAMILIES: Family[] = ['poster', 'night', 'brutal', 'doc'];

const hashStr = (s: string) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};

/** Family and palette index from the id. A numeric id gives round-robin families, so neighbours never match. */
export function familyOf(seed: string): {family: Family; variant: number} {
	const m = seed.match(/(\d+)(?!.*\d)/);
	if (m) {
		const n = parseInt(m[1], 10);
		return {family: FAMILIES[n % 4], variant: Math.floor(n / 4)};
	}
	const h = hashStr(seed);
	return {family: FAMILIES[h % 4], variant: h >>> 3};
}

// ── colour helpers ──
const hex = (c: string) => {
	const n = parseInt(c.replace('#', ''), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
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
/** Text colour that reads on a given fill. */
export const onColor = (fill: string) => (contrast(fill, '#0B0B0B') >= contrast(fill, '#FFFFFF') ? '#0B0B0B' : '#FFFFFF');

/** A colour safe to use for text on this look's background (falls back to the ink colour). */
export const textOn = (col: string, bg: string, ink: string) => (contrast(col, bg) >= 3 ? col : ink);

export function makeLook(seed: string, story?: StoryLook): Look {
	const {family, variant} = familyOf(seed);
	const R = (k: string) => random(`${seed}:${k}`);
	const pals = PALETTES[family];
	const p = {...pals[variant % pals.length]};
	// the writer's accent colour is only a hint: used when it is saturated enough and readable on this background
	const hint = (story?.palette ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c))[1];
	if (hint && contrast(hint, p.bg) >= 3 && family !== 'brutal') p.accent = hint;
	const dark = lum(p.bg) < 0.3;
	const displays = DISPLAY[family];
	const display = displays[(variant + Math.floor(R('d') * 7)) % displays.length];
	const base = {
		family,
		dark,
		bg: p.bg,
		bg2: p.bg2,
		card: p.card,
		accent: p.accent,
		accent2: p.accent2,
		accentInk: contrast(p.accent, p.bg) >= 3 ? p.accent : contrast(p.accent2, p.bg) >= 3 ? p.accent2 : p.ink,
		ink: p.ink,
		cardInk: p.cardInk,
		muted: mix(p.ink, p.bg, 0.45),
		display,
		caption: CAPTION[family],
		body: BODY[family],
		danger: dark ? '#FF5A5F' : '#D7263D',
		good: dark ? '#5BE49B' : '#138A4E',
		tilt: (R('tilt') > 0.5 ? 1 : -1) * (1.2 + R('tilt2') * 1.6),
	};
	switch (family) {
		case 'poster':
			return {...base, line: p.ink, captionStyle: 'marker', radius: 6, border: 4, shadow: 'hard', motion: 'smooth', transitions: ['slide', 'wipe', 'push'], impact: ['wipe', 'blinds'], grain: 0.07, leaks: false};
		case 'night':
			return {...base, line: alpha(p.ink, 0.22), captionStyle: 'glass', radius: 40, border: 2, shadow: 'glow', motion: 'smooth', transitions: ['zoom', 'slide', 'iris'], impact: ['flash', 'zoom', 'whip'], grain: 0.05, leaks: true};
		case 'brutal':
			return {...base, line: '#0A0A0A', captionStyle: 'block', radius: 0, border: 8, shadow: 'hard', motion: 'snappy', transitions: ['whip', 'push', 'blinds'], impact: ['flash', 'whip'], grain: 0, leaks: false};
		default:
			return {...base, line: alpha(p.ink, 0.5), captionStyle: 'lower', radius: 2, border: 2, shadow: 'soft', motion: 'smooth', transitions: ['iris', 'slide', 'wipe'], impact: ['flash', 'zoom'], grain: 0.09, leaks: true};
	}
}
