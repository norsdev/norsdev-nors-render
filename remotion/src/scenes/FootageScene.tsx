// Licensed Pixabay footage, used only when it was found relevant and sharp.
// full: 9:16 full-bleed with a slow push-in; window: a framed 16:9 card on the designed background.
import React from 'react';
import {AbsoluteFill, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha} from '../lib/look';
import {CONTENT, CONTENT_W, RiseText, clamp, fitSize} from '../lib/ui';
import {Stage, lineOf, useHook, type SceneProps} from './common';

export const FootageScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const {hook, d} = useHook(s);
	const f = s.footage!;
	const {text, em} = lineOf(s.step, 5);
	const caps = FONTS[look.display].caps;
	if (f.mode === 'full') {
		const z = interpolate(frame, [0, s.seqDur], hook ? [1.14, 1.02] : [1.02, 1.1], clamp);
		const x = interpolate(frame, [0, s.seqDur], [s.variant % 2 ? -18 : 18, 0], clamp);
		const size = Math.min(hook ? 130 : 108, fitSize(text, CONTENT_W, look.display, 130, 56, caps) * 1.4);
		return (
			<AbsoluteFill style={{background: '#000'}}>
				<OffthreadVideo src={staticFile(f.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z}) translateX(${x}px)`}} />
				{/* grade: palette tint + readable top and caption zones */}
				<AbsoluteFill style={{background: `linear-gradient(180deg, ${alpha(look.bg, 0.78)} 0%, ${alpha(look.bg, 0.15)} 34%, transparent 52%, ${alpha('#000000', 0.45)} 78%, ${alpha('#000000', 0.6)} 100%)`}} />
				<AbsoluteFill style={{background: alpha(look.accent, 0.06), mixBlendMode: 'color'}} />
				<div style={{position: 'absolute', top: CONTENT.top + 10, left: CONTENT.left, width: CONTENT_W}}>
					<RiseText text={text} em={em} look={look} size={size} delay={d(3)} stagger={hook ? 1.5 : 2.5} color="#FFFFFF" />
				</div>
			</AbsoluteFill>
		);
	}
	// window mode
	const p = spring({frame: frame - d(2), fps, config: {damping: 15, stiffness: 150}});
	const z = interpolate(frame, [0, s.seqDur], [1.0, 1.08], clamp);
	const cardW = CONTENT_W + 40;
	const cardH = Math.round((cardW * 9) / 16);
	const textTop = s.variant % 2 === 0;
	const size = Math.min(110, fitSize(text, CONTENT_W, look.display, 110, 52, caps) * 1.4);
	return (
		<Stage s={s} look={look} seed={seed}>
			<div style={{position: 'absolute', left: CONTENT.left - 20, top: textTop ? 640 : CONTENT.top + 20, width: cardW, height: cardH, borderRadius: look.radius, overflow: 'hidden', border: `4px solid ${alpha(look.ink, 0.9)}`, boxShadow: `0 40px 100px ${alpha('#000000', 0.45)}, 18px 18px 0 ${look.accent}`, transform: `translateY(${(1 - p) * 120}px) rotate(${look.tilt * (1 - p * 0.6)}deg)`, opacity: Math.min(1, p * 1.5)}}>
				<OffthreadVideo src={staticFile(f.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z})`}} />
			</div>
			<div style={{position: 'absolute', left: CONTENT.left, width: CONTENT_W, top: textTop ? CONTENT.top + 20 : CONTENT.top + 60 + cardH}}>
				<RiseText text={text} em={em} look={look} size={size} delay={d(6)} />
			</div>
		</Stage>
	);
};
