// Scene-to-scene transitions. slide/wipe come from @remotion/transitions; whip, flash,
// zoom, iris and blinds are presentations written for NORS (whip adapted from the
// reactvideoeditor "whip-pan" template, MIT).
import React from 'react';
import {AbsoluteFill, Easing} from 'remotion';
import {linearTiming} from '@remotion/transitions';
import type {TransitionPresentation, TransitionPresentationComponentProps} from '@remotion/transitions';
import {slide} from '@remotion/transitions/slide';
import {wipe} from '@remotion/transitions/wipe';
import type {TransitionKind} from '../lib/look';

type P = {dir: number; color: string};
type C = TransitionPresentationComponentProps<P>;

const Whip: React.FC<C> = ({children, presentationProgress: p, presentationDirection, passedProps}) => {
	const d = passedProps.dir;
	const entering = presentationDirection === 'entering';
	const x = entering ? d * (1 - p) * 105 : -d * p * 105;
	const speed = Math.sin(Math.PI * p); // fastest in the middle
	return (
		<AbsoluteFill style={{transform: `translateX(${x}%) scaleX(${1 + speed * 0.12})`, filter: `blur(${speed * 26}px)`}}>
			{children}
		</AbsoluteFill>
	);
};

const Flash: React.FC<C> = ({children, presentationProgress: p, presentationDirection, passedProps}) => {
	const entering = presentationDirection === 'entering';
	const show = entering ? p >= 0.5 : p < 0.5;
	const overlay = entering ? Math.max(0, 1 - (p - 0.5) * 2) : Math.min(1, p * 2);
	return (
		<AbsoluteFill style={{opacity: show ? 1 : 0}}>
			<AbsoluteFill style={{transform: `scale(${entering ? 1.06 - (p - 0.5) * 0.12 : 1 + p * 0.08})`}}>{children}</AbsoluteFill>
			<AbsoluteFill style={{background: passedProps.color, opacity: overlay}} />
		</AbsoluteFill>
	);
};

const Zoom: React.FC<C> = ({children, presentationProgress: p, presentationDirection}) => {
	const entering = presentationDirection === 'entering';
	const s = entering ? 0.78 + p * 0.22 : 1 + p * 0.7;
	return (
		<AbsoluteFill style={{transform: `scale(${s})`, opacity: entering ? Math.min(1, p * 1.8) : 1 - p, filter: `blur(${(entering ? 1 - p : p) * 14}px)`}}>
			{children}
		</AbsoluteFill>
	);
};

const Iris: React.FC<C> = ({children, presentationProgress: p, presentationDirection}) => {
	if (presentationDirection === 'exiting') return <AbsoluteFill style={{transform: `scale(${1 + p * 0.06})`}}>{children}</AbsoluteFill>;
	return <AbsoluteFill style={{clipPath: `circle(${p * 115}% at 50% 42%)`}}>{children}</AbsoluteFill>;
};

const Blinds: React.FC<C> = ({children, presentationProgress: p, presentationDirection, passedProps}) => {
	if (presentationDirection === 'exiting') return <AbsoluteFill>{children}</AbsoluteFill>;
	const band = 135;
	const open = Math.min(band, p * band * 1.02);
	const mask = `repeating-linear-gradient(${passedProps.dir > 0 ? 90 : 0}deg, #000 0px, #000 ${open}px, transparent ${open}px, transparent ${band}px)`;
	return <AbsoluteFill style={{WebkitMaskImage: mask, maskImage: mask}}>{children}</AbsoluteFill>;
};

const custom = (component: React.FC<C>, props: P): TransitionPresentation<P> => ({component, props});

export function presentationFor(kind: TransitionKind, dir: number, color: string): TransitionPresentation<any> {
	switch (kind) {
		case 'whip':
			return custom(Whip, {dir, color});
		case 'flash':
			return custom(Flash, {dir, color});
		case 'zoom':
			return custom(Zoom, {dir, color});
		case 'iris':
			return custom(Iris, {dir, color});
		case 'blinds':
			return custom(Blinds, {dir, color});
		case 'slide':
			return slide({direction: dir > 0 ? 'from-right' : 'from-left'});
		case 'push':
			return slide({direction: dir > 0 ? 'from-bottom' : 'from-top'});
		case 'wipe':
		default:
			return wipe({direction: dir > 0 ? 'from-bottom-left' : 'from-top-right'});
	}
}

export const timingFor = (frames: number, smooth: boolean) =>
	linearTiming({durationInFrames: frames, easing: smooth ? Easing.bezier(0.65, 0, 0.35, 1) : Easing.bezier(0.8, 0, 0.2, 1)});
