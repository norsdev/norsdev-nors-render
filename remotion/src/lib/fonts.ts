// Google Fonts (all SIL Open Font License) via @remotion/google-fonts. Only the fonts a video
// uses are loaded; loadFont() holds the render until the font is ready.
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import {loadFont as anton} from '@remotion/google-fonts/Anton';
import {loadFont as barlowCondensed} from '@remotion/google-fonts/BarlowCondensed';
import {loadFont as baloo2} from '@remotion/google-fonts/Baloo2';
import {loadFont as fredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as lilita} from '@remotion/google-fonts/LilitaOne';
import {loadFont as bebas} from '@remotion/google-fonts/BebasNeue';
import {loadFont as bricolage} from '@remotion/google-fonts/BricolageGrotesque';
import {loadFont as dmSans} from '@remotion/google-fonts/DMSans';
import {loadFont as dmSerif} from '@remotion/google-fonts/DMSerifDisplay';
import {loadFont as fraunces} from '@remotion/google-fonts/Fraunces';
import {loadFont as inter} from '@remotion/google-fonts/Inter';
import {loadFont as manrope} from '@remotion/google-fonts/Manrope';
import {loadFont as montserrat} from '@remotion/google-fonts/Montserrat';
import {loadFont as oswald} from '@remotion/google-fonts/Oswald';
import {loadFont as outfit} from '@remotion/google-fonts/Outfit';
import {loadFont as poppins} from '@remotion/google-fonts/Poppins';
import {loadFont as sora} from '@remotion/google-fonts/Sora';
import {loadFont as spaceGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as syne} from '@remotion/google-fonts/Syne';
import {loadFont as unbounded} from '@remotion/google-fonts/Unbounded';

export type FontInfo = {
	weight: number; // weight used for display text
	caps: boolean; // reads best in capitals
	width: number; // average glyph width in em (for fitting text)
	serif?: boolean;
	load: () => {fontFamily: string; waitUntilDone: () => Promise<unknown>};
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const opts = (weights: string[]): any => ({weights, subsets: ['latin'], ignoreTooManyRequestsWarning: true});

export const FONTS = {
	Anton: {weight: 400, caps: true, width: 0.44, load: () => anton('normal', opts(['400']))},
	BebasNeue: {weight: 400, caps: true, width: 0.4, load: () => bebas('normal', opts(['400']))},
	BarlowCondensed: {weight: 800, caps: true, width: 0.46, load: () => barlowCondensed('normal', opts(['600', '800']))},
	Oswald: {weight: 700, caps: true, width: 0.5, load: () => oswald('normal', opts(['500', '700']))},
	Montserrat: {weight: 900, caps: false, width: 0.66, load: () => montserrat('normal', opts(['600', '800', '900']))},
	SpaceGrotesk: {weight: 700, caps: false, width: 0.6, load: () => spaceGrotesk('normal', opts(['500', '700']))},
	Syne: {weight: 800, caps: false, width: 0.66, load: () => syne('normal', opts(['600', '800']))},
	BricolageGrotesque: {weight: 800, caps: false, width: 0.58, load: () => bricolage('normal', opts(['600', '800']))},
	DMSerifDisplay: {weight: 400, caps: false, width: 0.52, serif: true, load: () => dmSerif('normal', opts(['400']))},
	Fraunces: {weight: 900, caps: false, width: 0.58, serif: true, load: () => fraunces('normal', opts(['700', '900']))},
	Poppins: {weight: 800, caps: false, width: 0.64, load: () => poppins('normal', opts(['600', '800']))},
	Unbounded: {weight: 800, caps: false, width: 0.78, load: () => unbounded('normal', opts(['600', '800']))},
	Sora: {weight: 800, caps: false, width: 0.64, load: () => sora('normal', opts(['600', '800']))},
	Outfit: {weight: 800, caps: false, width: 0.58, load: () => outfit('normal', opts(['600', '800']))},
	Inter: {weight: 800, caps: false, width: 0.6, load: () => inter('normal', opts(['500', '700', '800']))},
	Manrope: {weight: 800, caps: false, width: 0.6, load: () => manrope('normal', opts(['500', '700', '800']))},
	DMSans: {weight: 700, caps: false, width: 0.58, load: () => dmSans('normal', opts(['500', '700']))},
	Fredoka: {weight: 700, caps: false, width: 0.6, load: () => fredoka('normal', opts(['600', '700']))},
	LilitaOne: {weight: 400, caps: false, width: 0.52, load: () => lilita('normal', opts(['400']))},
	Baloo2: {weight: 800, caps: false, width: 0.58, load: () => baloo2('normal', opts(['700', '800']))},
} satisfies Record<string, FontInfo>;

export type FontKey = keyof typeof FONTS;

export const WEIGHTS: Record<FontKey, string[]> = {
	Anton: ['400'],
	BebasNeue: ['400'],
	BarlowCondensed: ['600', '800'],
	Oswald: ['500', '700'],
	Montserrat: ['600', '800', '900'],
	SpaceGrotesk: ['500', '700'],
	Syne: ['600', '800'],
	BricolageGrotesque: ['600', '800'],
	DMSerifDisplay: ['400'],
	Fraunces: ['700', '900'],
	Poppins: ['600', '800'],
	Unbounded: ['600', '800'],
	Sora: ['600', '800'],
	Outfit: ['600', '800'],
	Inter: ['500', '700', '800'],
	Manrope: ['500', '700', '800'],
	DMSans: ['500', '700'],
	Fredoka: ['600', '700'],
	LilitaOne: ['400'],
	Baloo2: ['700', '800'],
};

export const DISPLAY_FONTS: FontKey[] = ['Anton', 'BebasNeue', 'BarlowCondensed', 'Oswald', 'Montserrat', 'SpaceGrotesk', 'Syne', 'BricolageGrotesque', 'DMSerifDisplay', 'Fraunces', 'Poppins', 'Sora', 'Outfit'];
export const CAPTION_FONTS: FontKey[] = ['Montserrat', 'Poppins', 'Inter', 'Outfit', 'Sora', 'Manrope'];
export const BODY_FONTS: FontKey[] = ['Inter', 'Manrope', 'DMSans', 'SpaceGrotesk', 'Outfit'];

/** Storyboard font names (NORS look v2) to our keys. */
export const fontFromName = (name?: string): FontKey | undefined => {
	if (!name) return undefined;
	const k = name.replace(/\s+/g, '');
	if (k in FONTS) return k as FontKey;
	if (k === 'ArchivoBlack') return 'Montserrat';
	return undefined;
};

// Offline mode (local checks only, NORS_LOCAL_FONTS=1): the same Google Fonts files,
// pre-downloaded into public/fonts/ by scripts/fetch_fonts.mjs, are loaded from disk.
const LOCAL = typeof process !== 'undefined' && process.env?.NORS_LOCAL_FONTS === '1';
const loadLocal = (key: FontKey) => {
	const name = `nors-${key}`;
	const promises = WEIGHTS[key].map((w) => {
		const handle = delayRender(`local font ${key} ${w}`);
		const face = new FontFace(name, `url(${staticFile(`fonts/${key}-${w}.woff2`)}) format('woff2')`, {weight: w});
		return face
			.load()
			.then(() => {
				(document.fonts as unknown as {add: (f: FontFace) => void}).add(face);
				continueRender(handle);
			})
			.catch((e) => cancelRender(e));
	});
	return {fontFamily: name, waitUntilDone: () => Promise.all(promises)};
};

const loaded = new Map<FontKey, string>();
const pending: Promise<unknown>[] = [];
export const family = (key: FontKey): string => {
	let f = loaded.get(key);
	if (!f) {
		const r = LOCAL ? loadLocal(key) : FONTS[key].load();
		pending.push(r.waitUntilDone());
		f = `${r.fontFamily}, sans-serif`;
		loaded.set(key, f);
	}
	return f;
};

/** Resolves once every font requested so far has loaded. */
export const fontsDone = () => Promise.all(pending);
