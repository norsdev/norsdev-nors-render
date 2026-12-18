// Shared constants of the cartoon system: palette, safe layout zones, small helpers.
import {interpolate, random} from 'remotion';

export const W = 1080;
export const H = 1920;
export const INK = '#1F2A4D'; // outline colour of everything drawn
export const CREAM = '#FFF6DE';

/** Layout zones (px). The mascot lives in STAGE, the headline in HEAD, captions in CAP; they never overlap. */
export const ZONE = {
	head: {top: 275, bottom: 640}, // headline sticker
	bubble: {top: 655, bottom: 815}, // speech bubble above the mascot
	prop: {top: 850, bottom: 1255}, // props / photo, opposite the mascot
	ground: 1290, // feet line of the mascot
	cap: {top: 1330, bottom: 1500}, // captions
};

export const MASCOT_X = {left: 290, right: 790};
export const MASCOT_SCALE = 0.92;

export const clamp01 = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export const easeInOut = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};
export {interpolate, random};

/** Damped oscillation that starts at 1 and settles at 0 (squash after landing, wobble after a pop). */
export const wobble = (t: number, decay = 6, freq = 0.9) => (t < 0 ? 0 : Math.exp(-t / decay) * Math.cos(t * freq));

/** Brand colours of the mascot and the world (flat, saturated, friendly). */
export const C = {
	mint: '#5ED6C0',
	mintDark: '#35B3A0',
	belly: '#FFF1CC',
	cheek: '#FF8FA3',
	sun: '#FFC93C',
	orange: '#FF9F43',
	coral: '#FF6B6B',
	sky: '#7CD4FF',
	grape: '#8C6BFF',
	leaf: '#5BCB6E',
	white: '#FFFFFF',
};

export const hash = (s: string) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};
