// Word-by-word captions, 1–2 words per page, about 5% of the screen height.
// Approach follows remotion-dev/template-tiktok (pages built from word timings,
// the spoken word highlighted); written for NORS. Always inside y 1250–1500,
// clear of the 250 px top and 380 px bottom zones.
import React, {useMemo} from 'react';
import {AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor, type Look} from '../lib/look';
import {fitSize} from '../lib/ui';
import type {Word} from '../types';

type Page = {from: number; to: number; words: Word[]};

const BASE = 96; // ≈ 5% of 1920
const MAX_W = 900;

export function toPages(words: Word[], total: number): Page[] {
	const pages: Page[] = [];
	let cur: Word[] = [];
	const flush = () => {
		if (cur.length) pages.push({from: cur[0].f, to: cur[cur.length - 1].e, words: cur});
		cur = [];
	};
	for (const w of words) {
		const text = w.w.trim();
		if (!text) continue;
		const prev = cur[cur.length - 1];
		const long = text.replace(/[^\p{L}\p{N}]/gu, '').length >= 9;
		if (prev && (cur.length >= 2 || w.f - prev.e > 9 || /[.!?,;:]$/.test(prev.w) || long || prev.w.replace(/[^\p{L}\p{N}]/gu, '').length >= 9)) flush();
		cur.push({...w, w: text});
	}
	flush();
	// each page stays up until the next one starts (short gaps), or a little after its last word
	for (let i = 0; i < pages.length; i++) {
		const next = pages[i + 1];
		const end = next ? Math.min(next.from, pages[i].to + 12) : Math.min(total, pages[i].to + 15);
		pages[i].to = Math.max(pages[i].from + 6, end);
	}
	return pages;
}

const clean = (w: string) => w.replace(/[“”"*_]/g, '').replace(/[,;:]$/, '');

const PageView: React.FC<{page: Page; look: Look}> = ({page, look}) => {
	const frame = useCurrentFrame(); // relative to page start
	const {fps} = useVideoConfig();
	const abs = page.from + frame;
	const font = look.caption;
	const caps = FONTS[font].caps || look.captionStyle === 'box' || look.captionStyle === 'stroke';
	const text = page.words.map((w) => clean(w.w)).join(' ');
	const size = Math.min(BASE, fitSize(text, MAX_W - 60, font, BASE, 60, caps));
	const pop = spring({frame, fps, config: {damping: 13, stiffness: 260, mass: 0.5}});
	const st = look.captionStyle;
	const pill = st === 'pill';
	return (
		<AbsoluteFill style={{alignItems: 'center'}}>
			<div
				style={{
					position: 'absolute',
					top: look.captionY - size * 0.75,
					display: 'flex',
					gap: size * 0.26,
					alignItems: 'center',
					padding: pill ? `${size * 0.16}px ${size * 0.4}px` : 0,
					borderRadius: pill ? size : 0,
					background: pill ? alpha(look.dark ? '#000000' : '#FFFFFF', 0.72) : 'transparent',
					transform: `scale(${0.82 + pop * 0.18}) translateY(${(1 - pop) * 18}px)`,
					maxWidth: MAX_W,
				}}
			>
				{page.words.map((w, i) => {
					const active = abs >= w.f && abs < Math.max(w.e, w.f + 4);
					const said = abs >= w.f;
					const base = look.dark || st === 'stroke' || st === 'shadow' ? '#FFFFFF' : look.ink;
					let color = said ? base : alpha(base, st === 'pill' ? 0.55 : 0.75);
					let bg = 'transparent';
					if (active) {
						if (st === 'box' || st === 'marker') {
							bg = look.accent;
							color = onColor(look.accent);
						} else color = look.accent;
					}
					return (
						<span
							key={i}
							style={{
								fontFamily: family(font),
								fontWeight: Math.max(FONTS[font].weight, 800),
								fontSize: size,
								lineHeight: 1.1,
								textTransform: caps ? 'uppercase' : 'none',
								letterSpacing: caps ? '0.01em' : '-0.01em',
								color,
								background: bg,
								padding: st === 'box' || st === 'marker' ? `0 ${size * 0.16}px` : 0,
								borderRadius: st === 'box' ? size * 0.16 : st === 'marker' ? 4 : 0,
								transform: st === 'marker' && active ? 'rotate(-2deg)' : undefined,
								WebkitTextStroke: st === 'stroke' ? `${Math.round(size * 0.1)}px #000` : undefined,
								paintOrder: 'stroke fill',
								textShadow:
									st === 'shadow' || st === 'stroke'
										? `0 ${size * 0.05}px ${size * 0.18}px rgba(0,0,0,0.65)`
										: look.dark && st !== 'pill'
											? `0 ${size * 0.04}px ${size * 0.14}px rgba(0,0,0,0.55)`
											: undefined,
								whiteSpace: 'nowrap',
							}}
						>
							{clean(w.w)}
						</span>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

export const Captions: React.FC<{words: Word[]; look: Look; total: number}> = ({words, look, total}) => {
	const pages = useMemo(() => toPages(words, total), [words, total]);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{pages.map((p, i) => (
				<Sequence key={i} from={p.from} durationInFrames={p.to - p.from} layout="none" name={`cap ${i}`}>
					<PageView page={p} look={look} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
