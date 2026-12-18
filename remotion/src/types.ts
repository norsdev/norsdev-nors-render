// Input of the NorsShort composition. Built by scripts/build_props.py from the
// storyboard (NORS Command Center), the narration timeline and the licensed footage.

/** One spoken word; `f` is its start frame on the whole video, `e` its end frame. */
export type Word = {w: string; f: number; e: number};

// ── Cartoon contract. The NORS Command Center writer (src/lib/cartoon-contract.ts) lists the same values;
// keep both in sync (command-center tests compare them when this repo sits next to it).
export const CARTOON_BGS = ['sky', 'room', 'city', 'space', 'nature'] as const;
export const CARTOON_POSES = ['idle', 'point', 'wave', 'shrug', 'think', 'cheer'] as const;
export const CARTOON_MOODS = ['happy', 'wow', 'think', 'oops'] as const;
export const CARTOON_FX = ['pop', 'sparkle', 'lines'] as const;
export const CARTOON_PROPS = [
	'globe', 'coin', 'phone', 'bulb', 'cat', 'dog', 'bird', 'fish', 'apple', 'pizza', 'chart', 'clock',
	'rocket', 'star', 'heart', 'book', 'magnifier', 'key', 'lock', 'gear', 'sun', 'moon', 'tree', 'flower',
	'house', 'car', 'plane', 'battery', 'wifi', 'trophy', 'question', 'shield', 'brain', 'flask', 'drop', 'fire',
	'bag', 'cloud', 'camera', 'cup',
] as const;
export type CartoonBg = (typeof CARTOON_BGS)[number];
export type CartoonPose = (typeof CARTOON_POSES)[number];
export type CartoonMood = (typeof CARTOON_MOODS)[number];
export type CartoonFx = (typeof CARTOON_FX)[number];
export type PropId = (typeof CARTOON_PROPS)[number];

/** Storyboard step as NORS writes it. Cartoon fields: bg, props, pose, mood, bubble, fx (all optional; the renderer fills gaps). */
export type Step = Record<string, unknown> & {
	say?: string;
	tone?: string;
	caption?: string;
	hl?: string;
	headline?: {text?: string; em?: string[]};
	bg?: string;
	props?: string[];
	pose?: string;
	mood?: string;
	bubble?: string;
	fx?: string;
};

export type Footage = {
	src: string; // path under public/
	kind?: 'video' | 'image'; // default: video (a .jpg/.png/.webp src is an image either way)
	mode: 'full' | 'window'; // full = sharp enough for a 9:16 crop; window = framed card (wide media)
	dur: number; // seconds available
};

export type SceneInput = {
	from: number; // first frame of this scene on the whole video
	dur: number; // frames until the next scene starts
	step: Step;
	words: Word[]; // words spoken in this scene (absolute frames)
	footage?: Footage;
};

export type StoryLook = {
	palette?: string[];
	display?: string;
	captionFont?: string;
	captionStyle?: string;
	motion?: string;
	transition?: string;
	background?: string;
};

export type NorsProps = {
	style?: 'cartoon' | 'legacy'; // default cartoon
	fps: number;
	width: number;
	height: number;
	totalFrames: number;
	seed: string;
	category?: string;
	format?: string;
	storyLook?: StoryLook;
	scenes: SceneInput[];
	words: Word[];
	narration: string; // path under public/
	music?: string | null; // path under public/
	musicVolume?: number;
	sfx: boolean; // synthesized sound effects present in public/sfx/
	lightLeaks?: boolean; // WebGL overlays at a few cuts
};

/** Input of the Tutorial composition (scripts/build_tutorial_props.py): a phone screen recording presented by the mascot. */
export type TutorialPhase = {
	role: 'hook' | 'step' | 'benefit' | 'cta';
	step?: number; // 1-based, for role 'step'
	from: number;
	dur: number;
	pose: string;
	mood: string;
};
export type TutorialProps = {
	fps: number;
	width: number;
	height: number;
	totalFrames: number;
	seed: string;
	words: Word[];
	narration: string; // path under public/
	music?: string | null;
	musicVolume?: number;
	sfx: boolean;
	screen: string; // path under public/: the recording, already retimed to the video timeline (frame 0 = video frame 0)
	phases: TutorialPhase[];
	badges: string[]; // step badge labels
	hook: {text: string; em: string[]; before?: string | null; after?: string | null; until: number}; // images under public/, hook visible until frame `until`
	endCard: {url: string; line: string; from: number};
	taps: {f: number; x: number; y: number}[]; // key taps on the video timeline, x/y 0..1 of the screen
};
