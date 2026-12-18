// Turns the storyboard steps into designed scenes: which layout each step gets, how scenes
// hand over to each other (a transition is chosen for what comes next, not at random), and
// where sound effects land. Scene starts follow the narration exactly; transitions overlap
// the start of the next scene, so the voice and the picture never drift apart.
import {random} from 'remotion';
import type {NorsProps, SceneInput, Step} from '../types';
import type {Look, TransitionKind} from './look';

export type Kind = 'media' | 'type' | 'stat' | 'bars' | 'steps' | 'quiz' | 'split';

export type Planned = SceneInput & {
	index: number;
	kind: Kind;
	seqDur: number; // duration of the TransitionSeries.Sequence
	after?: {kind: TransitionKind; frames: number; dir: number} | {kind: 'leak'; frames: number; seed: number; hue: number};
	variant: number; // layout variant 0..5, varies composition inside a kind
	hook: boolean;
	last: boolean;
};

export type Cue = {sfx: string; f: number; vol: number};

const has = (s: Step, k: string) => s[k] !== undefined && s[k] !== null && s[k] !== false;

/**
 * The writer may give a composition as a string (`comp: "quiz"` + a `quiz` field) or as an object
 * (`comp: {type: "quiz", q, answer}`); both end up as the plain fields the scenes read.
 */
export function normalizeStep(step: Step): Step {
	const st: Record<string, any> = {...step};
	const c = st.comp;
	const type = typeof c === 'string' ? c : c && typeof c === 'object' ? String(c.type ?? '') : '';
	const raw = c && typeof c === 'object' ? c : {};
	const p: Record<string, any> = {...raw, ...(raw[type] && typeof raw[type] === 'object' ? raw[type] : {})};
	st.comp = type;
	if (type === 'number' && !st.number && !st.big && p.value != null) st.number = {value: String(p.value), label: String(p.label ?? '')};
	if ((type === 'rank' || st.rank != null) && !(st.rank && typeof st.rank === 'object')) {
		const n = p.n ?? st.rank;
		if (n != null) st.rank = {n: String(n), text: String(p.text ?? st.rankText ?? '')};
	}
	if (type === 'list' && !st.list && !st.uicard && Array.isArray(p.items)) st.list = {items: p.items};
	if (type === 'bars' && !st.bars && !st.compare && Array.isArray(p.items)) st.bars = {items: p.items};
	if (type === 'wipe' && !st.wipe && (p.before || p.after)) st.wipe = {before: p.before, after: p.after};
	if (type === 'quiz' && !st.quiz && p.q) st.quiz = {q: p.q, answer: p.answer};
	if (st.myth && !st.wipe && (st.myth.myth || st.myth.fact)) st.wipe = {before: st.myth.myth, after: st.myth.fact};
	return st as Step;
}

export function kindOf(step: Step, hasFootage: boolean): Kind {
	const comp = typeof step.comp === 'string' ? step.comp : '';
	if (has(step, 'number') || has(step, 'big') || comp === 'number' || has(step, 'rank') || comp === 'rank') return 'stat';
	if (has(step, 'compare') || comp === 'bars') return 'bars';
	if (has(step, 'flow') || has(step, 'uicard') || comp === 'list' || has(step, 'notebook') || has(step, 'schematic') || has(step, 'hourglass')) return 'steps';
	if (has(step, 'quiz')) return 'quiz';
	if (has(step, 'wipe')) return 'split';
	if (hasFootage) return 'media';
	return 'type';
}

/** Frame (relative to the scene) at which item i of n appears: spread over the first 60% of the scene. */
export const reveal = (i: number, n: number, dur: number, lead = 6) => {
	const span = Math.max(8, dur * 0.6 - lead);
	return Math.round(lead + (n <= 1 ? 0 : (span * i) / (n - 1)));
};

const TRANS_FRAMES: Record<TransitionKind, number> = {whip: 9, slide: 13, wipe: 14, flash: 10, zoom: 12, iris: 15, push: 11, blinds: 16};

export function plan(props: NorsProps, look: Look): {scenes: Planned[]; cues: Cue[]} {
	const R = (k: string) => random(`${props.seed}:plan:${k}`);
	const input = props.scenes.map((s) => ({...s, step: normalizeStep(s.step)}));
	props = {...props, scenes: input};
	const n = props.scenes.length;
	const kinds = props.scenes.map((s) => kindOf(s.step, Boolean(s.footage)));
	const leakAt = new Set<number>();
	if (look.leaks && props.lightLeaks !== false && n >= 6) {
		// only between two scenes with footage, where a light leak looks like a real camera moment
		const cand = kinds.map((k, i) => (i > 0 && k === 'media' && kinds[i - 1] === 'media' ? i : -1)).filter((i) => i > 1);
		if (cand.length) leakAt.add(cand[Math.floor(R('leak') * cand.length)]);
	}
	let prevT: TransitionKind | undefined;
	let calm = Math.floor(R('calm') * look.transitions.length);
	const scenes: Planned[] = props.scenes.map((s, i) => {
		const kind = kinds[i];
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
				// going into a number, a quiz, a before/after or a chart: an impact transition; otherwise the family's calm set
				const nk = kinds[i + 1];
				const impactful = nk === 'stat' || nk === 'quiz' || nk === 'split' || nk === 'bars';
				const set = impactful ? look.impact : look.transitions;
				let t: TransitionKind;
				if (impactful) t = set[Math.floor(R('t' + i) * set.length)];
				else {
					t = set[calm % set.length];
					calm++;
				}
				if (t === prevT) t = set[(set.indexOf(t) + 1) % set.length];
				prevT = t;
				const frames = Math.max(4, Math.min(TRANS_FRAMES[t] + (look.motion === 'smooth' ? 3 : 0), room));
				after = {kind: t, frames, dir: R('d' + i) < 0.5 ? 1 : -1};
				seqDur = gap + frames;
			}
		}
		return {...s, index: i, kind, seqDur, after, variant: Math.floor(R('v' + i) * 6), hook: i === 0, last: i === n - 1};
	});
	// never the same layout twice in a row
	for (let i = 1; i < scenes.length; i++) {
		if (scenes[i].kind === scenes[i - 1].kind && scenes[i].variant % 2 === scenes[i - 1].variant % 2) scenes[i].variant = (scenes[i].variant + 1) % 6;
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

/** Rows of a `steps` scene, from whichever legacy field the writer used. */
export type Row = {title: string; sub?: string; value?: string; bad?: boolean};
export function stepRows(step: Step): {mode: 'flow' | 'list' | 'table'; title: string; rows: Row[]} {
	const st = step as Record<string, any>;
	const s = (v: unknown, n = 60) => String(v ?? '').slice(0, n);
	if (st.flow) return {mode: 'flow', title: s(st.flow.title, 40), rows: (st.flow.steps ?? []).slice(0, 4).map((x: any) => ({title: s(x.text ?? x, 40), bad: Boolean(x.bad)}))};
	if (st.notebook) return {mode: 'table', title: s(st.notebook.title, 40), rows: (st.notebook.rows ?? []).slice(0, 5).map((r: any) => ({title: s(r.task, 40), value: s(r.value, 14)}))};
	if (st.schematic) {
		const nodes: any[] = st.schematic.nodes ?? [];
		const links: any[] = st.schematic.links ?? [];
		const order: any[] = [];
		const seen = new Set<string>();
		const add = (id: string) => {
			const nd = nodes.find((x) => x.id === id);
			if (nd && !seen.has(id)) {
				seen.add(id);
				order.push(nd);
			}
		};
		links.forEach((l) => {
			add(l.from);
			add(l.to);
		});
		nodes.forEach((x) => add(x.id));
		return {mode: 'flow', title: s(st.schematic.title, 40), rows: order.slice(0, 4).map((x) => ({title: s(x.label, 30), sub: x.sub ? s(x.sub, 36) : undefined, bad: Boolean(x.bad)}))};
	}
	if (st.hourglass) return {mode: 'list', title: s(st.hourglass.label, 40), rows: (st.hourglass.items ?? []).slice(0, 3).map((x: any) => ({title: s(x, 40)}))};
	const u = st.uicard ?? {};
	const rows = (u.rows ?? (st.list?.items ?? []).map((t: unknown) => ({title: String(t)}))).slice(0, 4).map((r: any) => ({title: s(r.title ?? r, 40), sub: r.sub ? s(r.sub, 44) : undefined}));
	return {mode: 'list', title: s(u.title ?? st.list?.title, 40), rows};
}

export function itemsCount(s: Planned | (SceneInput & {kind: Kind})): number {
	const st = s.step as Record<string, any>;
	switch (s.kind) {
		case 'steps':
			return stepRows(s.step).rows.length;
		case 'bars':
			return Math.min(4, (st.compare?.items ?? st.bars?.items ?? []).length);
		default:
			return 0;
	}
}
