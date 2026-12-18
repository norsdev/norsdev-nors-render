// The mascot as one continuous character on top of the scenes: hops between its two stage spots on every
// cut (squash before takeoff, stretch in the air, squash on landing), hops on the key word of a scene,
// blinks, and moves its mouth with the narration. It stands on the ground line and never rises
// into the headline zone or down into the captions.
import React, {useMemo} from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {Mascot} from './Mascot';
import {SpeedLines, Burst} from './fx';
import {ZONE, MASCOT_SCALE, easeInOut, wobble, lerp} from './theme';
import {isEm, wordTimes} from '../lib/ui';
import type {CScene} from './plan';
import type {Word, CartoonPose, CartoonMood} from '../types';

/** Mouth opening (0..1) from the word timings: vowels open wide, m/b/p close, one wobble per letter. */
export function mouthAt(frame: number, words: Word[], idx: number): {open: number; idx: number} {
	let i = Math.max(0, Math.min(idx, words.length - 1));
	while (i > 0 && words[i].f > frame) i--;
	while (i < words.length - 1 && words[i + 1].f <= frame) i++;
	const w = words[i];
	if (!w || frame < w.f - 1 || frame > w.e + 1) return {open: 0, idx: i};
	const letters = w.w.toLowerCase().replace(/[^a-z]/g, '');
	if (!letters) return {open: 0.35, idx: i};
	const dur = Math.max(4, w.e - w.f);
	const pos = Math.min(0.999, Math.max(0, (frame - w.f) / dur)) * letters.length;
	const shape = (c: string) => ('aáà'.includes(c) ? 1 : 'o'.includes(c) ? 0.85 : 'e'.includes(c) ? 0.7 : 'u'.includes(c) ? 0.55 : 'i'.includes(c) ? 0.45 : 'mbp'.includes(c) ? 0.04 : 'fvw'.includes(c) ? 0.2 : 0.28);
	const a = Math.floor(pos);
	const f = pos - a;
	const o = lerp(shape(letters[a]), shape(letters[Math.min(letters.length - 1, a + 1)]), f);
	const edge = Math.min(1, (frame - w.f + 1) / 2, (w.e + 1 - frame) / 2);
	return {open: Math.max(0, Math.min(1, o * edge)), idx: i};
}

const blinkAt = (t: number, seed: string) => {
	const period = 84;
	const k = Math.floor(t / period);
	const start = k * period + 18 + Math.floor(random(`${seed}:b${k}`) * 50);
	const d = t - start;
	if (d < 0 || d > 6) return 0;
	return 1 - Math.abs(d - 3) / 3;
};

const hop = (dt: number, dur: number, h: number) => (dt < 0 || dt > dur ? 0 : Math.sin((dt / dur) * Math.PI) * h);

export const MascotLayer: React.FC<{scenes: CScene[]; words: Word[]; seed: string}> = ({scenes, words, seed}) => {
	const f = useCurrentFrame();
	// key-word hop frames per scene
	const hops = useMemo(
		() =>
			scenes.map((s) => {
				const ws = s.headline.text.split(/\s+/).filter(Boolean);
				const times = wordTimes(ws, s.words, s.from, s.dur, 0);
				const k = ws.findIndex((w) => isEm(w, s.headline.em));
				return k >= 0 ? s.from + Math.min(times[k], Math.round(s.dur * 0.7)) : -1;
			}),
		[scenes],
	);
	let i = 0;
	while (i < scenes.length - 1 && scenes[i + 1].from <= f) i++;
	const s = scenes[i];
	const prev = scenes[i - 1];
	const local = f - s.from;

	const x1 = s.mascotX;
	const x0 = prev ? prev.mascotX : x1;
	const dist = Math.abs(x1 - x0);
	const T = dist > 100 ? 15 : 10;
	const start = 1;
	const u = Math.min(1, Math.max(0, (local - start) / T));
	const e = easeInOut(u);
	let x = lerp(x0, x1, e);
	let y = -Math.sin(u * Math.PI) * (dist > 100 ? 120 : 60);
	const air = u > 0 && u < 1;
	let sy = 1;
	let sx = 1;
	if (i === 0) {
		// the opening drop: falls in from above the stage, lands with a squash
		const d = local;
		const fall = Math.max(0, 1 - Math.min(1, d / 9));
		y = -(fall ** 2) * 260;
		x = x1;
		const land = d - 9;
		sy = d < 9 ? 1 + 0.12 * fall : 1 - 0.2 * wobble(land, 5, 1.0);
		sx = d < 9 ? 1 - 0.06 * fall : 1 + 0.14 * wobble(land, 5, 1.0);
	} else if (local < start) {
		sy = 1 - 0.1 * (local + 1);
		sx = 1 + 0.07 * (local + 1);
	} else if (air) {
		sy = 1 + 0.15 * Math.sin(u * Math.PI);
		sx = 1 - 0.08 * Math.sin(u * Math.PI);
	} else {
		const land = local - start - T;
		sy = 1 - 0.17 * wobble(land, 5, 1.0);
		sx = 1 + 0.12 * wobble(land, 5, 1.0);
	}
	// key-word hop
	const hf = hops[i];
	if (hf >= 0) {
		const dt = f - hf;
		y -= hop(dt, 12, 46);
		if (dt >= 12) {
			sy *= 1 - 0.08 * wobble(dt - 12, 4, 1.1);
			sx *= 1 + 0.06 * wobble(dt - 12, 4, 1.1);
		}
		if (dt >= 0 && dt < 12) sy *= 1 + 0.06 * Math.sin((dt / 12) * Math.PI);
	}
	// idle breathing and a little bob while it talks
	const settled = !air && local > start + T;
	if (settled) {
		sy *= 1 + Math.sin(f / 7) * 0.014;
		sx *= 1 - Math.sin(f / 7) * 0.01;
	}
	const lean = (x1 > x0 ? 1 : x1 < x0 ? -1 : 0) * Math.sin(u * Math.PI) * 9 * (air ? 1 : 0);
	// the stage never lets the mascot above the bubble zone
	y = Math.max(y, -150);

	// speech
	const m = mouthAt(f, words, 0);
	const talk = m.open;
	const pointDir: 1 | -1 = s.side === 'left' ? 1 : -1;
	const prevPose: CartoonPose = prev ? prev.pose : 'idle';
	const prevMood: CartoonMood = prev ? prev.mood : 'happy';
	const lookDir = (s.side === 'left' ? 1 : -1) * (settled ? 0.7 : 0.2) + (air ? (x1 > x0 ? 0.5 : -0.5) : 0);
	const sway = (x1 - x0) / 500 * (air ? Math.sin(u * Math.PI) : 0) * -1;
	const shadowK = Math.max(0.5, 1 + y / 330);
	const speed = air && dist > 100 ? Math.sin(u * Math.PI) : 0;
	const scale = MASCOT_SCALE;
	const burstT = local - (start + T);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<ellipse cx={x} cy={ZONE.ground + 12} rx={150 * shadowK * scale} ry={20 * shadowK} fill="#1F2A4D" opacity={0.28 * shadowK} />
			</svg>
			<SpeedLines x={x - (x1 > x0 ? 1 : -1) * 220} y={ZONE.ground - 200} dx={x1 > x0 ? -1 : 1} opacity={speed} t={f} />
			{i > 0 && burstT >= 0 && burstT < 16 && dist > 100 ? (
				<div style={{position: 'absolute', left: x, top: ZONE.ground - 6}}>
					<Burst t={burstT} size={150} color="#fff" n={8} />
				</div>
			) : null}
			<div style={{position: 'absolute', left: x - 200, top: ZONE.ground - 440 + y * 1, width: 400, height: 480, transformOrigin: '200px 440px', transform: `rotate(${lean}deg) scale(${scale * sx}, ${scale * sy})`}}>
				<Mascot
					uid="m"
					pose={s.pose}
					prevPose={prevPose}
					poseT={local - 2}
					mood={s.mood}
					prevMood={prevMood}
					moodT={local - 2}
					mouth={talk}
					blink={blinkAt(f, seed)}
					t={f}
					pointDir={pointDir}
					lookX={lookDir}
					lookY={s.mood === 'think' ? -0.2 : 0}
					sway={sway}
				/>
			</div>
		</AbsoluteFill>
	);
};

