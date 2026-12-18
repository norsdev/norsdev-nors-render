// Typography-led scenes (no footage): the headline is the picture. Each family has three
// compositions; the hook prefers the loudest one (a giant key word) when there is one.
import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor} from '../lib/look';
import {CONTENT, CONTENT_W, Frame, Headline, Ticker, fitSize, ramp, useIn} from '../lib/ui';
import {Box, Shell, imageData, useLine, type SceneProps} from './common';
import {Chips} from './MediaScene';

export const TypeScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {text, em, times} = useLine(s, 6);
	const chips = imageData(s.step);
	const hb = chips.length ? 1100 : 1200;
	const fam = look.family;
	const bad = Boolean((s.step as Record<string, any>).kinetic?.bad);
	const big = (em[0] ?? '').replace(/[^\p{L}\p{N}%.,+\-]/gu, '');
	const v = s.hook ? (fam === 'doc' || !big ? 0 : 2) : big ? s.variant % 3 : s.variant % 2;
	const p = useIn(2, look);
	const caps = FONTS[look.display].caps;
	const head = (o: Partial<React.ComponentProps<typeof Headline>> & {maxH: number; max: number}) => <Headline text={text} em={em} look={look} times={times} {...o} />;
	const giantSize = Math.min(420, fitSize(big, CONTENT_W + 40, look.display, 420, 110, caps));
	const giantT = Math.max(2, times[Math.max(0, text.split(/\s+/).findIndex((w) => w.toLowerCase().includes(big.toLowerCase())))] ?? 4);
	const gp = useIn(giantT, look, 150);
	const giantBase: React.CSSProperties = {fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: giantSize, lineHeight: 0.95, textTransform: caps ? 'uppercase' : 'none', whiteSpace: 'nowrap', letterSpacing: caps ? 0 : '-0.04em'};
	const accent = bad ? look.danger : look.accent;
	let body: React.ReactNode = null;

	if (fam === 'poster') {
		if (v === 0) body = <Box top={380} bottom={hb} style={{justifyContent: 'center'}}>{head({maxH: hb - 380, max: 200, color: look.ink})}</Box>;
		else if (v === 1) {
			body = (
				<Box top={360} bottom={hb} style={{justifyContent: 'center'}}>
					<Frame look={look} tape style={{padding: '56px 52px 60px', transform: `rotate(${look.tilt * (1 - p * 0.5)}deg) translateY(${(1 - p) * 80}px)`}}>
						{head({maxW: CONTENT_W - 104, maxH: hb - 560, max: 150, color: look.cardInk})}
					</Frame>
				</Box>
			);
		} else {
			body = (
				<>
					<div style={{...giantBase, position: 'absolute', left: 30, top: 330, color: 'transparent', WebkitTextStroke: `4px ${look.ink}`, opacity: gp, transform: `translateX(${(1 - gp) * 120}px)`}}>{big}</div>
					<Box top={330 + giantSize * 0.95 + 40} bottom={hb}>{head({maxH: hb - 330 - giantSize, max: 130, color: look.ink})}</Box>
				</>
			);
		}
	} else if (fam === 'night') {
		if (v === 0) body = <Box top={380} bottom={hb} style={{justifyContent: 'center', alignItems: 'center'}}>{head({maxH: hb - 380, max: 190, align: 'center'})}</Box>;
		else if (v === 1) {
			body = (
				<>
					<div style={{position: 'absolute', left: CONTENT.left, top: 400, width: 8, height: (hb - 460) * ramp(frame, 0, 22), background: `linear-gradient(${look.accent}, ${look.accent2})`, boxShadow: `0 0 24px ${alpha(look.accent, 0.7)}`, borderRadius: 4}} />
					<Box top={380} bottom={hb} left={CONTENT.left + 48} style={{justifyContent: 'center'}}>{head({maxW: CONTENT_W - 48, maxH: hb - 380, max: 160})}</Box>
				</>
			);
		} else {
			body = (
				<>
					<Box top={330} bottom={720}>{head({maxH: 380, max: 96, color: alpha(look.ink, 0.85)})}</Box>
					<div style={{...giantBase, position: 'absolute', left: CONTENT.left - 20, width: CONTENT_W + 40, textAlign: 'center', top: 720, backgroundImage: `linear-gradient(120deg, ${accent}, ${look.accent2})`, WebkitBackgroundClip: 'text', color: 'transparent', filter: `drop-shadow(0 0 40px ${alpha(accent, 0.5)})`, opacity: gp, transform: `scale(${0.7 + gp * 0.3})`}}>{big}</div>
				</>
			);
		}
	} else if (fam === 'brutal') {
		if (v === 0) {
			body = (
				<>
					<Box top={340} bottom={hb - 100} style={{justifyContent: 'center'}}>{head({maxH: hb - 440, max: 230, color: look.ink})}</Box>
					<Ticker text={em[0] ?? text.split(' ')[0]} look={look} y={hb - 120} rot={2} bg="#0A0A0A" fg={look.bg} size={62} />
				</>
			);
		} else if (v === 1) {
			body = (
				<Box top={360} bottom={hb} style={{justifyContent: 'center'}}>
					<Frame look={look} style={{padding: '48px 46px 52px', transform: `rotate(${look.tilt * (1 - p * 0.4)}deg) scale(${0.85 + p * 0.15})`}}>
						{head({maxW: CONTENT_W - 92, maxH: hb - 540, max: 180, color: '#0A0A0A'})}
					</Frame>
				</Box>
			);
		} else {
			body = (
				<>
					<div style={{position: 'absolute', left: 40, right: 40, top: 360, display: 'flex', justifyContent: 'center', transform: `rotate(-4deg) scale(${0.6 + gp * 0.4})`, opacity: Math.min(1, gp * 3)}}>
						<div style={{...giantBase, background: accent, color: onColor(accent), padding: '10px 40px 0', border: '8px solid #0A0A0A', boxShadow: '18px 18px 0 #0A0A0A'}}>{big}</div>
					</div>
					<Box top={360 + giantSize + 90} bottom={hb}>{head({maxH: hb - 360 - giantSize - 90, max: 120, color: look.ink})}</Box>
				</>
			);
		}
	} else {
		if (v === 0) {
			body = (
				<Box top={500} bottom={hb} style={{justifyContent: 'flex-end', flexDirection: 'row', alignItems: 'flex-end', gap: 28}}>
					<div style={{width: 10, height: `${ramp(frame, 2, 20) * 70}%`, background: look.accent, flexShrink: 0}} />
					<div style={{width: CONTENT_W - 38}}>{head({maxW: CONTENT_W - 38, maxH: hb - 520, max: 170})}</div>
				</Box>
			);
		} else if (v === 1) {
			body = (
				<>
					<div style={{position: 'absolute', left: CONTENT.left, top: 420, width: CONTENT_W * ramp(frame, 0, 20), height: 2, background: look.accent}} />
					<div style={{position: 'absolute', left: CONTENT.left, top: hb - 20, width: CONTENT_W * ramp(frame, 6, 26), height: 2, background: look.accent}} />
					<Box top={450} bottom={hb - 40} style={{justifyContent: 'center', alignItems: 'center'}}>{head({maxH: hb - 490, max: 150, align: 'center'})}</Box>
				</>
			);
		} else {
			body = (
				<>
					<div style={{position: 'absolute', left: CONTENT.left - 10, top: 300, fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 420, lineHeight: 1, color: alpha(look.accent, 0.9), opacity: gp, transform: `translateY(${(1 - gp) * 40}px)`}}>“</div>
					<Box top={640} bottom={hb}>{head({maxH: hb - 640, max: 140})}</Box>
				</>
			);
		}
	}
	return (
		<Shell s={s} look={look} seed={seed}>
			{body}
			{chips.length ? <Chips items={chips} look={look} top={1120} delay={s.hook ? 10 : 16} /> : null}
		</Shell>
	);
};
