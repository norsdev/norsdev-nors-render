// "Tutorial" composition: the mascot Noru presents a real phone screen recording.
//  - hook (<= 2 s): the result first (before -> after wipe) under a sticker headline
//  - the recording sits in a phone frame; step badges across the top light up with the narration;
//    the screen zooms in on every key tap; Noru stands beside the phone and points at the current step
//  - word-synced captions below, an end card with the link at the close
// Everything arrives through props (scripts/build_tutorial_props.py); no tool name, title or URL lives in this repo.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {CartoonMood, CartoonPose, TutorialProps} from '../types';
import {CARTOON_MOODS, CARTOON_POSES} from '../types';
import {family, fontsDone} from '../lib/fonts';
import {fitBlock, fitSize, isEm, GAP} from '../lib/ui';
import {Backdrop} from '../cartoon/Backdrop';
import {Mascot} from '../cartoon/Mascot';
import {mouthAt} from '../cartoon/MascotLayer';
import {CartoonCaptions} from '../cartoon/CartoonCaptions';
import {Burst} from '../cartoon/fx';
import {C, INK, MASCOT_SCALE, MASCOT_X, ZONE, easeInOut, wobble} from '../cartoon/theme';

// Layout (1080x1920; Shorts UI keeps the top 250 px, the bottom 380 px and the right 100 px free of anything important).
const BADGE_Y = 262;
const PHONE = {x: 518, y: 345, bezel: 16, screenW: 430, screenH: 930};
const HOOK_CARD = {x: 450, y: 610, w: 530, h: 680};

const asPose = (s: string): CartoonPose => ((CARTOON_POSES as readonly string[]).includes(s) ? (s as CartoonPose) : 'point');
const asMood = (s: string): CartoonMood => ((CARTOON_MOODS as readonly string[]).includes(s) ? (s as CartoonMood) : 'happy');
const clampU = (t: number) => Math.min(1, Math.max(0, t));

/** Sticker headline: chunky outlined words that pop in one after another, the key word on a coral pill. */
const Sticker: React.FC<{text: string; em: string[]; top: number; maxH: number; max: number; delay?: number}> = ({text, em, top, maxH, max, delay = 0}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const words = text.split(/\s+/).filter(Boolean);
	const maxW = 900;
	const {size, lines} = fitBlock(words, 'LilitaOne', false, maxW, maxH, max, 60, 1.04);
	const lh = size * 1.06;
	return (
		<div style={{position: 'absolute', left: 90, top, width: maxW, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: family('LilitaOne'), fontSize: size, lineHeight: 1.06}}>
			{lines.map((line, li) => (
				<div key={li} style={{display: 'flex', columnGap: size * GAP, whiteSpace: 'nowrap', height: lh}}>
					{line.map((wi) => {
						const w = words[wi];
						const t = delay + 1 + wi * 3;
						const p = Math.max(0, spring({frame: frame - t, fps, config: {damping: 8, stiffness: 230, mass: 0.55}}));
						const hot = isEm(w, em);
						const sq = wobble(frame - t - 3, 5, 1.1);
						return (
							<span key={wi} style={{position: 'relative', display: 'inline-block', transformOrigin: '50% 90%', transform: `scale(${p * (1 + sq * 0.06)}, ${p * (1 - sq * 0.09)}) rotate(${(1 - Math.min(1, p)) * (wi % 2 ? 9 : -9) + (hot ? -3 : 0)}deg)`}}>
								{hot ? <span style={{position: 'absolute', left: -size * 0.16, right: -size * 0.16, top: size * 0.08, bottom: size * 0.02, background: C.coral, border: `${Math.max(6, size * 0.06)}px solid ${INK}`, borderRadius: size * 0.3, boxShadow: `0 ${size * 0.07}px 0 ${INK}`}} /> : null}
								<span style={{position: 'relative', color: '#fff', WebkitTextStroke: `${size * 0.16}px ${INK}`, paintOrder: 'stroke fill', textShadow: hot ? 'none' : `0 ${size * 0.07}px 0 ${INK}`, strokeLinejoin: 'round'}}>{w}</span>
							</span>
						);
					})}
				</div>
			))}
		</div>
	);
};

/** Step badges "1 Upload foto · 2 Pilih latar · 3 Unduh": done = mint with a tick, active = coral and pulsing, next = dim. */
const Badges: React.FC<{labels: string[]; active: number; show: number}> = ({labels, active, show}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const n = labels.length;
	const gap = 18;
	const w = (912 - gap * (n - 1)) / n;
	return (
		<div style={{position: 'absolute', left: 84, top: BADGE_Y, width: 912, display: 'flex', gap}}>
			{labels.map((label, i) => {
				const step = i + 1;
				const state = step < active ? 'done' : step === active ? 'on' : 'next';
				const p = Math.max(0, spring({frame: frame - show - i * 4, fps, config: {damping: 11, stiffness: 220, mass: 0.6}}));
				const pulse = state === 'on' ? 1 + Math.sin(frame / 5) * 0.025 : 1;
				const size = Math.min(32, fitSize(label, w - 96, 'Fredoka', 32, 20, false));
				return (
					<div
						key={i}
						style={{
							width: w,
							height: 64,
							boxSizing: 'border-box',
							display: 'flex',
							alignItems: 'center',
							gap: 10,
							padding: '0 12px 0 8px',
							borderRadius: 32,
							border: `5px solid ${INK}`,
							background: state === 'on' ? C.coral : state === 'done' ? C.mint : '#EAF2FF',
							boxShadow: `0 6px 0 ${INK}`,
							opacity: state === 'next' ? 0.78 : 1,
							transform: `scale(${p * pulse}) translateY(${(1 - Math.min(1, p)) * -30}px)`,
							transformOrigin: '50% 50%',
						}}
					>
						<span style={{flex: 'none', width: 40, height: 40, borderRadius: 20, background: '#fff', border: `4px solid ${INK}`, boxSizing: 'border-box', display: 'grid', placeItems: 'center', fontFamily: family('LilitaOne'), fontSize: 24, color: INK}}>{state === 'done' ? '✓' : step}</span>
						<span style={{fontFamily: family('Fredoka'), fontWeight: 700, fontSize: size, color: state === 'next' ? INK : state === 'on' ? '#fff' : INK, whiteSpace: 'nowrap', WebkitTextStroke: state === 'on' ? `${size * 0.1}px ${INK}` : undefined, paintOrder: 'stroke fill'}}>{label}</span>
					</div>
				);
			})}
		</div>
	);
};

/** The recording in an iPhone-style frame; zooms toward the tap point around every key tap. */
const Phone: React.FC<{props: TutorialProps; appear: number; vanish: number}> = ({props, appear, vanish}) => {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	let z = 1;
	let ox = 0.5;
	let oy = 0.5;
	for (const t of props.taps) {
		const d = f - t.f;
		if (d < -16 || d > 38) continue;
		const u = d < -4 ? easeInOut(clampU((d + 16) / 12)) : d < 26 ? 1 : 1 - easeInOut(clampU((d - 26) / 12));
		const zz = 1 + 0.75 * u;
		if (zz > z) {
			z = zz;
			ox = t.x;
			oy = t.y;
		}
	}
	const pop = spring({frame: f - appear, fps, config: {damping: 13, stiffness: 150, mass: 0.8}});
	const out = interpolate(f, [vanish, vanish + 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const {x, y, bezel, screenW, screenH} = PHONE;
	const W = screenW + bezel * 2;
	const H = screenH + bezel * 2;
	return (
		<div style={{position: 'absolute', left: x, top: y, width: W, height: H, opacity: Math.min(1, pop * 1.4) * (1 - out), transform: `translate(${out * 160}px, ${(1 - Math.min(1, pop)) * 140}px) scale(${0.8 + 0.2 * Math.min(1.04, pop)}) rotate(${(1 - Math.min(1, pop)) * 4}deg)`, transformOrigin: '50% 80%'}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 70, background: INK, boxShadow: `0 18px 0 rgba(31,42,77,.35), 0 0 0 6px ${INK}`}} />
			<div style={{position: 'absolute', left: bezel, top: bezel, width: screenW, height: screenH, borderRadius: 54, overflow: 'hidden', background: '#fff'}}>
				<div style={{position: 'absolute', inset: 0, transformOrigin: `${ox * 100}% ${oy * 100}%`, transform: `scale(${z})`}}>
					<OffthreadVideo src={staticFile(props.screen)} muted style={{width: screenW, height: screenH, objectFit: 'cover'}} />
				</div>
			</div>
			<div style={{position: 'absolute', left: W / 2 - 62, top: bezel + 10, width: 124, height: 32, borderRadius: 16, background: INK}} />
		</div>
	);
};

const blinkAt = (t: number, seed: string) => {
	const period = 84;
	const k = Math.floor(t / period);
	const start = k * period + 18 + Math.floor(random(`${seed}:b${k}`) * 50);
	const d = t - start;
	return d < 0 || d > 6 ? 0 : 1 - Math.abs(d - 3) / 3;
};

/** Noru beside the phone: drops in on frame 0, hops on every phase change, talks with the narration, points at the phone. */
const Noru: React.FC<{props: TutorialProps}> = ({props}) => {
	const f = useCurrentFrame();
	const {phases, words, seed} = props;
	let i = 0;
	while (i < phases.length - 1 && phases[i + 1].from <= f) i++;
	const ph = phases[i];
	const prev = phases[i - 1];
	const local = f - ph.from;
	let y = 0;
	let sx = 1;
	let sy = 1;
	if (i === 0) {
		const fall = Math.max(0, 1 - Math.min(1, local / 9));
		y = -(fall ** 2) * 260;
		const land = local - 9;
		sy = local < 9 ? 1 + 0.12 * fall : 1 - 0.2 * wobble(land, 5, 1);
		sx = local < 9 ? 1 - 0.06 * fall : 1 + 0.14 * wobble(land, 5, 1);
	} else if (local >= 0 && local < 12) {
		y = -Math.sin((local / 12) * Math.PI) * 56;
		sy = 1 + 0.08 * Math.sin((local / 12) * Math.PI);
	} else if (local >= 12) {
		sy = 1 - 0.1 * wobble(local - 12, 5, 1);
		sx = 1 + 0.07 * wobble(local - 12, 5, 1);
	}
	sy *= 1 + Math.sin(f / 7) * 0.014;
	sx *= 1 - Math.sin(f / 7) * 0.01;
	const x = MASCOT_X.left;
	const talk = mouthAt(f, words, 0).open;
	const burstT = local;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
				<ellipse cx={x} cy={ZONE.ground + 12} rx={150 * MASCOT_SCALE} ry={20} fill="#1F2A4D" opacity={0.28} />
			</svg>
			{i > 0 && burstT >= 0 && burstT < 14 ? (
				<div style={{position: 'absolute', left: x, top: ZONE.ground - 6}}>
					<Burst t={burstT} size={130} color="#fff" n={8} />
				</div>
			) : null}
			<div style={{position: 'absolute', left: x - 200, top: ZONE.ground - 440 + y, width: 400, height: 480, transformOrigin: '200px 440px', transform: `scale(${MASCOT_SCALE * sx}, ${MASCOT_SCALE * sy})`}}>
				<Mascot
					uid="tm"
					pose={asPose(ph.pose)}
					prevPose={asPose(prev ? prev.pose : ph.pose)}
					poseT={local - 2}
					mood={asMood(ph.mood)}
					prevMood={asMood(prev ? prev.mood : ph.mood)}
					moodT={local - 2}
					mouth={talk}
					blink={blinkAt(f, seed)}
					t={f}
					pointDir={1}
					lookX={0.7}
					lookY={0}
					sway={0}
				/>
			</div>
		</AbsoluteFill>
	);
};

/** Hook card: the result first. Before shows, then a wipe reveals after. Without images the phone shows instead. */
const HookCard: React.FC<{hook: TutorialProps['hook']}> = ({hook}) => {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: f - 2, fps, config: {damping: 11, stiffness: 190, mass: 0.7}});
	const out = interpolate(f, [hook.until - 6, hook.until], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const wipe = hook.before && hook.after ? easeInOut(clampU((f - 14) / 14)) : 1;
	const {x, y, w, h} = HOOK_CARD;
	const label = (text: string, left: boolean, color: string) => (
		<div style={{position: 'absolute', top: 16, [left ? 'left' : 'right']: 16, padding: '4px 18px', borderRadius: 20, background: color, border: `4px solid ${INK}`, fontFamily: family('LilitaOne'), fontSize: 30, color: '#fff', WebkitTextStroke: `5px ${INK}`, paintOrder: 'stroke fill'}}>{text}</div>
	);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: 1 - out, transform: `scale(${(0.7 + 0.3 * Math.min(1.05, pop)) * (1 - out * 0.12)}) rotate(${(1 - Math.min(1, pop)) * -5 + out * 6}deg)`, transformOrigin: '50% 90%'}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 44, background: '#fff', border: `8px solid ${INK}`, boxShadow: `0 14px 0 ${INK}`, overflow: 'hidden'}}>
				{hook.before ? <Img src={staticFile(hook.before)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain'}} /> : null}
				{hook.after ? <Img src={staticFile(hook.after)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', background: '#fff', clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`}} /> : null}
				{hook.before && wipe < 1 ? label('SEBELUM', true, C.grape) : null}
				{hook.after && wipe > 0.5 ? label('SESUDAH', false, C.leaf) : null}
				{hook.before && hook.after ? <div style={{position: 'absolute', top: 0, bottom: 0, left: `${wipe * 100}%`, width: 8, marginLeft: -4, background: '#fff', boxShadow: `0 0 0 3px ${INK}`, opacity: wipe < 1 ? 1 : 0}} /> : null}
			</div>
		</div>
	);
};

/** End card: the link and "gratis". */
const EndCard: React.FC<{card: TutorialProps['endCard']}> = ({card}) => {
	const f = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = Math.max(0, spring({frame: f, fps, config: {damping: 10, stiffness: 190, mass: 0.7}}));
	const text = card.url.replace(/^https?:\/\//, '');
	const size = Math.min(60, fitSize(text, 800, 'Fredoka', 60, 28, false));
	const pill = Math.max(0, spring({frame: f - 8, fps, config: {damping: 9, stiffness: 240, mass: 0.5}}));
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<Sticker text="Coba sekarang!" em={['sekarang']} top={330} maxH={230} max={150} />
			<div style={{position: 'absolute', left: 70, top: 640, width: 940, padding: '44px 20px 40px', boxSizing: 'border-box', borderRadius: 48, background: '#fff', border: `8px solid ${INK}`, boxShadow: `0 14px 0 ${INK}`, textAlign: 'center', transform: `scale(${p}) rotate(${(1 - Math.min(1, p)) * 4}deg)`, transformOrigin: '50% 100%'}}>
				<div style={{fontFamily: family('Fredoka'), fontWeight: 700, fontSize: size, color: INK, whiteSpace: 'nowrap'}}>{text}</div>
				<div style={{marginTop: 26, display: 'inline-block', padding: '6px 54px 10px', borderRadius: 60, background: C.coral, border: `7px solid ${INK}`, boxShadow: `0 8px 0 ${INK}`, fontFamily: family('LilitaOne'), fontSize: 92, color: '#fff', WebkitTextStroke: `14px ${INK}`, paintOrder: 'stroke fill', transform: `scale(${pill}) rotate(-3deg)`}}>{card.line.toUpperCase()}</div>
			</div>
		</AbsoluteFill>
	);
};

export const TutorialShort: React.FC<TutorialProps> = (props) => {
	const {phases, totalFrames: total, hook, endCard} = props;
	const [handle] = useState(() => delayRender('NORS tutorial fonts'));
	const [ready, setReady] = useState(false);
	useEffect(() => {
		family('LilitaOne');
		family('Fredoka');
		fontsDone().then(() => {
			setReady(true);
			continueRender(handle);
		});
	}, [handle]);
	const f = useCurrentFrame();

	const speaking = useMemo(() => {
		const m = new Float32Array(total + 1);
		for (const w of props.words) for (let k = Math.max(0, w.f - 4); k <= Math.min(total, w.e + 6); k++) m[k] = 1;
		const out = new Float32Array(total + 1);
		let v = 0;
		for (let k = 0; k <= total; k++) {
			v += (m[k] - v) * (m[k] > v ? 0.35 : 0.08);
			out[k] = v;
		}
		return out;
	}, [props.words, total]);

	const cues = useMemo(() => {
		const c: {sfx: string; f: number; vol: number}[] = [];
		if (!props.sfx) return c;
		phases.forEach((p, i) => i > 0 && c.push({sfx: 'swoosh', f: Math.max(0, p.from - 2), vol: 0.26}));
		props.taps.forEach((t) => c.push({sfx: 'pop', f: Math.max(0, t.f - 1), vol: 0.24}));
		c.push({sfx: 'shimmer', f: endCard.from + 4, vol: 0.2});
		return c.filter((x) => x.f < total - 5);
	}, [phases, props.taps, props.sfx, endCard.from, total]);

	const hasHookImages = !!(hook.before || hook.after);
	const appear = hasHookImages ? hook.until : 0;
	let idx = 0;
	while (idx < phases.length - 1 && phases[idx + 1].from <= f) idx++;
	const cur = phases[idx];
	const inEnd = f >= endCard.from;
	const active = inEnd || cur.role === 'benefit' || cur.role === 'cta' ? props.badges.length + 1 : cur.role === 'step' ? cur.step ?? 0 : 0;
	const mv = props.musicVolume ?? 0.14;
	const variant = Math.floor(random(`${props.seed}:tv`) * 2);

	return (
		<AbsoluteFill style={{background: '#7CD4FF'}}>
			<Backdrop kind="room" t={f} variant={variant} />
			{ready ? (
				<>
					{f < hook.until ? <Sticker text={hook.text} em={hook.em} top={275} maxH={300} max={132} /> : null}
					{hasHookImages && f < hook.until + 2 ? <HookCard hook={hook} /> : null}
					{f >= appear && !inEnd ? <Badges labels={props.badges} active={active} show={appear + 4} /> : null}
					{f >= appear && f < endCard.from + 14 ? <Phone props={props} appear={appear} vanish={endCard.from} /> : null}
					{inEnd ? (
						<Sequence from={endCard.from} layout="none" name="end card">
							<EndCard card={endCard} />
						</Sequence>
					) : null}
					<Noru props={props} />
					<CartoonCaptions words={props.words} total={total} />
				</>
			) : null}
			{props.narration ? <Audio src={staticFile(props.narration)} volume={1} /> : null}
			{props.music ? (
				<Audio
					src={staticFile(props.music)}
					loop
					volume={(k) => {
						const fade = interpolate(k, [0, 20, total - 45, total], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
						return mv * fade * (1 - 0.55 * (speaking[Math.min(total, k)] ?? 0));
					}}
				/>
			) : null}
			{cues.map((c, i) => (
				<Sequence key={`c${i}`} from={c.f} durationInFrames={Math.min(60, total - c.f)} layout="none" name={`sfx ${c.sfx}`}>
					<Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={c.vol} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};

