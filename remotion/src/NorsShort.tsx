// The whole Short as ONE composition: designed scenes joined by a TransitionSeries,
// one continuous narration track, music ducked under the voice, synthesized SFX on
// cuts and reveals, word captions on top, light leaks on a few cuts, film grain.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import {TransitionSeries} from '@remotion/transitions';
import {LightLeak} from '@remotion/light-leaks';
import type {NorsProps} from './types';
import {makeLook} from './lib/look';
import {plan, type Kind} from './lib/plan';
import {Captions} from './captions/Captions';
import {presentationFor, timingFor} from './transitions';
import {Grain} from './lib/ui';
import {family, fontsDone} from './lib/fonts';
import type {SceneProps} from './scenes/common';
import {MediaScene} from './scenes/MediaScene';
import {TypeScene} from './scenes/TypeScene';
import {CartoonShort} from './cartoon/CartoonShort';
import {StatScene, BarsScene, StepsScene, QuizScene, SplitScene} from './scenes/DataScenes';

const SCENES: Record<Kind, React.FC<SceneProps>> = {
	media: MediaScene,
	type: TypeScene,
	stat: StatScene,
	bars: BarsScene,
	steps: StepsScene,
	quiz: QuizScene,
	split: SplitScene,
};

/** Cartoon is the default; `style: 'legacy'` keeps the four older style families for comparison. */
export const NorsShort: React.FC<NorsProps> = (props) => (props.style === 'legacy' ? <LegacyShort {...props} /> : <CartoonShort {...props} />);

const LegacyShort: React.FC<NorsProps> = (props) => {
	const look = useMemo(() => makeLook(props.seed, props.storyLook), [props.seed, props.storyLook]);
	const {scenes, cues} = useMemo(() => plan(props, look), [props, look]);
	// hold the first frame until this video's fonts are in, so text fitting measures real glyphs
	const [handle] = useState(() => delayRender('NORS fonts'));
	const [ready, setReady] = useState(false);
	useEffect(() => {
		family(look.display);
		family(look.caption);
		family(look.body);
		fontsDone().then(() => {
			setReady(true);
			continueRender(handle);
		});
	}, [handle, look]);
	const total = props.totalFrames;

	// speaking mask for music ducking (1 while a word is spoken, smoothed)
	const speaking = useMemo(() => {
		const m = new Float32Array(total + 1);
		for (const w of props.words) for (let f = Math.max(0, w.f - 4); f <= Math.min(total, w.e + 6); f++) m[f] = 1;
		const out = new Float32Array(total + 1);
		let v = 0;
		for (let f = 0; f <= total; f++) {
			v += (m[f] - v) * (m[f] > v ? 0.35 : 0.08);
			out[f] = v;
		}
		return out;
	}, [props.words, total]);

	const mv = props.musicVolume ?? 0.14;
	const items: React.ReactNode[] = [];
	scenes.forEach((s, i) => {
		const Scene = SCENES[s.kind];
		items.push(
			<TransitionSeries.Sequence key={`s${i}`} durationInFrames={s.seqDur} name={`${i} ${s.kind}`} premountFor={20}>
				<Scene s={s} look={look} seed={props.seed} />
			</TransitionSeries.Sequence>,
		);
		const a = s.after;
		if (!a || i === scenes.length - 1) return;
		if (a.kind === 'leak') {
			items.push(
				<TransitionSeries.Overlay key={`o${i}`} durationInFrames={a.frames}>
					<AbsoluteFill style={{mixBlendMode: 'screen', opacity: look.dark ? 0.9 : 0.7}}>
						<LightLeak seed={a.seed} hueShift={a.hue} />
					</AbsoluteFill>
				</TransitionSeries.Overlay>,
			);
		} else {
			items.push(
				<TransitionSeries.Transition key={`t${i}`} timing={timingFor(a.frames, look.motion === 'smooth')} presentation={presentationFor(a.kind, a.dir, look.family === 'brutal' ? '#FFFFFF' : look.dark ? '#FFFFFF' : look.accent)} />,
			);
		}
	});

	return (
		<AbsoluteFill style={{background: look.bg}}>
			{ready ? <TransitionSeries>{items}</TransitionSeries> : null}
			{ready ? <Captions words={props.words} look={look} total={total} /> : null}
			{look.grain > 0 ? <Grain amount={look.grain} dark={look.dark} /> : null}
			{props.narration ? <Audio src={staticFile(props.narration)} volume={1} /> : null}
			{props.music ? (
				<Audio
					src={staticFile(props.music)}
					loop
					volume={(f) => {
						const fade = interpolate(f, [0, 20, total - 45, total], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
						return mv * fade * (1 - 0.55 * (speaking[Math.min(total, f)] ?? 0));
					}}
				/>
			) : null}
			{cues.map((c, i) => (
				<Sequence key={`c${i}`} from={c.f} durationInFrames={Math.min(90, total - c.f)} layout="none" name={`sfx ${c.sfx}`}>
					<Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={c.vol} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
