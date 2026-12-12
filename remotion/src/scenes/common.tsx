import React from 'react';
import {AbsoluteFill, OffthreadVideo, interpolate, staticFile, useCurrentFrame} from 'remotion';
import type {Look} from '../lib/look';
import {alpha} from '../lib/look';
import type {Planned} from '../lib/plan';
import type {Step} from '../types';
import {Backdrop, CONTENT, clamp} from '../lib/ui';

export type SceneProps = {s: Planned; look: Look; seed: string};

const clean = (t: string) => t.replace(/[*_`#"“”]/g, '').replace(/\s+/g, ' ').trim();

/** The short on-screen line for a step and the words to emphasize. */
export function lineOf(step: Step, maxWords = 6): {text: string; em: string[]} {
	const st = step as Record<string, any>;
	if (st.headline?.text) return {text: clean(st.headline.text), em: (st.headline.em ?? []).map(String)};
	if (typeof st.caption === 'string' && st.caption.trim()) return {text: clean(st.caption), em: st.hl ? [String(st.hl)] : []};
	if (Array.isArray(st.kinetic?.lines) && st.kinetic.lines.length) return {text: clean(st.kinetic.lines.join(' ')), em: (st.kinetic.em ?? []).map(String)};
	if (st.image?.caption) return {text: clean(st.image.caption), em: []};
	const say = clean(String(st.say ?? ''));
	const first = say.split(/(?<=[.!?,;:])\s+/)[0] ?? say;
	const words = first.split(' ');
	const text = words.length <= maxWords ? first.replace(/[.,;:]$/, '') : words.slice(0, maxWords).join(' ') + '…';
	// emphasize a number if there is one, else the longest word
	const num = words.find((w) => /\d/.test(w));
	const longest = [...words].sort((a, b) => b.length - a.length)[0];
	return {text, em: [num ?? longest ?? ''].filter(Boolean)};
}

/** Scene frame: designed background (continuous motion) + optional dimmed footage under graphics. */
export const Stage: React.FC<{s: Planned; look: Look; seed: string; children: React.ReactNode; shade?: number}> = ({s, look, seed, children, shade}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			<Backdrop look={look} t={s.from + frame} seed={seed + ':' + (s.index % 3)} shade={shade ?? (s.index % 2 ? 0.55 : 0)} />
			{s.footage && s.kind !== 'footage' ? <DimFootage s={s} look={look} /> : null}
			{/* slow camera push on every designed scene, so nothing sits perfectly still */}
			<AbsoluteFill style={{transform: `scale(${interpolate(frame, [0, s.seqDur], [1, 1.035], clamp)})`, transformOrigin: `50% ${s.index % 2 ? 40 : 55}%`}}>{children}</AbsoluteFill>
		</AbsoluteFill>
	);
};

const DimFootage: React.FC<{s: Planned; look: Look}> = ({s, look}) => {
	const frame = useCurrentFrame();
	const z = interpolate(frame, [0, s.seqDur], [1.04, 1.12], clamp);
	return (
		<AbsoluteFill>
			<OffthreadVideo src={staticFile(s.footage!.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`, opacity: 0.35}} />
			<AbsoluteFill style={{background: alpha(look.bg, 0.55)}} />
		</AbsoluteFill>
	);
};

/** Content box above the caption band. */
export const Content: React.FC<{children: React.ReactNode; justify?: 'center' | 'flex-start' | 'flex-end'; align?: 'center' | 'flex-start'; style?: React.CSSProperties}> = ({children, justify = 'center', align = 'center', style}) => (
	<div
		style={{
			position: 'absolute',
			left: CONTENT.left,
			right: 1080 - CONTENT.right,
			top: CONTENT.top,
			height: CONTENT.bottom - CONTENT.top,
			display: 'flex',
			flexDirection: 'column',
			justifyContent: justify,
			alignItems: align,
			...style,
		}}
	>
		{children}
	</div>
);

/** Hook (first scene) plays faster and lands with a punch-in. */
export const useHook = (s: Planned) => {
	const frame = useCurrentFrame();
	const hook = s.index === 0;
	const punch = hook ? interpolate(frame, [0, 10], [1.18, 1], {...clamp, easing: (t) => 1 - (1 - t) ** 3}) : 1;
	return {hook, d: (n: number) => (hook ? Math.round(n * 0.4) : n), punch};
};

/** Map NORS storyboard colors (green ok / red problem / yellow number) to the video's palette. */
export const colorOf = (c: unknown, look: Look, i: number, bad?: boolean) => {
	if (bad) return look.danger;
	const v = String(c ?? '').toLowerCase();
	if (v.includes('ff8a80') || v.includes('red')) return look.danger;
	if (v.includes('8fe3b0') || v.includes('green')) return look.accent;
	if (v.includes('ffd43b') || v.includes('yellow')) return look.accent2;
	return [look.accent, look.accent2, look.ink][i % 3];
};
