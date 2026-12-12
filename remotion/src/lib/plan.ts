// Turns the storyboard steps into designed scenes: which motion-graphic layout each
// step gets, how scenes hand over to each other, and where sound effects land.
// Scene starts follow the narration exactly; transitions overlap the start of the
// next scene, so the voice and the picture never drift apart.
import {random} from 'remotion';
import type {NorsProps, SceneInput, Step} from '../types';
import type {Look, TransitionKind} from './look';

export type Kind =
	| 'statement'
	| 'kinetic'
	| 'stat'
	| 'bars'
	| 'flow'
	| 'list'
	| 'table'
	| 'schematic'
	| 'timer'
	| 'fact'
	| 'quiz'
	| 'split'
	| 'footage';

export type Planned = SceneInput & {
	index: number;
	kind: Kind;
	seqDur: number; // duration of the TransitionSeries.Sequence
	after?: {kind: TransitionKind; frames: number; dir: number} | {kind: 'leak'; frames: number; seed: number; hue: number};
	variant: number; // layout variant 0..3, varies composition inside a kind
};

export type Cue = {sfx: string; f: number; vol: number};

const has = (s: Step, k: string) => s[k] !== undefined && s[k] !== null && s[k] !== false;

export function kindOf(step: Step, hasFootage: boolean): Kind {
	const comp = typeof step.comp === 'string' ? step.comp : '';
	if (has(step, 'number') || has(step, 'big') || comp === 'number') return 'stat';
	if (has(step, 'compare') || comp === 'bars') return 'bars';
	if (has(step, 'flow')) return 'flow';
	if (has(step, 'uicard') || comp === 'list' || comp === 'rank') return 'list';
	if (has(step, 'notebook')) return 'table';
	if (has(step, 'schematic')) return 'schematic';
	if (has(step, 'hourglass')) return 'timer';
	if (comp === 'quiz' && has(step, 'quiz')) return 'quiz';
	if (comp === 'wipe' && has(step, 'wipe')) return 'split';
	if (hasFootage) return 'footage';
	if (has(step, 'kinetic') || comp === 'type') return 'kinetic';
	if (has(step, 'image')) return 'fact';
	return 'statement';
}

/** Frame (relative to the scene) at which item i of n appears: spread over the first 60% of the scene. */
export const reveal = (i: number, n: number, dur: number, lead = 6) => {
	const span = Math.max(8, dur * 0.6 - lead);
	return Math.round(lead + (n <= 1 ? 0 : (span * i) / (n - 1)));
};

const TRANS_FRAMES: Record<TransitionKind, number> = {whip: 9, slide: 13, wipe: 14, flash: 10, zoom: 12, iris: 15, push: 11, blinds: 16};

export function plan(props: NorsProps, look: Look): {scenes: Planned[]; cues: Cue[]} {
	const R = (k: string) => random(`${props.seed}:plan:${k}`);
	const n = props.scenes.length;
	const leakAt = new Set<number>();
	if (props.lightLeaks !== false && n >= 5) {
		leakAt.add(Math.round(n * 0.34));
		if (n >= 8) leakAt.add(Math.round(n * 0.7));
	}
	let prevT: TransitionKind | undefined;
	const scenes: Planned[] = props.scenes.map((s, i) => {
		const kind = kindOf(s.step, Boolean(s.footage));
		const next = props.scenes[i + 1];
		const gap = next ? next.from - s.from : props.totalFrames - s.from;
		let after: Planned['after'];
		let seqDur = gap;
		if (next) {
			const nextGap = (props.scenes[i + 2]?.from ?? props.totalFrames) - next.from;
			const room = Math.floor(Math.min(gap, nextGap) * 0.4);
			if (leakAt.has(i + 1) && room >= 10) {
				after = {kind: 'leak', frames: Math.min(30, Math.max(14, room * 2)), seed: Math.floor(R('ls' + i) * 50), hue: Math.floor(R('lh' + i) * 360)};
			} else {
				let t = look.transitions[Math.floor(R('t' + i) * look.transitions.length)];
				if (t === prevT) t = look.transitions[(look.transitions.indexOf(t) + 1) % look.transitions.length];
				prevT = t;
				const frames = Math.max(4, Math.min(TRANS_FRAMES[t] + (look.motion === 'smooth' ? 3 : 0), room));
				after = {kind: t, frames, dir: R('d' + i) < 0.5 ? 1 : -1};
				seqDur = gap + frames;
			}
		}
		return {...s, index: i, kind, seqDur, after, variant: Math.floor(R('v' + i) * 4)};
	});
	// avoid the same layout twice in a row where a step allows another form
	for (let i = 1; i < scenes.length; i++) {
		if (scenes[i].kind === scenes[i - 1].kind && scenes[i].variant === scenes[i - 1].variant) scenes[i].variant = (scenes[i].variant + 1) % 4;
	}

	const cues: Cue[] = [];
	if (!props.sfx) return {scenes, cues};
	cues.push({sfx: 'impact', f: 0, vol: 0.5});
	scenes.forEach((s, i) => {
		const next = scenes[i + 1];
		if (next && s.after) {
			const k = s.after.kind;
			const sfx = k === 'whip' || k === 'push' ? 'whip' : k === 'flash' ? 'swish' : k === 'leak' ? 'shimmer' : k === 'zoom' ? 'swoosh' : 'whoosh';
			cues.push({sfx, f: Math.max(0, next.from - 3), vol: k === 'leak' ? 0.22 : 0.3});
		}
		if (s.kind === 'stat') cues.push({sfx: 'riser', f: s.from, vol: 0.16}, {sfx: 'ding', f: s.from + Math.round(s.dur * 0.45), vol: 0.32});
		const items = itemsCount(s);
		for (let k = 0; k < items; k++) cues.push({sfx: 'pop', f: s.from + reveal(k, items, s.dur), vol: 0.2});
		if (s.kind === 'quiz') cues.push({sfx: 'ding', f: s.from + Math.round(s.dur * 0.62), vol: 0.32});
	});
	return {scenes, cues: cues.filter((c) => c.f < props.totalFrames - 5)};
}

export function itemsCount(s: Planned | (SceneInput & {kind: Kind})): number {
	const st = s.step as Record<string, any>;
	switch (s.kind) {
		case 'list':
			return Math.min(4, (st.uicard?.rows ?? st.list?.items ?? (st.rank ? [st.rank] : [])).length || 0);
		case 'flow':
			return Math.min(4, (st.flow?.steps ?? []).length);
		case 'table':
			return Math.min(5, (st.notebook?.rows ?? []).length);
		case 'bars':
			return Math.min(4, (st.compare?.items ?? st.bars?.items ?? []).length);
		default:
			return 0;
	}
}
