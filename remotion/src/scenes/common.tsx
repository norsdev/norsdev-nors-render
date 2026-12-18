import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import type {Look} from '../lib/look';
import {alpha} from '../lib/look';
import type {Planned} from '../lib/plan';
import type {Step} from '../types';
import {Art, CONTENT, clamp, wordTimes} from '../lib/ui';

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
	const num = words.find((w) => /\d/.test(w));
	const longest = [...words].sort((a, b) => b.length - a.length)[0];
	return {text, em: [num ?? longest ?? ''].filter(Boolean)};
}

/** Headline text, emphasis and the frame each word lands on (the frame it is spoken). */
export function useLine(s: Planned, maxWords = 6) {
	const {text, em} = lineOf(s.step, maxWords);
	const words = text.split(/\s+/).filter(Boolean);
	let times = wordTimes(words, s.words, s.from, s.dur, 2);
	if (s.hook) times = times.map((t, i) => Math.min(t, 3 + i * 4)); // the hook is fully on screen within a second
	return {text, em, times};
}

export const imageData = (step: Step): string[] => {
	const d = (step as Record<string, any>).image?.data;
	return (Array.isArray(d) ? d : []).map((x) => String(x).slice(0, 26)).slice(0, 3);
};

/** Full-frame wrapper: background, a slow camera push on everything, a hard punch-in and flash on the hook. */
export const Shell: React.FC<{s: Planned; look: Look; seed: string; art?: boolean; children: React.ReactNode}> = ({s, look, seed, art = true, children}) => {
	const frame = useCurrentFrame();
	const push = interpolate(frame, [0, s.seqDur], [1, s.hook ? 1.06 : 1.03], clamp);
	const punch = s.hook ? interpolate(frame, [0, 9], [1.16, 1], {...clamp, easing: (t) => 1 - (1 - t) ** 3}) : 1;
	const flash = s.hook ? interpolate(frame, [0, 7], [0.85, 0], clamp) : 0;
	return (
		<AbsoluteFill style={{overflow: 'hidden', background: look.bg}}>
			{art ? <Art look={look} t={s.from + frame} seed={seed + ':' + (s.index % 3)} index={s.index} /> : null}
			<AbsoluteFill style={{transform: `scale(${push * punch})`, transformOrigin: `50% ${s.index % 2 ? 42 : 56}%`}}>{children}</AbsoluteFill>
			{flash > 0 ? <AbsoluteFill style={{background: look.family === 'brutal' ? '#FFFFFF' : alpha(look.family === 'poster' ? look.bg : look.accent, 1), opacity: flash}} /> : null}
		</AbsoluteFill>
	);
};

/** Absolute box inside the safe content area. */
export const Box: React.FC<{top?: number; bottom?: number; left?: number; right?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({top = CONTENT.top, bottom = CONTENT.bottom, left = CONTENT.left, right = CONTENT.right, children, style}) => (
	<div style={{position: 'absolute', left, top, width: right - left, height: bottom - top, display: 'flex', flexDirection: 'column', ...style}}>{children}</div>
);

/** Map NORS storyboard colours (green ok / red problem / yellow number) to the video's palette. */
export const colorOf = (c: unknown, look: Look, i: number, bad?: boolean) => {
	if (bad) return look.danger;
	const v = String(c ?? '').toLowerCase();
	if (v.includes('ff8a80') || v.includes('red')) return look.danger;
	if (v.includes('8fe3b0') || v.includes('green')) return look.family === 'brutal' ? look.accent : look.good;
	if (v.includes('ffd43b') || v.includes('yellow')) return look.accent2;
	return look.family === 'brutal' ? [look.accent, '#FFFFFF', '#0A0A0A'][i % 3] : [look.accent, look.accent2, look.ink][i % 3];
};
