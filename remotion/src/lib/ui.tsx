// Shared building blocks of the visual system: safe area, text fitting, kinetic headline
// (words land on the frame they are spoken), family backdrops, frames, media with camera
// motion, grade, ticker, grain. Everything reads the Look, so each style family has its own
// character rather than one template with different colours.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise2D, noise3D} from '@remotion/noise';
import {measureText} from '@remotion/layout-utils';
import {FONTS, family, type FontKey} from './fonts';
import {alpha, mix, onColor, type Look} from './look';
import type {Footage, Word} from '../types';

// 1080x1920. Shorts UI: nothing important in the top 250 px, the bottom 380 px, or the right rail.
export const W = 1080;
export const H = 1920;
export const SAFE_TOP = 250;
export const SAFE_BOTTOM = H - 380; // 1540
export const CONTENT = {top: 320, bottom: 1200, left: 84, right: 980};
export const CONTENT_W = CONTENT.right - CONTENT.left; // 896
export const CONTENT_H = CONTENT.bottom - CONTENT.top;

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const ease = (t: number) => 1 - (1 - t) ** 4; // out-quart
export const easeIO = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
export const ramp = (frame: number, a: number, b: number) => interpolate(frame, [a, b], [0, 1], {...clamp, easing: ease});

/** Spring entrance 0..1 starting at `delay` frames. */
export const useIn = (delay = 0, look?: Look, stiffness?: number) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const snappy = look ? look.motion === 'snappy' : true;
	return spring({frame: frame - delay, fps, config: snappy ? {damping: 14, stiffness: stiffness ?? 190, mass: 0.6} : {damping: 22, stiffness: stiffness ?? 110, mass: 0.9}});
};

export const isImage = (src: string) => /\.(jpe?g|png|webp)$/i.test(src);

// ───────────────────────── text fitting ─────────────────────────

export function textW(text: string, font: FontKey, size: number, caps: boolean): number {
	const t = caps ? text.toUpperCase() : text;
	const est = t.length * FONTS[font].width * size;
	if (typeof document === 'undefined') return est;
	const fam = family(font);
	const name = fam.split(',')[0].replace(/['"]/g, '');
	try {
		if (!document.fonts.check(`${FONTS[font].weight} 100px "${name}"`, t)) return est;
		const m = measureText({text: t, fontFamily: fam, fontSize: 100, fontWeight: String(FONTS[font].weight), letterSpacing: '0px'});
		return m.width > 0 ? (m.width * size) / 100 : est;
	} catch {
		return est;
	}
}

/** Largest size at which one run of text fits a width (used for single-line labels). */
export function fitSize(text: string, width: number, font: FontKey, max: number, min = 40, caps = false): number {
	const w100 = textW(text, font, 100, caps);
	return Math.max(min, Math.min(max, Math.floor((width / Math.max(1, w100)) * 100)));
}

export const GAP = 0.28; // word gap in em

/** Split words into balanced lines (never one orphan word on the last line). */
export function breakLines(words: string[], size: number, font: FontKey, caps: boolean, maxW: number): {lines: number[][]; widest: number} {
	const ws = words.map((w) => textW(w, font, size, caps));
	const gap = size * GAP;
	const total = ws.reduce((a, b) => a + b, 0) + gap * Math.max(0, words.length - 1);
	const L = Math.max(1, Math.ceil(total / maxW));
	const target = total / L;
	const lines: number[][] = [];
	let cur: number[] = [];
	let curW = 0;
	ws.forEach((w, i) => {
		const add = (cur.length ? gap : 0) + w;
		if (cur.length && (curW + add > maxW || (lines.length < L - 1 && curW + add / 2 > target))) {
			lines.push(cur);
			cur = [];
			curW = 0;
		}
		curW += (cur.length ? gap : 0) + w;
		cur.push(i);
	});
	if (cur.length) lines.push(cur);
	const widest = Math.max(...lines.map((l) => l.reduce((a, i) => a + ws[i], 0) + gap * (l.length - 1)), 0);
	return {lines, widest};
}

/** Largest size (between min and max) at which the words fit in maxW x maxH. */
export function fitBlock(words: string[], font: FontKey, caps: boolean, maxW: number, maxH: number, max: number, min: number, lh = 1.04) {
	let size = max;
	for (let i = 0; i < 40; i++) {
		const r = breakLines(words, size, font, caps, maxW);
		if (r.widest <= maxW + 1 && r.lines.length * size * lh <= maxH) return {size, ...r};
		size = Math.floor(size * 0.94);
		if (size <= min) break;
	}
	const r = breakLines(words, min, font, caps, maxW);
	return {size: min, ...r};
}

export const norm = (w: string) => w.toLowerCase().replace(/[^0-9a-z%]/g, '');
export const isEm = (word: string, em: string[]) => em.some((e) => e && (norm(e) === norm(word) || norm(e).split(' ').includes(norm(word))));

/**
 * Frame (relative to the scene) at which each headline word should land: the frame the same
 * word is spoken, so the picture follows the voice. Words the narration did not say are spread
 * between their neighbours.
 */
export function wordTimes(words: string[], spoken: Word[], sceneFrom: number, dur: number, lead = 3): number[] {
	const out: (number | undefined)[] = [];
	let cur = 0;
	words.forEach((w) => {
		const n = norm(w);
		let hit = -1;
		for (let j = cur; j < spoken.length; j++) {
			const sn = norm(spoken[j].w);
			if (n && sn && (sn === n || (n.length >= 4 && sn.slice(0, 4) === n.slice(0, 4)))) {
				hit = j;
				break;
			}
		}
		if (hit >= 0) {
			out.push(Math.max(0, spoken[hit].f - sceneFrom - lead));
			cur = hit + 1;
		} else out.push(undefined);
	});
	const res: number[] = [];
	for (let i = 0; i < out.length; i++) {
		if (out[i] !== undefined) {
			res.push(out[i]!);
			continue;
		}
		let a = i - 1;
		while (a >= 0 && out[a] === undefined) a--;
		let b = i + 1;
		while (b < out.length && out[b] === undefined) b++;
		const ta = a >= 0 ? res[a] : 2;
		const tb = b < out.length ? out[b]! : Math.min(dur * 0.55, ta + 12 * (b - a));
		res.push(Math.round(ta + ((tb - ta) * (i - a)) / (b - a)));
	}
	// keep it monotonic, and everything visible before the scene is half over
	for (let i = 1; i < res.length; i++) res[i] = Math.max(res[i], res[i - 1]);
	const cap = Math.max(8, dur * 0.6);
	return res.map((t) => Math.min(t, cap));
}

// ───────────────────────── kinetic headline ─────────────────────────

export type HeadProps = {
	text: string;
	em?: string[];
	look: Look;
	times: number[];
	maxW?: number;
	maxH: number;
	max: number;
	min?: number;
	align?: 'left' | 'center';
	color?: string;
	onMedia?: boolean;
	lh?: number;
};

export const Headline: React.FC<HeadProps> = ({text, em = [], look, times, maxW = CONTENT_W, maxH, max, min = 56, align = 'left', color, onMedia, lh = 1.04}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const fam = look.family;
	const caps = FONTS[look.display].caps;
	const words = text.split(/\s+/).filter(Boolean);
	const {size, lines} = fitBlock(words, look.display, caps, maxW, maxH, max, min, lh);
	const ink = color ?? look.ink;
	const shadow = onMedia ? `0 ${size * 0.03}px ${size * 0.2}px rgba(0,0,0,0.55), 0 2px 3px rgba(0,0,0,0.35)` : undefined;
	return (
		<div style={{width: maxW, display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: size, lineHeight: lh, color: ink, textTransform: caps ? 'uppercase' : 'none', letterSpacing: caps ? '0.01em' : '-0.025em', textShadow: shadow}}>
			{lines.map((line, li) => (
				<div key={li} style={{display: 'flex', columnGap: size * GAP, whiteSpace: 'nowrap'}}>
					{line.map((wi) => {
						const w = words[wi];
						const t = times[wi] ?? 4 + wi * 5;
						const p = spring({frame: frame - t, fps, config: fam === 'brutal' ? {damping: 12, stiffness: 260, mass: 0.5} : fam === 'night' ? {damping: 20, stiffness: 120, mass: 0.8} : {damping: 17, stiffness: 170, mass: 0.7}});
						const hot = isEm(w, em);
						const sweep = ramp(frame, t + 4, t + 14);
						let style: React.CSSProperties = {};
						let wrap: React.CSSProperties = {};
						if (fam === 'poster') {
							wrap = {overflow: 'hidden', paddingBottom: size * 0.1, marginBottom: -size * 0.1, paddingTop: size * 0.06, marginTop: -size * 0.06};
							style = {transform: `translateY(${(1 - p) * 112}%) rotate(${(1 - p) * 5}deg)`, transformOrigin: 'left bottom'};
						} else if (fam === 'night') {
							style = {opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 46}px) scale(${0.94 + 0.06 * p})`, filter: `blur(${(1 - p) * 14}px)`};
						} else if (fam === 'brutal') {
							style = {opacity: Math.min(1, p * 4), transform: `scale(${1.7 - 0.7 * p}) rotate(${(1 - p) * (wi % 2 ? 7 : -7)}deg)`};
						} else {
							style = {opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * -56}px)`};
						}
						return (
							<span key={wi} style={{display: 'inline-block', ...wrap}}>
								<span style={{display: 'inline-block', position: 'relative', ...style}}>
									{hot && fam === 'poster' ? <span style={{position: 'absolute', left: -size * 0.1, right: -size * 0.1, top: '14%', bottom: '4%', background: look.accent, transformOrigin: 'left center', transform: `scaleX(${sweep}) skewX(-5deg)`, zIndex: 0}} /> : null}
									{hot && fam === 'brutal' ? <span style={{position: 'absolute', left: -size * 0.12, right: -size * 0.12, top: '6%', bottom: '2%', background: look.accent, transform: `rotate(-2deg) scaleY(${Math.min(1, p * 2)})`, zIndex: 0, boxShadow: `${size * 0.06}px ${size * 0.06}px 0 #0A0A0A`}} /> : null}
									<span
										style={{
											position: 'relative',
											zIndex: 1,
											color: hot ? (fam === 'poster' || fam === 'brutal' ? onColor(look.accent) : look.accent) : undefined,
											textShadow: hot && fam === 'night' ? `0 0 ${size * 0.35}px ${alpha(look.accent, 0.7)}` : hot ? 'none' : undefined,
										}}
									>
										{w}
									</span>
									{hot && fam === 'doc' ? <span style={{position: 'absolute', left: 0, bottom: size * 0.02, height: Math.max(5, size * 0.055), width: `${sweep * 100}%`, background: look.accent}} /> : null}
								</span>
							</span>
						);
					})}
				</div>
			))}
		</div>
	);
};

/** Small kicker line (family styled) used above headlines. */
export const Kicker: React.FC<{text: string; look: Look; delay?: number; color?: string}> = ({text, look, delay = 0, color}) => {
	const p = useIn(delay, look);
	const c = color ?? (look.family === 'brutal' ? look.ink : look.accentInk);
	return (
		<div style={{display: 'inline-flex', alignItems: 'center', gap: 16, fontFamily: family(look.body), fontWeight: 800, fontSize: 34, letterSpacing: '0.18em', textTransform: 'uppercase', color: c, opacity: p, transform: `translateX(${(1 - p) * -30}px)`}}>
			<span style={{width: 56 * p, height: look.family === 'poster' ? 6 : 4, background: c}} />
			{text}
		</div>
	);
};

// ───────────────────────── backdrops (when a scene has no footage) ─────────────────────────

export const Art: React.FC<{look: Look; t: number; seed: string; index: number}> = ({look, t, seed, index}) => {
	const v = index % 3;
	const n = (k: number, amp = 140) => noise2D(seed + k, t / 260, k) * amp;
	if (look.family === 'poster') {
		const dots = alpha(look.ink, 0.22);
		return (
			<AbsoluteFill style={{background: `linear-gradient(175deg, ${look.bg} 0%, ${look.bg2} 100%)`, overflow: 'hidden'}}>
				<div style={{position: 'absolute', width: 980, height: 980, borderRadius: '50%', background: alpha(look.accent2, 0.2), left: v === 0 ? -380 + n(1, 60) : v === 1 ? 520 : 140, top: v === 2 ? 1180 + n(2, 60) : v === 1 ? 160 : 940, transform: `scale(${1 + Math.sin(t / 90) * 0.04})`}} />
				<div style={{position: 'absolute', width: 520, height: 520, right: v === 1 ? 'auto' : -90, left: v === 1 ? -120 : 'auto', top: v === 0 ? 240 : 1040, backgroundImage: `radial-gradient(${dots} 3.2px, transparent 3.6px)`, backgroundSize: '26px 26px', transform: `translate(${(t * 0.25) % 26}px, ${(t * 0.15) % 26}px)`, maskImage: 'radial-gradient(circle, black 30%, transparent 72%)'}} />
				<div style={{position: 'absolute', left: 60, right: 60, top: 262, height: 6, background: look.ink}} />
				<div style={{position: 'absolute', left: 60, right: 60, top: 280, height: 2, background: look.ink}} />
			</AbsoluteFill>
		);
	}
	if (look.family === 'night') {
		const cols = [look.accent, look.accent2];
		return (
			<AbsoluteFill style={{background: look.bg, overflow: 'hidden'}}>
				<div style={{position: 'absolute', width: 1500, height: 1500, left: -420 + n(1), top: -300 + n(2), borderRadius: '50%', background: `radial-gradient(circle, ${alpha(look.accent, 0.34)} 0%, transparent 62%)`}} />
				<div style={{position: 'absolute', width: 1400, height: 1400, left: 200 + n(3), top: 760 + n(4), borderRadius: '50%', background: `radial-gradient(circle, ${alpha(look.accent2, 0.26)} 0%, transparent 60%)`}} />
				<div style={{position: 'absolute', left: -300, right: -300, bottom: -100, height: 900, backgroundImage: `linear-gradient(${alpha(look.ink, 0.12)} 2px, transparent 2px), linear-gradient(90deg, ${alpha(look.ink, 0.12)} 2px, transparent 2px)`, backgroundSize: '110px 110px', backgroundPosition: `0 ${(t * 1.4) % 110}px`, transform: 'perspective(700px) rotateX(62deg)', transformOrigin: '50% 100%', maskImage: 'linear-gradient(to top, black 10%, transparent 80%)'}} />
				{Array.from({length: 14}, (_, i) => {
					const x = random(seed + 'bx' + i) * W;
					const y = ((random(seed + 'by' + i) * H - t * (0.25 + random(seed + 'bs' + i) * 0.5)) % H + H) % H;
					const r = 6 + random(seed + 'br' + i) * 22;
					return <div key={i} style={{position: 'absolute', left: x, top: y, width: r, height: r, borderRadius: '50%', background: alpha(cols[i % 2], 0.45), filter: `blur(${r > 16 ? 3 : 0}px)`}} />;
				})}
			</AbsoluteFill>
		);
	}
	if (look.family === 'brutal') {
		// decoration lives in the top and bottom margins only, never behind the content
		const rot = v === 0 ? -4 : v === 1 ? 3 : -2;
		const side = index % 2 === 0;
		return (
			<AbsoluteFill style={{background: look.bg, overflow: 'hidden'}}>
				<div style={{position: 'absolute', left: -200, right: -200, top: 74 + v * 14, height: 120, background: '#0A0A0A', transform: `rotate(${rot}deg) translateX(${Math.sin(t / 70) * 30}px)`}} />
				<div style={{position: 'absolute', width: 640, height: 640, borderRadius: '50%', border: '12px solid #0A0A0A', background: look.accent, left: side ? 'auto' : -200, right: side ? -200 : 'auto', top: 1440, transform: `rotate(${t * 0.6}deg) scale(${1 + Math.sin(t / 50) * 0.03})`}}>
					<div style={{position: 'absolute', inset: 80, borderRadius: '50%', border: '10px solid #0A0A0A'}} />
				</div>
				<div style={{position: 'absolute', left: side ? 40 : 'auto', right: side ? 'auto' : 40, top: 1600, width: 360, height: 100, backgroundImage: 'repeating-linear-gradient(45deg, #0A0A0A 0 14px, transparent 14px 28px)'}} />
			</AbsoluteFill>
		);
	}
	// doc
	return (
		<AbsoluteFill style={{background: `linear-gradient(${160 + v * 10}deg, ${look.bg2} 0%, ${look.bg} 70%)`, overflow: 'hidden'}}>
			<div style={{position: 'absolute', top: -300, bottom: -300, width: 420, left: ((t * 2.2 + index * 300) % 1700) - 420, background: `linear-gradient(90deg, transparent, ${alpha(look.accent2, 0.1)}, transparent)`, transform: 'rotate(14deg)'}} />
			{[0, 1, 2].map((k) => (
				<div key={k} style={{position: 'absolute', left: 0, right: 0, top: 360 + k * 380, height: 1, background: alpha(look.ink, 0.1)}} />
			))}
			<CropMarks look={look} />
		</AbsoluteFill>
	);
};

/** Viewfinder corner ticks (documentary family). */
export const CropMarks: React.FC<{look: Look; inset?: number}> = ({look, inset = 56}) => {
	const c = alpha(look.ink, 0.55);
	const tick = (st: React.CSSProperties) => <div style={{position: 'absolute', width: 54, height: 54, ...st}} />;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{tick({left: inset, top: 306, borderLeft: `3px solid ${c}`, borderTop: `3px solid ${c}`})}
			{tick({right: inset, top: 306, borderRight: `3px solid ${c}`, borderTop: `3px solid ${c}`})}
			{tick({left: inset, top: 1160, borderLeft: `3px solid ${c}`, borderBottom: `3px solid ${c}`})}
			{tick({right: inset, top: 1160, borderRight: `3px solid ${c}`, borderBottom: `3px solid ${c}`})}
		</AbsoluteFill>
	);
};

// ───────────────────────── frames, media, grade ─────────────────────────

/** A framed surface: border, shadow and corners are the family's own. */
export const Frame: React.FC<{look: Look; style?: React.CSSProperties; children?: React.ReactNode; fill?: string; tape?: boolean}> = ({look, style, children, fill, tape}) => {
	const f = look.family;
	const base: React.CSSProperties = {position: 'relative', background: fill ?? look.card, color: look.cardInk, borderRadius: look.radius};
	if (f === 'poster') Object.assign(base, {border: `${look.border}px solid ${look.line}`, boxShadow: `14px 14px 0 ${look.line}`});
	else if (f === 'night') Object.assign(base, {border: `${look.border}px solid ${look.line}`, boxShadow: `0 0 90px ${alpha(look.accent, 0.3)}, 0 40px 90px rgba(0,0,0,0.5)`, backdropFilter: 'blur(14px)'});
	else if (f === 'brutal') Object.assign(base, {border: `${look.border}px solid #0A0A0A`, boxShadow: '18px 18px 0 #0A0A0A'});
	else Object.assign(base, {border: `1px solid ${look.line}`, boxShadow: '0 30px 80px rgba(0,0,0,0.45)'});
	return (
		<div style={{...base, ...style}}>
			{children}
			{tape && f === 'poster' ? (
				<>
					<div style={{position: 'absolute', top: -26, left: 40, width: 150, height: 46, background: alpha(look.accent, 0.78), transform: 'rotate(-5deg)'}} />
					<div style={{position: 'absolute', top: -22, right: 50, width: 120, height: 42, background: alpha(look.accent, 0.78), transform: 'rotate(6deg)'}} />
				</>
			) : null}
		</div>
	);
};

/** Footage or photo with its own camera move (push, drift, pull-back), never a still. */
export const Media: React.FC<{f: Footage; dur: number; variant: number; hook?: boolean; style?: React.CSSProperties; strength?: number}> = ({f, dur, variant, hook, style, strength = 1}) => {
	const frame = useCurrentFrame();
	const img = f.kind === 'image' || isImage(f.src);
	const k = img ? 1 : 0.55;
	const t = interpolate(frame, [0, Math.max(1, dur)], [0, 1], clamp);
	const mode = (variant + (hook ? 1 : 0)) % 4; // push in, drift left, pull back, drift right
	const z0 = mode === 2 ? 1 + 0.16 * k * strength : 1.02;
	const z1 = mode === 2 ? 1.02 : 1.02 + 0.15 * k * strength;
	const z = z0 + (z1 - z0) * t;
	const px = (mode === 1 ? -1 : mode === 3 ? 1 : 0) * (t - 0.5) * 70 * k * strength;
	const py = (mode === 0 ? -1 : 0) * (t - 0.5) * 40 * k * strength;
	const common: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', transform: `translate(${px}px, ${py}px) scale(${z})`, ...style};
	return img ? <Img src={staticFile(f.src)} style={{...common, objectPosition: '50% 38%'}} /> : <OffthreadVideo src={staticFile(f.src)} muted style={common} />;
};

/** Family colour grade and readability scrims over footage. `top`/`bottom` say where text sits. */
export const Grade: React.FC<{look: Look; top?: number; bottom?: number}> = ({look, top = 0.45, bottom = 0.55}) => {
	const f = look.family;
	const scrimC = f === 'poster' ? look.ink : f === 'brutal' ? '#000000' : look.bg;
	return (
		<>
			{f === 'night' ? <AbsoluteFill style={{background: `linear-gradient(135deg, ${alpha(look.accent, 0.22)}, ${alpha(look.accent2, 0.12)})`, mixBlendMode: 'color'}} /> : null}
			{f === 'doc' ? <AbsoluteFill style={{background: alpha(look.bg2, 0.35), mixBlendMode: 'multiply'}} /> : null}
			{f === 'poster' ? <AbsoluteFill style={{background: alpha('#F2D9A8', 0.16), mixBlendMode: 'multiply'}} /> : null}
			<AbsoluteFill style={{background: `linear-gradient(180deg, ${alpha(scrimC, top)} 0%, ${alpha(scrimC, 0)} 34%, ${alpha(scrimC, 0)} 52%, ${alpha(scrimC, bottom)} 100%)`}} />
		</>
	);
};

/** Scrolling strip of repeated text (brutal family). */
export const Ticker: React.FC<{text: string; look: Look; y: number; rot?: number; bg?: string; fg?: string; size?: number; dir?: number}> = ({text, look, y, rot = -3, bg, fg, size = 74, dir = 1}) => {
	const frame = useCurrentFrame();
	const bgc = bg ?? '#0A0A0A';
	const unit = `${text.toUpperCase()}   ✱   `;
	const wU = textW(unit, look.display, size, true);
	const reps = Math.ceil((W + 600) / Math.max(200, wU)) + 2;
	const x = -((frame * 7 * dir) % wU);
	return (
		<div style={{position: 'absolute', left: -200, right: -200, top: y, height: size * 1.5, background: bgc, transform: `rotate(${rot}deg)`, overflow: 'hidden', display: 'flex', alignItems: 'center'}}>
			<div style={{whiteSpace: 'nowrap', transform: `translateX(${x + 200}px)`, fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: size, color: fg ?? look.bg, letterSpacing: '0.02em'}}>{unit.repeat(reps)}</div>
		</div>
	);
};

/** Film grain + vignette on top of everything (adapted from reactvideoeditor "noise-grain", MIT). */
export const Grain: React.FC<{amount: number; dark: boolean}> = ({amount, dark}) => {
	const frame = useCurrentFrame();
	const seed = Math.floor(frame / 2) % 24;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: amount, mixBlendMode: dark ? 'screen' : 'multiply'}}>
				<filter id={`g${seed}`}>
					<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" />
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="100%" height="100%" filter={`url(#g${seed})`} />
			</svg>
			{dark ? <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.32) 100%)'}} /> : null}
		</AbsoluteFill>
	);
};

export {mix, alpha, onColor};

// ───────────────────────── icons ─────────────────────────
// Simple line icons drawn for NORS (24x24 grid, stroke).
const ICONS: Record<string, string> = {
	bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
	battery: 'M3 7h15v10H3zM18 10h3v4h-3M6 10v4M9 10v4',
	sun: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
	bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
	water: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
	fire: 'M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-2 4-3 5-1-1-1-2-1-4-3 2-6 5-6 9a7 7 0 0 0 7 7z',
	phone: 'M7 2h10v20H7zM11 18h2',
	laptop: 'M4 5h16v10H4zM2 19h20',
	server: 'M4 4h16v6H4zM4 14h16v6H4zM7 7h.01M7 17h.01',
	cloud: 'M7 18a5 5 0 0 1-.7-9.95A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
	wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
	house: 'M3 11 12 3l9 8M5 9.5V21h14V9.5M10 21v-6h4v6',
	factory: 'M2 21V10l6 4V10l6 4V6h4l2 15zM6 18h2M11 18h2',
	car: 'M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2M7 15.5h.01M17 15.5h.01',
	plane: 'M10 21l2-7-8-3 1-2 8 1 4-7h2l-2 8 6 2v2l-6-1-3 7z',
	rocket: 'M12 2c4 3 5 8 4 12l-4 3-4-3c-1-4 0-9 4-12zM8 14l-3 3 1 4 3-2M16 14l3 3-1 4-3-2M12 8h.01',
	person: 'M12 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c1-4 4-6 8-6s7 2 8 6',
	warning: 'M12 3 2 21h20zM12 10v5M12 18h.01',
	gear: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 1v4M12 19v4M4.2 4.2 7 7M17 17l2.8 2.8M1 12h4M19 12h4M4.2 19.8 7 17M17 7l2.8-2.8',
	chip: 'M7 7h10v10H7zM10 10h4v4h-4M9 2v5M15 2v5M9 17v5M15 17v5M2 9h5M2 15h5M17 9h5M17 15h5',
	plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
	thermo: 'M10 14V4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0zM12 9v7',
	magnet: 'M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3zM5 7h4M15 7h4',
	globe: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12h20M12 2c3 3 4 6.5 4 10s-1 7-4 10c-3-3-4-6.5-4-10s1-7 4-10z',
	clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2',
	money: 'M2 6h20v12H2zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M6 9v.01M18 15v.01',
	chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
	brain: 'M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V3zM15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V3z',
	heart: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z',
	leaf: 'M5 21c0-9 6-15 16-16-1 10-7 16-16 16zM5 21l8-8',
	tower: 'M12 2 7 22M12 2l5 20M8.5 15h7M10 9h4M5 22h14',
	train: 'M6 3h12v13H6zM6 10h12M9 20l-2 2M15 20l2 2M9 13h.01M15 13h.01',
	satellite: 'M4 10l6-6 4 4-6 6zM14 14l6-6M13 17a4 4 0 0 0 4-4M13 21a8 8 0 0 0 8-8',
	check: 'M4 12l5 5L20 6',
	cross: 'M5 5l14 14M19 5 5 19',
};
const ALIAS: Record<string, string> = {
	motor: 'gear', engine: 'gear', wheel: 'gear', fan: 'gear', pump: 'water', line: 'tower', substation: 'factory', plant: 'factory', building: 'house', bridge: 'tower',
	resistor: 'chip', heat: 'thermo', switch: 'plug', breaker: 'bolt', antenna: 'satellite', sensor: 'chip', energy: 'bolt', electricity: 'bolt', listrik: 'bolt',
};

export const Icon: React.FC<{name?: string; size: number; color: string; stroke?: number; draw?: number}> = ({name, size, color, stroke = 1.8, draw = 1}) => {
	const key = name ? ICONS[name] ? name : ALIAS[name] : undefined;
	const d = key ? ICONS[key] : ICONS.bolt;
	return (
		<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
			<path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
		</svg>
	);
};

/** Pick an icon from words in a sentence (Indonesian + English). */
export function iconFor(text: string): string | undefined {
	const t = text.toLowerCase();
	const rules: [RegExp, string][] = [
		[/listrik|volt|energi|baterai|battery|power|setrum/, 'bolt'],
		[/matahari|surya|sun|panas bumi/, 'sun'],
		[/air|laut|sungai|hujan|ocean|water|samudra/, 'water'],
		[/api|panas|bakar|fire|lava|gunung/, 'fire'],
		[/hp|ponsel|smartphone|aplikasi|phone/, 'phone'],
		[/komputer|laptop|internet|digital/, 'laptop'],
		[/uang|rupiah|harga|biaya|gaji|money|dolar|bayar/, 'money'],
		[/otak|ingat|belajar|pikir|brain/, 'brain'],
		[/jantung|sehat|cinta|heart/, 'heart'],
		[/waktu|jam|detik|menit|tahun|clock/, 'clock'],
		[/dunia|negara|bumi|global|planet/, 'globe'],
		[/mobil|motor|kendaraan|jalan/, 'car'],
		[/pesawat|terbang|bandara/, 'plane'],
		[/roket|antariksa|luar angkasa|nasa/, 'rocket'],
		[/pohon|hutan|daun|tanaman/, 'leaf'],
		[/rumah|kota|gedung/, 'house'],
		[/pabrik|industri/, 'factory'],
		[/naik|turun|persen|%|data|grafik/, 'chart'],
		[/bahaya|awas|risiko|ancam/, 'warning'],
		[/orang|manusia|penduduk|warga/, 'person'],
	];
	for (const [re, icon] of rules) if (re.test(t)) return icon;
	return undefined;
}

/** Deterministic jitter for decorations. */
export const jitter = (seed: string, k: number, amp = 1) => (random(seed + ':' + k) - 0.5) * 2 * amp;
export {noise3D};
