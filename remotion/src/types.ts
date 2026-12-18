// Input of the NorsShort composition. Built by scripts/build_props.py from the
// storyboard (NORS Command Center), the narration timeline and the licensed footage.

/** One spoken word; `f` is its start frame on the whole video, `e` its end frame. */
export type Word = {w: string; f: number; e: number};

/** Storyboard step as NORS writes it (legacy motion-graphic fields and v2 fields). */
export type Step = Record<string, unknown> & {
	say?: string;
	tone?: string;
	caption?: string;
	hl?: string;
	headline?: {text?: string; em?: string[]};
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
