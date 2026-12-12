import React from 'react';
import {Composition} from 'remotion';
import {NorsShort} from './NorsShort';
import type {NorsProps} from './types';

// Preview props for Remotion Studio; real renders pass public/job/props.json.
const sample: NorsProps = {
	fps: 30,
	width: 1080,
	height: 1920,
	totalFrames: 150,
	seed: 'SAMPLE',
	scenes: [
		{from: 0, dur: 75, step: {say: 'Baterai ponsel kamu ternyata paling awet di 20 sampai 80 persen.', headline: {text: 'Baterai paling awet di 20–80%', em: ['20–80%']}}, words: []},
		{from: 75, dur: 75, step: {say: 'Pengisian sampai penuh mempercepat keausan.', number: {value: '80%', label: 'batas aman pengisian'}}, words: []},
	],
	words: [],
	narration: '',
	sfx: false,
};

export const RemotionRoot: React.FC = () => (
	<Composition
		id="NorsShort"
		component={NorsShort as unknown as React.FC<Record<string, unknown>>}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={150}
		defaultProps={sample as unknown as Record<string, unknown>}
		calculateMetadata={({props}) => {
			const p = props as unknown as NorsProps;
			return {durationInFrames: Math.max(1, p.totalFrames), fps: p.fps || 30, width: 1080, height: 1920};
		}}
	/>
);
