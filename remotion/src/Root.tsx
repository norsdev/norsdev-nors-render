import React from 'react';
import {Composition} from 'remotion';
import {NorsShort} from './NorsShort';
import type {NorsProps, TutorialProps} from './types';
import {TutorialShort} from './tutorial/TutorialShort';

// Preview props for Remotion Studio; real renders pass public/job/props.json.
const sample: NorsProps = {
	fps: 30,
	width: 1080,
	height: 1920,
	totalFrames: 150,
	seed: 'SAMPLE-0',
	scenes: [
		{from: 0, dur: 75, step: {say: 'Contoh kalimat pembuka yang singkat.', headline: {text: 'Contoh kalimat pembuka', em: ['pembuka']}, bg: 'sky', props: ['star'], pose: 'wave', mood: 'wow', bubble: 'Halo!'}, words: []},
		{from: 75, dur: 75, step: {say: 'Contoh angka netral.', caption: 'Contoh angka', hl: 'angka', bg: 'nature', props: ['chart'], pose: 'point', mood: 'happy'}, words: []},
	],
	words: [],
	narration: '',
	sfx: false,
};

const tutorialSample: TutorialProps = {
	fps: 30,
	width: 1080,
	height: 1920,
	totalFrames: 150,
	seed: 'SAMPLE-T',
	words: [],
	narration: '',
	sfx: false,
	screen: 'job/screen_timed.mp4',
	phases: [
		{role: 'hook', from: 0, dur: 45, pose: 'wave', mood: 'wow'},
		{role: 'step', step: 1, from: 45, dur: 60, pose: 'point', mood: 'happy'},
		{role: 'cta', from: 105, dur: 45, pose: 'cheer', mood: 'happy'},
	],
	badges: ['Langkah satu', 'Langkah dua', 'Langkah tiga'],
	hook: {text: 'Contoh judul hook', em: ['hook'], until: 45},
	endCard: {url: 'contoh.example/alat', line: 'gratis', from: 105},
	taps: [],
};

export const RemotionRoot: React.FC = () => (
	<>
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
	<Composition
		id="Tutorial"
		component={TutorialShort as unknown as React.FC<Record<string, unknown>>}
		width={1080}
		height={1920}
		fps={30}
		durationInFrames={150}
		defaultProps={tutorialSample as unknown as Record<string, unknown>}
		calculateMetadata={({props}) => {
			const p = props as unknown as TutorialProps;
			return {durationInFrames: Math.max(1, p.totalFrames), fps: p.fps || 30, width: 1080, height: 1920};
		}}
	/>
	</>
);
