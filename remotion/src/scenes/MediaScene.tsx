// Footage or photo scenes. Every family has its own way of putting a headline on media:
// poster = paper label on the photo, night = glass/glow type over a graded image,
// brutal = hard frames, tilted blocks and a ticker, doc = lower-third / scope band.
// The first scene always uses a full-bleed hook layout (media moving from frame 0).
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor, type Look} from '../lib/look';
import {CONTENT, CONTENT_W, CropMarks, Frame, Grade, Headline, Media, Ticker, ramp, useIn, W} from '../lib/ui';
import {Box, Shell, imageData, useLine, type SceneProps} from './common';

/** Small data labels (real facts from the storyboard) in the family's own chip style. */
export const Chips: React.FC<{items: string[]; look: Look; top: number; delay?: number}> = ({items, look, top, delay = 14}) => {
	const f = look.family;
	return (
		<div style={{position: 'absolute', left: CONTENT.left, top, width: CONTENT_W, display: 'flex', gap: 16, flexWrap: 'wrap'}}>
			{items.map((t, i) => {
				const p = useIn(delay + i * 6, look);
				const st: React.CSSProperties =
					f === 'poster' ? {background: look.card, color: look.cardInk, border: `3px solid ${look.line}`, boxShadow: `6px 6px 0 ${look.line}`, borderRadius: 4}
					: f === 'night' ? {background: alpha(look.bg, 0.55), color: look.ink, border: `2px solid ${alpha(look.accent, 0.7)}`, borderRadius: 999, backdropFilter: 'blur(10px)'}
					: f === 'brutal' ? {background: i % 2 ? look.accent : '#FFFFFF', color: i % 2 ? onColor(look.accent) : '#0A0A0A', border: '5px solid #0A0A0A', boxShadow: '6px 6px 0 #0A0A0A', borderRadius: 0}
					: {background: alpha(look.bg, 0.6), color: look.ink, borderLeft: `6px solid ${look.accent}`, borderRadius: 0};
				return (
					<div key={i} style={{...st, padding: '12px 26px', fontFamily: family(look.body), fontWeight: 800, fontSize: 40, lineHeight: 1.1, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 34}px) rotate(${f === 'brutal' ? (i % 2 ? 1.5 : -1.5) : 0}deg)`}}>
						{t}
					</div>
				);
			})}
		</div>
	);
};

export const MediaScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const f = s.footage!;
	const {text, em, times} = useLine(s, 5);
	const chips = imageData(s.step);
	const hb = chips.length ? 1100 : 1200;
	const framed = f.mode === 'window';
	const fam = look.family;
	// which layout: hook is always full-bleed; wide media only goes into framed layouts
	const layout = s.hook && !framed ? 'hook' : framed ? (fam === 'night' ? 1 : 0) : s.variant % 2;
	const enter = useIn(2, look);
	const em0 = em[0] ?? text.split(' ')[0];
	const head = (p: Partial<React.ComponentProps<typeof Headline>> & {maxH: number; max: number}) => <Headline text={text} em={em} look={look} times={times} {...p} />;
	const media = (extra?: React.CSSProperties, strength = 1) => <Media f={f} dur={s.seqDur} variant={s.variant + s.index} hook={s.hook} strength={strength} style={extra} />;
	const full = (hookLook?: boolean) => (
		<AbsoluteFill>
			{media(fam === 'brutal' ? {filter: 'contrast(1.18) saturate(1.2)'} : fam === 'doc' ? {filter: 'saturate(0.82) contrast(1.06)'} : undefined, hookLook ? 1.2 : 1)}
		</AbsoluteFill>
	);
	const framedMedia = (style: React.CSSProperties, tilt = 0, tape = false) => (
		<Frame look={look} tape={tape} style={{position: 'absolute', ...style, transform: `translateY(${(1 - enter) * 90}px) rotate(${tilt * (1 - enter * 0.55)}deg)`, opacity: Math.min(1, enter * 2)}}>
			<div style={{position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: Math.max(0, look.radius - look.border)}}>{media()}</div>
		</Frame>
	);
	let body: React.ReactNode = null;
	let art = false;

	if (fam === 'poster') {
		if (layout === 'hook') {
			body = (
				<>
					{full()}
					<Grade look={look} top={0.35} bottom={0.35} />
					<Box top={330} bottom={hb} style={{alignItems: 'flex-start'}}>
						<Frame look={look} style={{padding: '34px 44px 40px', transform: `rotate(${-look.tilt}deg) scale(${0.9 + enter * 0.1})`, transformOrigin: 'left top'}}>
							{head({maxW: CONTENT_W - 88, maxH: 520, max: 150, color: look.cardInk, align: 'left'})}
						</Frame>
					</Box>
				</>
			);
		} else if (layout === 0) {
			art = true;
			body = (
				<>
					{framedMedia({left: CONTENT.left, top: 330, width: CONTENT_W, height: 560}, look.tilt, true)}
					<Box top={960} bottom={hb}>{head({maxH: hb - 960, max: 130, color: look.ink})}</Box>
				</>
			);
		} else {
			body = (
				<>
					{full()}
					<Grade look={look} top={0.0} bottom={0.35} />
					<Box top={520} bottom={hb} style={{justifyContent: 'flex-end', alignItems: 'flex-start'}}>
						<Frame look={look} style={{padding: '30px 40px 34px', transform: `rotate(${look.tilt * 0.7}deg) translateY(${(1 - enter) * 120}px)`, transformOrigin: 'left bottom'}}>
							{head({maxW: 740, maxH: 330, max: 118, color: look.cardInk})}
						</Frame>
					</Box>
				</>
			);
		}
	} else if (fam === 'night') {
		if (layout === 'hook') {
			body = (
				<>
					{full(true)}
					<Grade look={look} top={0.55} bottom={0.8} />
					<div style={{position: 'absolute', left: CONTENT.left, top: 318, height: 6, width: CONTENT_W * ramp(frame, 2, 22), background: `linear-gradient(90deg, ${look.accent}, ${look.accent2})`, borderRadius: 3, boxShadow: `0 0 24px ${alpha(look.accent, 0.8)}`}} />
					<Box top={400} bottom={hb} style={{justifyContent: 'center', alignItems: 'center'}}>{head({maxH: hb - 400, max: 176, align: 'center', onMedia: true})}</Box>
				</>
			);
		} else if (layout === 0) {
			body = (
				<>
					{full()}
					<Grade look={look} top={0.45} bottom={0.9} />
					<Box top={640} bottom={hb} style={{justifyContent: 'flex-end'}}>
						<div style={{width: 130 * ramp(frame, 2, 18), height: 8, background: look.accent, borderRadius: 4, marginBottom: 26, boxShadow: `0 0 22px ${alpha(look.accent, 0.8)}`}} />
						{head({maxH: hb - 700, max: 138, onMedia: true})}
					</Box>
				</>
			);
		} else {
			art = true;
			body = (
				<>
					{framedMedia({left: CONTENT.left - 10, top: 580, width: CONTENT_W + 20, height: 500}, 0)}
					<Box top={300} bottom={540} style={{justifyContent: 'center'}}>{head({maxH: 240, max: 120})}</Box>
				</>
			);
		}
	} else if (fam === 'brutal') {
		if (layout === 'hook') {
			body = (
				<>
					{full(true)}
					<Grade look={look} top={0.3} bottom={0.55} />
					<Ticker text={em0} look={look} y={330} rot={-3} bg={look.accent} fg={onColor(look.accent)} size={78} />
					<Box top={560} bottom={hb} style={{justifyContent: 'center', alignItems: 'center'}}>{head({maxH: hb - 560, max: 200, align: 'center', color: '#FFFFFF', onMedia: true})}</Box>
				</>
			);
		} else if (layout === 0) {
			art = true;
			body = (
				<>
					{framedMedia({left: CONTENT.left, top: 330, width: CONTENT_W - 10, height: 540}, look.tilt, false)}
					<Box top={950} bottom={hb}>{head({maxH: hb - 950, max: 160, color: look.ink})}</Box>
				</>
			);
		} else {
			art = true;
			const clip = interpolate(enter, [0, 1], [0, 100]);
			body = (
				<>
					<div style={{position: 'absolute', left: 0, top: 290, width: W, height: 560, clipPath: `polygon(0 0, 100% 0, 100% ${clip * 0.84}%, 0 ${clip}%)`}}>{media({filter: 'contrast(1.15) saturate(1.2)'})}</div>
					<Ticker text={em0} look={look} y={800} rot={-4} bg="#0A0A0A" fg={look.bg} size={64} dir={-1} />
					<Box top={960} bottom={hb}>{head({maxH: hb - 960, max: 150, color: look.ink})}</Box>
				</>
			);
		}
	} else {
		if (layout === 'hook') {
			body = (
				<>
					{full(true)}
					<Grade look={look} top={0.5} bottom={0.85} />
					<CropMarks look={look} />
					<Box top={620} bottom={hb} style={{justifyContent: 'flex-end', flexDirection: 'row', alignItems: 'flex-end', gap: 28}}>
						<div style={{width: 10, height: `${ramp(frame, 2, 20) * 100}%`, background: look.accent, flexShrink: 0}} />
						<div style={{width: CONTENT_W - 40}}>{head({maxW: CONTENT_W - 40, maxH: hb - 640, max: 160, onMedia: true})}</div>
					</Box>
				</>
			);
		} else if (layout === 0) {
			art = true;
			const open = ramp(frame, 2, 22);
			body = (
				<>
					<Box top={310} bottom={610} style={{justifyContent: 'center'}}>{head({maxH: 290, max: 120})}</Box>
					<div style={{position: 'absolute', left: 0, top: 650, width: W, height: 520 * open, overflow: 'hidden', borderTop: `3px solid ${look.accent}`, borderBottom: `3px solid ${look.accent}`}}>
						<div style={{position: 'absolute', left: 0, top: 0, width: W, height: 520}}>{media({filter: 'saturate(0.85)'})}</div>
						<Grade look={look} top={0} bottom={0.5} />
					</div>
				</>
			);
		} else {
			body = (
				<>
					{full()}
					<Grade look={look} top={0.8} bottom={0.5} />
					<CropMarks look={look} />
					<Box top={310} bottom={800}>{head({maxH: 490, max: 150, onMedia: true})}</Box>
				</>
			);
		}
	}
	return (
		<Shell s={s} look={look} seed={seed} art={art}>
			{body}
			{chips.length ? <Chips items={chips} look={look} top={1120} delay={s.hook ? 10 : 16} /> : null}
		</Shell>
	);
};
