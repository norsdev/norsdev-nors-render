// Word-synced captions in a rounded, bold, playful font (Fredoka), white with a thick navy outline, the word
// being said pops in yellow. Always inside y 1330-1500: below the mascot's feet, above the Shorts UI.
import React, {useMemo} from 'react';
import {AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {family} from '../lib/fonts';
import {fitSize} from '../lib/ui';
import {toPages} from '../captions/Captions';
import {INK, C, ZONE, wobble} from './theme';
import type {Word} from '../types';

const CY = (ZONE.cap.top + ZONE.cap.bottom) / 2;

const Page: React.FC<{page: ReturnType<typeof toPages>[number]}> = ({page}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const abs = page.from + frame;
	const words = page.words.map((w) => w.w.replace(/[“”"*_]/g, '').replace(/[,;:]$/, ''));
	const size = Math.min(104, fitSize(words.join(' '), 880, 'Fredoka', 110, 60, false));
	const pop = spring({frame, fps, config: {damping: 10, stiffness: 260, mass: 0.5}});
	return (
		<AbsoluteFill style={{alignItems: 'center'}}>
			<div style={{position: 'absolute', top: CY - size * 0.62, display: 'flex', gap: size * 0.4, alignItems: 'center', whiteSpace: 'nowrap', transform: `scale(${0.7 + Math.min(1.15, pop) * 0.3}) translateY(${(1 - Math.min(1, pop)) * 26}px)`}}>
				{page.words.map((w, i) => {
					const said = abs >= w.f - 1;
					const active = said && abs < Math.max(w.e, w.f + 5);
					const k = wobble(abs - w.f, 5, 1.2);
					const sc = active ? 1.1 + k * 0.08 : 1;
					return (
						<span
							key={i}
							style={{
								display: 'inline-block',
								fontFamily: family('Fredoka'),
								fontWeight: 700,
								fontSize: size,
								lineHeight: 1.1,
								color: active ? C.sun : said ? '#fff' : '#D8E3FF',
								WebkitTextStroke: `${size * 0.19}px ${INK}`,
								paintOrder: 'stroke fill',
								strokeLinejoin: 'round',
								textShadow: `0 ${size * 0.08}px 0 ${INK}`,
								transform: `scale(${sc}) rotate(${active ? -2 : 0}deg)`,
								transformOrigin: '50% 70%',
							}}
						>
							{words[i]}
						</span>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

export const CartoonCaptions: React.FC<{words: Word[]; total: number}> = ({words, total}) => {
	const pages = useMemo(() => toPages(words, total, 17), [words, total]);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{pages.map((p, i) => (
				<Sequence key={i} from={p.from} durationInFrames={p.to - p.from} layout="none" name={`cap ${i}`}>
					<Page page={p} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
