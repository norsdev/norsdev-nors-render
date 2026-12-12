// Text-led scenes: statement, kinetic typography, fact card, quiz, before/after.
// The word-by-word marker highlight is adapted from reactvideoeditor "text-highlight" (MIT).
import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, mix, onColor} from '../lib/look';
import {CONTENT_W, Icon, Kicker, RiseText, clamp, ease, fitSize, iconFor, useIn} from '../lib/ui';
import {Content, Stage, lineOf, useHook, type SceneProps} from './common';

const sizeFor = (text: string, look: SceneProps['look'], max: number, lines = 3) => {
	// aim for `lines` lines: measure the longest of the line chunks (and the longest word)
	const words = text.split(' ');
	const per = Math.ceil(words.length / lines);
	const chunks = Array.from({length: lines}, (_, i) => words.slice(i * per, (i + 1) * per).join(' ')).filter(Boolean);
	const caps = FONTS[look.display].caps;
	return Math.min(max, ...[...chunks, ...words].map((c) => fitSize(c, CONTENT_W * 0.94, look.display, max, 56, caps)));
};

export const Statement: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {hook, d, punch} = useHook(s);
	const {text, em} = lineOf(s.step);
	const icon = iconFor(text + ' ' + (s.step.say ?? ''));
	const size = sizeFor(text, look, hook ? 190 : 160, text.split(' ').length >= 4 ? 3 : 2);
	const v = s.variant;
	const iconIn = useIn(d(2), look.motion === 'snappy');
	const big = em[0] ?? '';
	return (
		<Stage s={s} look={look} seed={seed}>
			{v === 3 && big ? (
				<div
					style={{
						position: 'absolute',
						top: 520,
						left: -40,
						right: -40,
						textAlign: 'center',
						fontFamily: family(look.display),
						fontWeight: FONTS[look.display].weight,
						fontSize: Math.min(520, fitSize(big, 1200, look.display, 520, 120, FONTS[look.display].caps)),
						lineHeight: 1,
						textTransform: FONTS[look.display].caps ? 'uppercase' : 'none',
						color: 'transparent',
						WebkitTextStroke: `3px ${alpha(look.accent, 0.35)}`,
						transform: `translateX(${interpolate(frame, [0, s.seqDur], [40, -40])}px)`,
						whiteSpace: 'nowrap',
					}}
				>
					{big}
				</div>
			) : null}
			<Content align={look.align === 'center' && v !== 1 ? 'center' : 'flex-start'} style={{transform: `scale(${punch})`}}>
				{v === 1 ? (
					<div style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 40, color: look.accent, marginBottom: 26, letterSpacing: '0.1em'}}>
						{String(s.index + 1).padStart(2, '0')}
					</div>
				) : icon && v !== 3 ? (
					<div
						style={{
							width: 150,
							height: 150,
							borderRadius: look.radius >= 28 ? 75 : look.radius,
							background: alpha(look.accent, 0.14),
							border: `3px solid ${alpha(look.accent, 0.5)}`,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							marginBottom: 46,
							transform: `scale(${iconIn}) rotate(${(1 - iconIn) * -25}deg)`,
						}}
					>
						<Icon name={icon} size={92} color={look.accent} stroke={1.7} draw={interpolate(frame, [d(4), d(20)], [0, 1], clamp)} />
					</div>
				) : null}
				<div
					style={
						v === 2
							? {background: look.bg2, padding: '56px 52px', borderRadius: look.radius, transform: `rotate(${look.tilt}deg)`, boxShadow: `0 30px 80px ${alpha('#000000', 0.35)}`, border: `2px solid ${alpha(look.ink, 0.08)}`}
							: v === 1
								? {borderLeft: `12px solid ${look.accent}`, paddingLeft: 40}
								: {}
					}
				>
					<RiseText text={text} em={em} look={look} size={size} delay={d(4)} stagger={hook ? 1.5 : 2.5} align={v === 1 ? 'left' : undefined} width={v === 2 ? CONTENT_W - 104 : v === 1 ? CONTENT_W - 52 : CONTENT_W} />
				</div>
			</Content>
		</Stage>
	);
};

export const Kinetic: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const {hook, d, punch} = useHook(s);
	const k = (s.step as any).kinetic ?? {};
	const balanced = (t: string) => {
		const w = t.split(' ');
		const n = w.length <= 3 ? 1 : w.length <= 6 ? 2 : 3;
		const per = Math.ceil(w.length / n);
		return Array.from({length: n}, (_, i) => w.slice(i * per, (i + 1) * per).join(' ')).filter(Boolean);
	};
	const lines: string[] = (Array.isArray(k.lines) && k.lines.length ? k.lines : balanced(lineOf(s.step).text)).map(String).slice(0, 3);
	const em: string[] = (k.em ?? lineOf(s.step).em).map(String);
	const icon = k.icon || iconFor(lines.join(' '));
	const bad = Boolean(k.bad);
	const accent = bad ? look.danger : look.accent;
	const caps = FONTS[look.display].caps;
	const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), '');
	const size = Math.min(hook ? 190 : 170, fitSize(longest, CONTENT_W / 1.08, look.display, 190, 56, caps));
	const iconP = useIn(d(0), look.motion === 'snappy', 160);
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align={look.align === 'center' ? 'center' : 'flex-start'} style={{transform: `scale(${punch})`}}>
				{icon ? (
					<div style={{marginBottom: 40, transform: `translateY(${(1 - iconP) * 60}px) scale(${0.6 + iconP * 0.4})`, opacity: iconP}}>
						<Icon name={icon} size={170} color={accent} stroke={1.5} draw={interpolate(frame, [d(2), d(22)], [0, 1], clamp)} />
					</div>
				) : null}
				{lines.map((line, i) => {
					const p = spring({frame: frame - d(4 + i * 5), fps, config: {damping: 16, stiffness: 170}});
					const isHot = line.split(' ').some((w) => em.some((e) => e && w.toLowerCase().includes(String(e).toLowerCase())));
					return (
						<div key={i} style={{overflow: 'hidden', width: CONTENT_W, textAlign: look.align}}>
							<div
								style={{
									fontFamily: family(look.display),
									fontWeight: FONTS[look.display].weight,
									fontSize: size * (isHot ? 1.08 : 0.92),
									lineHeight: 1.04,
									textTransform: caps ? 'uppercase' : 'none',
									letterSpacing: caps ? '0.01em' : '-0.025em',
									color: isHot ? accent : look.ink,
									transform: `translateX(${(1 - p) * (i % 2 ? 120 : -120)}px)`,
									opacity: p,
									whiteSpace: 'nowrap',
								}}
							>
								{line}
							</div>
						</div>
					);
				})}
			</Content>
		</Stage>
	);
};

export const Fact: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {d, punch} = useHook(s);
	const im = (s.step as any).image ?? {};
	const subject = String(im.caption || im.wiki || lineOf(s.step).text).slice(0, 40);
	const data: string[] = (Array.isArray(im.data) ? im.data : []).map(String).slice(0, 3);
	const icon = iconFor(subject + ' ' + (s.step.say ?? '')) ?? 'globe';
	const size = Math.min(150, fitSize(subject, CONTENT_W, look.display, 150, 60, FONTS[look.display].caps));
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start" style={{transform: `scale(${punch})`}}>
				<Kicker text={(s.step.tone && /kaget/.test(String(s.step.tone)) ? 'Fakta' : 'Tahukah kamu') as string} look={look} delay={d(0)} />
				<div style={{height: 26}} />
				<RiseText text={subject} look={look} size={size} delay={d(4)} align="left" em={lineOf(s.step).em} marker={false} />
				<div style={{display: 'flex', flexDirection: 'column', gap: 22, marginTop: 50, width: CONTENT_W}}>
					{data.map((t, i) => {
						const p = interpolate(frame, [d(12 + i * 7), d(24 + i * 7)], [0, 1], {...clamp, easing: ease});
						return (
							<div
								key={i}
								style={{
									display: 'flex',
									alignItems: 'center',
									gap: 22,
									padding: '24px 30px',
									borderRadius: look.radius,
									background: alpha(look.ink, look.dark ? 0.07 : 0.06),
									border: `2px solid ${alpha(look.accent, 0.35)}`,
									transform: `translateX(${(1 - p) * 140}px)`,
									opacity: p,
								}}
							>
								<Icon name={i === 0 ? icon : 'check'} size={52} color={look.accent} />
								<span style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 50, color: look.ink}}>{t}</span>
							</div>
						);
					})}
				</div>
			</Content>
		</Stage>
	);
};

export const Quiz: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const q = (s.step as any).quiz ?? {};
	const question = String(q.q ?? lineOf(s.step).text);
	const yes = q.answer !== false && q.answer !== 'false';
	const at = Math.round(s.dur * 0.6);
	const p = spring({frame: frame - at, fps, config: {damping: 9, stiffness: 160}});
	const size = Math.min(130, fitSize(question.slice(0, 22), CONTENT_W, look.display, 130, 60, FONTS[look.display].caps));
	const c = yes ? look.good : look.danger;
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content>
				<RiseText text={question} look={look} size={size} delay={4} align="center" marker={false} />
				<div
					style={{
						marginTop: 120,
						padding: '22px 60px',
						border: `8px solid ${c}`,
						color: c,
						borderRadius: look.radius,
						fontFamily: family(look.display),
						fontWeight: FONTS[look.display].weight,
						fontSize: Math.min(130, fitSize(yes ? 'Benar' : 'Mitos', CONTENT_W * 0.6, look.display, 130, 70, true)),
						textTransform: 'uppercase',
						transform: `scale(${interpolate(p, [0, 1], [2.2, 1])}) rotate(${-8 + (1 - p) * -10}deg)`,
						opacity: frame >= at ? Math.min(1, p * 1.5) : 0,
					}}
				>
					{yes ? 'Benar' : 'Mitos'}
				</div>
			</Content>
		</Stage>
	);
};

export const Split: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const w = (s.step as any).wipe ?? {};
	const before = String(w.before ?? '');
	const after = String(w.after ?? '');
	const x = interpolate(frame, [Math.round(s.dur * 0.25), Math.round(s.dur * 0.55)], [0, 1], {...clamp, easing: ease});
	const half = (label: string, text: string, color: string, p: number) => (
		<div style={{flex: 1, padding: '48px 52px', minHeight: 300, borderRadius: look.radius, background: alpha(color, 0.12), border: `3px solid ${alpha(color, 0.6)}`, opacity: p, transform: `translateY(${(1 - p) * 60}px)`}}>
			<div style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 38, letterSpacing: '0.14em', textTransform: 'uppercase', color}}>{label}</div>
			<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(130, fitSize(text, CONTENT_W - 110, look.display, 130, 60, FONTS[look.display].caps)), lineHeight: 1.05, color: look.ink, marginTop: 18, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none'}}>{text}</div>
		</div>
	);
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content>
				<div style={{display: 'flex', flexDirection: 'column', gap: 40, width: CONTENT_W}}>
					{half('Dulu', before, look.muted, interpolate(frame, [4, 16], [0, 1], clamp))}
					{half('Sekarang', after, look.accent, x)}
				</div>
			</Content>
		</Stage>
	);
};


