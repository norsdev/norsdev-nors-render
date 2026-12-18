// The whole cartoon Short as ONE composition: cartoon scenes joined by a TransitionSeries (smear, iris,
// pop, slide), the continuous mascot on top, word-synced captions above that, one narration track
// with music ducked under the voice, and short synthesized sound effects.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import {TransitionSeries} from '@remotion/transitions';
import type {NorsProps} from '../types';
import {family, fontsDone} from '../lib/fonts';
import {plan} from './plan';
import {CartoonScene} from './CartoonScene';
import {MascotLayer} from './MascotLayer';
import {CartoonCaptions} from './CartoonCaptions';
import {presentationFor, timingFor} from './transitions';
import {ZONE} from './theme';

export const CartoonShort: React.FC<NorsProps> = (props) => {
	const {scenes} = useMemo(() => plan(props), [props]);
	const [handle] = useState(() => delayRender('NORS cartoon fonts'));
	const [ready, setReady] = useState(false);
	useEffect(() => {
		family('LilitaOne');
		family('Fredoka');
		fontsDone().then(() => {
			setReady(true);
			continueRender(handle);
		});
	}, [handle]);
	const total = props.totalFrames;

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

	const cues = useMemo(() => {
		const c: {sfx: string; f: number; vol: number}[] = [];
		if (!props.sfx) return c;
		scenes.forEach((s, i) => {
			if (i > 0) c.push({sfx: scenes[i - 1].after?.kind === 'smear' ? 'whip' : 'swoosh', f: Math.max(0, s.from - 2), vol: 0.26});
			if (s.props.length || s.number || s.footage) c.push({sfx: 'pop', f: s.from + 8, vol: 0.22});
			if (s.fx === 'sparkle') c.push({sfx: 'shimmer', f: s.from + 10, vol: 0.18});
		});
		return c.filter((x) => x.f < total - 5);
	}, [scenes, props.sfx, total]);

	const items: React.ReactNode[] = [];
	scenes.forEach((s, i) => {
		items.push(
			<TransitionSeries.Sequence key={`s${i}`} durationInFrames={s.seqDur} name={`${i} ${s.bg}`} premountFor={20}>
				<CartoonScene s={s} />
			</TransitionSeries.Sequence>,
		);
		const a = s.after;
		if (!a || i === scenes.length - 1) return;
		items.push(<TransitionSeries.Transition key={`t${i}`} timing={timingFor(a.frames, a.kind)} presentation={presentationFor(a.kind, a.dir, scenes[i + 1].mascotX, ZONE.ground - 250)} />);
	});

	const mv = props.musicVolume ?? 0.14;
	return (
		<AbsoluteFill style={{background: '#7CD4FF'}}>
			{ready ? <TransitionSeries>{items}</TransitionSeries> : null}
			{ready ? <MascotLayer scenes={scenes} words={props.words} seed={props.seed} /> : null}
			{ready ? <CartoonCaptions words={props.words} total={total} /> : null}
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
				<Sequence key={`c${i}`} from={c.f} durationInFrames={Math.min(60, total - c.f)} layout="none" name={`sfx ${c.sfx}`}>
					<Audio src={staticFile(`sfx/${c.sfx}.wav`)} volume={c.vol} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
