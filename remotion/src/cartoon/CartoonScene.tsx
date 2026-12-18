// One cartoon scene: backdrop, sticker headline, props / photo frame / big number on the side opposite
// the mascot, speech bubble above the mascot, pop and sparkle effects. The mascot itself is a global
// layer (MascotLayer) so it can hop from one side to the other across cuts.
import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Backdrop} from './Backdrop';
import {PROPS} from './props';
import {Bubble, Burst, Sparkle} from './fx';
import {C, INK, ZONE, wobble} from './theme';
import {Media, fitBlock, isEm, wordTimes, GAP} from '../lib/ui';
import {family} from '../lib/fonts';
import type {CScene} from './plan';
import {MASCOT_SCALE} from './theme';


/** Sticker headline: chunky rounded font, thick outline, words pop in on the frame they are spoken. */
const Headline: React.FC<{s: CScene}> = ({s}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const words = s.headline.text.split(/\s+/).filter(Boolean);
	let times = wordTimes(words, s.words, s.from, s.dur, 2);
	// the headline is up within ~half a second of every cut (a hook within a few frames); the voice only sets the order
	times = times.map((t, i) => Math.min(t, (s.hook ? 1 : 4) + i * (s.hook ? 3 : 4)));
	const maxW = 900;
	const {size, lines} = fitBlock(words, 'LilitaOne', false, maxW, ZONE.head.bottom - ZONE.head.top - 60, s.hook ? 160 : 128, 66, 1.04);
	const lh = size * 1.06;
	const h = lines.length * lh;
	const top = ZONE.head.top + Math.min(40, (ZONE.head.bottom - ZONE.head.top - h) / 2);
	return (
		<div style={{position: 'absolute', left: 90, top, width: maxW, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: family('LilitaOne'), fontSize: size, lineHeight: 1.06}}>
			{lines.map((line, li) => (
				<div key={li} style={{display: 'flex', columnGap: size * GAP, whiteSpace: 'nowrap', height: lh}}>
					{line.map((wi) => {
						const w = words[wi];
						const t = times[wi] ?? 3 + wi * 4;
						const p = spring({frame: frame - t, fps, config: {damping: 8, stiffness: 230, mass: 0.55}});
						const hot = isEm(w, s.headline.em);
						const sq = wobble(frame - t - 3, 5, 1.1);
						const sc = Math.max(0, p);
						return (
							<span key={wi} style={{position: 'relative', display: 'inline-block', transformOrigin: '50% 90%', transform: `scale(${sc * (1 + sq * 0.06)}, ${sc * (1 - sq * 0.09)}) rotate(${(1 - Math.min(1, p)) * (wi % 2 ? 9 : -9) + (hot ? -3 : 0)}deg)`}}>
								{hot ? <span style={{position: 'absolute', left: -size * 0.16, right: -size * 0.16, top: size * 0.08, bottom: size * 0.02, background: C.coral, border: `${Math.max(6, size * 0.06)}px solid ${INK}`, borderRadius: size * 0.3, boxShadow: `0 ${size * 0.07}px 0 ${INK}`}} /> : null}
								<span
									style={{
										position: 'relative',
										color: '#fff',
										WebkitTextStroke: `${size * 0.16}px ${INK}`,
										paintOrder: 'stroke fill',
										textShadow: hot ? 'none' : `0 ${size * 0.07}px 0 ${INK}`,
										strokeLinejoin: 'round',
									}}
								>
									{w}
								</span>
							</span>
						);
					})}
				</div>
			))}
		</div>
	);
};

type Slot = {dx: number; dy: number; size: number; delay: number};
const slots = (n: number, big: boolean): Slot[] => {
	if (n <= 1) return [{dx: 0, dy: big ? -30 : 0, size: big ? 470 : 400, delay: 5}];
	if (n === 2) return [{dx: -80, dy: -50, size: big ? 330 : 290, delay: 5}, {dx: 110, dy: 110, size: big ? 270 : 230, delay: 12}];
	return [{dx: 0, dy: -70, size: big ? 300 : 270, delay: 5}, {dx: -125, dy: 120, size: 200, delay: 11}, {dx: 125, dy: 130, size: 200, delay: 17}];
};

const Prop: React.FC<{id: keyof typeof PROPS; x: number; y: number; size: number; delay: number; tilt: number}> = ({id, x, y, size, delay, tilt}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 7, stiffness: 200, mass: 0.6}});
	if (frame < delay) return null;
	const t = frame - delay;
	const bob = Math.sin(frame / 10 + x) * 9;
	const sq = wobble(t - 4, 6, 1);
	const Comp = PROPS[id];
	return (
		<div style={{position: 'absolute', left: x - size / 2, top: y - size / 2 + bob, width: size, height: size, transform: `scale(${Math.max(0, p) * (1 - sq * 0.05)}, ${Math.max(0, p) * (1 + sq * 0.06)}) rotate(${tilt + (1 - Math.min(1, p)) * -14}deg)`}}>
			<svg viewBox="0 0 200 200" width={size} height={size} style={{overflow: 'visible'}}>
				<Comp t={t} />
			</svg>
		</div>
	);
};

const PhotoFrame: React.FC<{s: CScene; x: number; y: number}> = ({s, x, y}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - 4, fps, config: {damping: 9, stiffness: 170, mass: 0.7}});
	const tilt = s.index % 2 ? 3 : -3;
	const w = 480;
	const h = 400;
	const f = s.footage!;
	return (
		<div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, transform: `scale(${Math.max(0, p)}) rotate(${tilt - (1 - Math.min(1, p)) * 10}deg)`}}>
			<div style={{position: 'absolute', inset: 0, borderRadius: 38, background: INK, transform: 'translate(12px, 14px)'}} />
			<div style={{position: 'absolute', inset: 0, borderRadius: 38, background: '#fff', border: `9px solid ${INK}`, padding: 14, boxSizing: 'border-box'}}>
				<div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 22, overflow: 'hidden', border: `5px solid ${INK}`, boxSizing: 'border-box'}}>
					<Media f={f} dur={s.dur} variant={s.index} strength={0.6} />
				</div>
			</div>
			<div style={{position: 'absolute', left: w / 2 - 70, top: -22, width: 140, height: 40, background: C.sun, border: `6px solid ${INK}`, borderRadius: 8, transform: 'rotate(-4deg)'}} />
		</div>
	);
};

const NumberBadge: React.FC<{s: CScene; x: number; y: number}> = ({s, x, y}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - 5, fps, config: {damping: 7, stiffness: 190, mass: 0.6}});
	const n = s.number!;
	const pts = Array.from({length: 24}, (_, i) => {
		const a = (i / 24) * Math.PI * 2;
		const r = i % 2 ? 150 : 200;
		return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
	}).join(' ');
	const size = Math.min(160, Math.floor(330 / Math.max(2, n.value.length * 0.6)));
	return (
		<div style={{position: 'absolute', left: x - 210, top: y - 210, width: 420, height: 420, transform: `scale(${Math.max(0, p)}) rotate(${Math.sin(frame / 12) * 3 + (1 - Math.min(1, p)) * 20}deg)`}}>
			<svg viewBox="-210 -210 420 420" width={420} height={420}>
				<polygon points={pts} fill={INK} transform="translate(8 10)" strokeLinejoin="round" />
				<polygon points={pts} fill={C.sun} stroke={INK} strokeWidth={9} strokeLinejoin="round" />
				<text x={0} y={size * 0.2} textAnchor="middle" fontFamily={family('LilitaOne')} fontSize={size} fill="#fff" stroke={INK} strokeWidth={size * 0.16} paintOrder="stroke" strokeLinejoin="round">{n.value}</text>
				<text x={0} y={size * 0.2 + 64} textAnchor="middle" fontFamily={family('Fredoka')} fontWeight={700} fontSize={38} fill={INK}>{n.label}</text>
			</svg>
		</div>
	);
};

export const CartoonScene: React.FC<{s: CScene}> = ({s}) => {
	const frame = useCurrentFrame();
	const t = s.from + frame;
	const oppX = s.side === 'left' ? 770 : 310;
	const hasBubble = Boolean(s.bubble);
	const hasPhoto = Boolean(s.footage);
	const slotsList = hasPhoto ? [{dx: 175, dy: 195, size: 210, delay: 14}] : slots(s.props.length, !hasBubble);
	const baseY = hasPhoto ? 1045 : hasBubble ? 1055 : 1010;
	// key word of the headline: the pop effect fires when it is spoken
	const em = s.headline.em[0];
	const words = s.headline.text.split(/\s+/).filter(Boolean);
	const times = wordTimes(words, s.words, s.from, s.dur, 2);
	const k = Math.max(0, words.findIndex((w) => isEm(w, s.headline.em)));
	const popAt = em ? Math.min(times[k] ?? 10, Math.round(s.dur * 0.6)) : 12;
	const showFx = s.fx === 'pop' || s.fx === 'sparkle' || s.hook || s.number;
	const mascotHeadY = ZONE.ground - 440 * MASCOT_SCALE;
	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			<Backdrop kind={s.bg} t={t} variant={s.variant} />
			<Headline s={s} />
			{showFx ? (
				<div style={{position: 'absolute', left: oppX, top: baseY - 40}}>
					<Burst t={frame - popAt} size={230} />
				</div>
			) : null}
			{hasPhoto ? <PhotoFrame s={s} x={oppX} y={baseY} /> : null}
			{s.number && !hasPhoto ? <NumberBadge s={s} x={oppX} y={baseY - 20} /> : null}
			{!s.number || hasPhoto
				? s.props.map((id, i) => {
						const sl = slotsList[Math.min(i, slotsList.length - 1)];
						return <Prop key={id + i} id={id} x={oppX + sl.dx} y={baseY + sl.dy} size={sl.size} delay={sl.delay} tilt={(i % 2 ? 1 : -1) * 3} />;
				  })
				: null}
			{hasBubble ? <Bubble text={s.bubble!} frame={frame - 15} cx={s.mascotX + (s.side === 'left' ? 90 : -90)} top={ZONE.bubble.top} bottom={ZONE.bubble.bottom} tx={s.mascotX + (s.side === 'left' ? 20 : -20)} ty={mascotHeadY + 8} tone={s.mood === 'wow' ? 'shout' : 'say'} /> : null}
			{s.fx === 'sparkle' || s.props.length > 0 || s.number ? (
				<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
					<Sparkle x={oppX - 200} y={baseY - 200} size={34} t={frame} phase={0} color={C.sun} />
					<Sparkle x={oppX + 210} y={baseY - 130} size={26} t={frame} phase={13} />
					<Sparkle x={oppX + 170} y={baseY + 230} size={30} t={frame} phase={22} color={C.sun} />
				</svg>
			) : null}
		</AbsoluteFill>
	);
};

