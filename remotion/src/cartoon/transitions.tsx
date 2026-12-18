// Cartoon scene transitions: iris wipe (with a thick ring), smear (stretched, streaky slide), pop.
import React from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {linearTiming} from '@remotion/transitions';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import {slide} from '@remotion/transitions/slide';
import {INK, W, H} from './theme';

export type CTransition = 'iris' | 'smear' | 'pop' | 'slide';
type P = {dir: number; cx: number; cy: number};
type C = TransitionPresentationComponentProps<P>;

const Iris: React.FC<C> = ({children, presentationProgress: p, presentationDirection, passedProps}) => {
	if (presentationDirection === 'exiting') return <AbsoluteFill style={{transform: `scale(${1 - p * 0.04})`, filter: `brightness(${1 - p * 0.15})`}}>{children}</AbsoluteFill>;
	const r = p * 1500;
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{clipPath: `circle(${r}px at ${passedProps.cx}px ${passedProps.cy}px)`}}>{children}</AbsoluteFill>
			{p > 0 && p < 1 ? (
				<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
					<circle cx={passedProps.cx} cy={passedProps.cy} r={r} fill="none" stroke={INK} strokeWidth={22} />
					<circle cx={passedProps.cx} cy={passedProps.cy} r={Math.max(0, r - 14)} fill="none" stroke="#fff" strokeWidth={8} />
				</svg>
			) : null}
		</AbsoluteFill>
	);
};

const Smear: React.FC<C> = ({children, presentationProgress: p, presentationDirection, passedProps}) => {
	const d = passedProps.dir;
	const entering = presentationDirection === 'entering';
	const q = entering ? 1 - p : p; // 0 = settled, 1 = gone
	const x = (entering ? d : -d) * q * 112;
	const stretch = 1 + Math.sin(Math.min(1, q) * Math.PI * 0.5) * 1.1;
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{transform: `translateX(${x}%) scaleX(${stretch})`, transformOrigin: entering ? (d > 0 ? '100% 50%' : '0% 50%') : d > 0 ? '0% 50%' : '100% 50%', filter: `blur(${q * 10}px)`}}>{children}</AbsoluteFill>
			{!entering ? null : (
				<svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0, opacity: Math.sin(p * Math.PI)}}>
					{[260, 520, 760, 1010, 1300, 1560, 1760].map((y, i) => (
						<line key={i} x1={d > 0 ? W : 0} x2={d > 0 ? W - (260 + (i % 3) * 180) * (1 - p + 0.3) : (260 + (i % 3) * 180) * (1 - p + 0.3)} y1={y} y2={y} stroke="#fff" strokeWidth={12} strokeLinecap="round" />
					))}
				</svg>
			)}
		</AbsoluteFill>
	);
};

const Pop: React.FC<C> = ({children, presentationProgress: p, presentationDirection}) => {
	if (presentationDirection === 'exiting') return <AbsoluteFill style={{transform: `scale(${1 + p * 0.12})`, opacity: 1 - p * p}}>{children}</AbsoluteFill>;
	const over = 1 + Math.sin(p * Math.PI) * 0.06; // overshoot bounce
	return <AbsoluteFill style={{transform: `scale(${(0.55 + 0.45 * p) * over}) rotate(${(1 - p) * -4}deg)`, opacity: Math.min(1, p * 3)}}>{children}</AbsoluteFill>;
};

export function presentationFor(kind: CTransition, dir: number, cx: number, cy = 1000): TransitionPresentation<any> {
	switch (kind) {
		case 'iris':
			return {component: Iris, props: {dir, cx, cy}};
		case 'smear':
			return {component: Smear, props: {dir, cx, cy}};
		case 'pop':
			return {component: Pop, props: {dir, cx, cy}};
		default:
			return slide({direction: dir > 0 ? 'from-right' : 'from-left'});
	}
}

export const timingFor = (frames: number, kind: CTransition) =>
	linearTiming({durationInFrames: frames, easing: kind === 'pop' ? Easing.bezier(0.2, 0.9, 0.3, 1) : Easing.bezier(0.65, 0, 0.35, 1)});

export const TRANS_FRAMES: Record<CTransition, number> = {iris: 16, smear: 12, pop: 11, slide: 12};
