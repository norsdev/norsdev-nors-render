// Cartoon effects: pop burst, sparkle, speed lines, speech bubble.
import React from 'react';
import {spring, useVideoConfig} from 'remotion';
import {INK, C, wobble, lerp} from './theme';
import {family} from '../lib/fonts';
import {textW} from '../lib/ui';

/** Comic "pop": a ring and radiating strokes that expand and fade over ~14 frames. `t` = frames since the event. */
export const Burst: React.FC<{t: number; size?: number; color?: string; n?: number}> = ({t, size = 260, color = C.sun, n = 10}) => {
	if (t < 0 || t > 16) return null;
	const k = t / 16;
	const r1 = size * (0.25 + k * 0.5);
	const r2 = size * (0.45 + k * 0.62);
	return (
		<svg width={size * 2} height={size * 2} viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`} style={{position: 'absolute', left: -size, top: -size, overflow: 'visible'}}>
			<circle r={r1} fill="none" stroke={color} strokeWidth={Math.max(2, 16 * (1 - k))} opacity={1 - k * 0.6} />
			{[...Array(n)].map((_, i) => {
				const a = (i / n) * Math.PI * 2 + 0.2;
				return <line key={i} x1={Math.cos(a) * r1 * 1.1} y1={Math.sin(a) * r1 * 1.1} x2={Math.cos(a) * r2} y2={Math.sin(a) * r2} stroke={INK} strokeWidth={Math.max(2, 9 * (1 - k))} strokeLinecap="round" opacity={1 - k} />;
			})}
		</svg>
	);
};

/** Four-point twinkle star. */
export const Sparkle: React.FC<{x: number; y: number; size: number; t: number; phase?: number; color?: string}> = ({x, y, size, t, phase = 0, color = '#fff'}) => {
	const p = ((t + phase) % 34) / 34;
	const s = Math.sin(p * Math.PI);
	if (s <= 0.02) return null;
	const r = size * s;
	return (
		<path
			d={`M${x},${y - r} Q${x + r * 0.16},${y - r * 0.16} ${x + r},${y} Q${x + r * 0.16},${y + r * 0.16} ${x},${y + r} Q${x - r * 0.16},${y + r * 0.16} ${x - r},${y} Q${x - r * 0.16},${y - r * 0.16} ${x},${y - r} Z`}
			fill={color}
			stroke={INK}
			strokeWidth={size > 30 ? 5 : 3.5}
			strokeLinejoin="round"
			transform={`rotate(${p * 70} ${x} ${y})`}
		/>
	);
};

/** Motion streaks trailing behind something moving along `dir` (unit vector pointing where it comes from). */
export const SpeedLines: React.FC<{x: number; y: number; dx: number; opacity: number; t: number}> = ({x, y, dx, opacity, t}) => {
	if (opacity <= 0.02) return null;
	return (
		<svg width={600} height={420} viewBox="-300 -210 600 420" style={{position: 'absolute', left: x - 300, top: y - 210, overflow: 'visible', opacity}}>
			{[-150, -90, -30, 30, 90, 150].map((o, i) => {
				const len = 120 + ((i * 53) % 90) + Math.sin(t / 2 + i) * 10;
				const x0 = dx * (110 + (i % 2) * 40);
				return <line key={i} x1={x0} y1={o + (i % 2) * 14} x2={x0 + dx * len} y2={o + (i % 2) * 14} stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.9} />;
			})}
		</svg>
	);
};

/** Speech bubble with a tail. `cx` is the bubble centre, the tail points at (tx, ty). */
export const Bubble: React.FC<{text: string; frame: number; cx: number; top: number; bottom: number; tx: number; ty: number; tone?: 'say' | 'shout'}> = ({text, frame, cx, top, bottom, tx, ty, tone = 'say'}) => {
	const {fps} = useVideoConfig();
	const clean = text.replace(/\s+/g, ' ').trim().slice(0, 26);
	const words = clean.split(' ');
	const font = 'LilitaOne' as const;
	const maxH = bottom - top;
	let lines = [clean];
	let size = Math.min(76, Math.floor((maxH - 54) * 0.92));
	let w = textW(clean, font, size, false);
	if (w > 560 && words.length > 1) {
		const mid = Math.ceil(words.length / 2);
		lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
		size = Math.min(58, Math.floor((maxH - 40) / 2.1));
		w = Math.max(...lines.map((l) => textW(l, font, size, false)));
	}
	if (w > 600) {
		size = Math.floor((size * 600) / w);
		w = 600;
	}
	const bw = Math.max(200, w + 84);
	const bh = lines.length * size * 1.08 + 44;
	const x = Math.min(Math.max(cx, bw / 2 + 36), 1080 - bw / 2 - 90);
	const y = bottom - bh;
	const pop = spring({frame, fps, config: {damping: 9, stiffness: 240, mass: 0.6}});
	const sc = Math.max(0, pop);
	const rot = wobble(frame, 7, 0.8) * 4;
	const tailBase = Math.min(Math.max(tx, x - bw / 2 + 60), x + bw / 2 - 60);
	const d = `M${x - bw / 2 + 30},${y} H${x + bw / 2 - 30} Q${x + bw / 2},${y} ${x + bw / 2},${y + 30} V${y + bh - 30} Q${x + bw / 2},${y + bh} ${x + bw / 2 - 30},${y + bh} H${tailBase + 26} L${tx},${Math.max(ty, y + bh + 12)} L${tailBase - 22},${y + bh} H${x - bw / 2 + 30} Q${x - bw / 2},${y + bh} ${x - bw / 2},${y + bh - 30} V${y + 30} Q${x - bw / 2},${y} ${x - bw / 2 + 30},${y} Z`;
	if (frame < 0) return null;
	return (
		<svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none'}}>
			<g transform={`translate(${tx} ${Math.max(ty, y + bh)}) rotate(${rot}) scale(${sc}) translate(${-tx} ${-Math.max(ty, y + bh)})`}>
				<path d={d} fill={INK} transform="translate(8 10)" />
				<path d={d} fill={tone === 'shout' ? '#FFF3B0' : '#fff'} stroke={INK} strokeWidth={8} strokeLinejoin="round" />
				{lines.map((l, i) => (
					<text key={i} x={x} y={y + 22 + size * 0.86 + i * size * 1.08} textAnchor="middle" fontFamily={family(font)} fontSize={size} fill={INK}>
						{l}
					</text>
				))}
			</g>
		</svg>
	);
};

export const lerpN = lerp;
