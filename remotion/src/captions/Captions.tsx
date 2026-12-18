// Word-synced captions: pages of 1-3 words built from the exact word timings, the spoken word
// lit as it is said. Paging follows the approach of remotion-dev/template-tiktok; the four
// looks (marker card, glass pill, black block, lower-third) belong to the style families.
// Always inside y 1230-1500, clear of the 250 px top and 380 px bottom Shorts UI zones.
import React, {useMemo} from 'react';
import {AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor, type Look} from '../lib/look';
import {breakLines, fitSize} from '../lib/ui';
import type {Word} from '../types';

type Page = {from: number; to: number; words: Word[]};

const BASE = 94;
const MAX_W = 900;

export function toPages(words: Word[], total: number, maxChars = 18): Page[] {
	const pages: Page[] = [];
	let cur: Word[] = [];
	const flush = () => {
		if (cur.length) pages.push({from: cur[0].f, to: cur[cur.length - 1].e, words: cur});
		cur = [];
	};
	const len = (ws: Word[]) => ws.reduce((a, w) => a + w.w.length + 1, 0);
	for (const w of words) {
		const text = w.w.trim();
		if (!text) continue;
		const prev = cur[cur.length - 1];
		if (prev && (cur.length >= 3 || w.f - prev.e > 9 || /[.!?,;:]$/.test(prev.w) || len(cur) + text.length > maxChars)) flush();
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
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const abs = page.from + frame;
	const font = look.caption;
	const st = look.captionStyle;
	const caps = FONTS[font].caps || st === 'block';
	const words = page.words.map((w) => clean(w.w));
	// one line unless it cannot fit; size from the real glyph widths
	const size = Math.min(BASE, fitSize(words.join(' '), MAX_W - (st === 'lower' ? 40 : 120), font, BASE + 6, 58, caps));
	const pop = spring({frame, fps, config: {damping: 13, stiffness: 280, mass: 0.5}});
	const y = st === 'lower' ? 1370 : st === 'block' ? 1340 : 1330;
	const wrap: React.CSSProperties =
		st === 'marker' ? {background: look.card, border: `${look.border}px solid ${look.line}`, boxShadow: `8px 8px 0 ${look.line}`, borderRadius: 8, padding: `${size * 0.16}px ${size * 0.36}px ${size * 0.2}px`}
		: st === 'glass' ? {background: alpha(look.bg, 0.62), border: `2px solid ${alpha(look.ink, 0.22)}`, borderRadius: 999, padding: `${size * 0.14}px ${size * 0.5}px ${size * 0.18}px`, backdropFilter: 'blur(16px)', boxShadow: `0 0 50px ${alpha(look.accent, 0.25)}`}
		: st === 'block' ? {background: '#0A0A0A', padding: `${size * 0.04}px ${size * 0.34}px ${size * 0.1}px`, boxShadow: `10px 10px 0 ${look.accent}`}
		: {padding: 0};
	return (
		<AbsoluteFill style={{alignItems: 'center'}}>
			<div style={{position: 'absolute', top: y - size * 0.8, display: 'flex', gap: size * (st === 'glass' ? 0.3 : 0.24), alignItems: 'center', whiteSpace: 'nowrap', maxWidth: MAX_W + 40, transform: `scale(${0.8 + pop * 0.2}) translateY(${(1 - pop) * 22}px) rotate(${st === 'block' ? (page.from % 2 ? 1.2 : -1.2) : 0}deg)`, ...wrap}}>
				{page.words.map((w, i) => {
					const active = abs >= w.f - 1 && abs < Math.max(w.e, w.f + 4);
					const said = abs >= w.f - 1;
					let color = st === 'marker' ? look.cardInk : st === 'block' ? '#FFFFFF' : look.ink;
					if (st === 'lower') color = '#FFFFFF';
					if (!said) color = alpha(color, st === 'lower' ? 0.6 : 0.5);
					let bg = 'transparent';
					let tx = 'none';
					let scale = 1;
					if (active) {
						if (st === 'marker') {
							bg = look.accent;
							color = onColor(look.accent);
						} else if (st === 'block') {
							bg = look.accent;
							color = onColor(look.accent);
							tx = 'rotate(-2deg)';
						} else if (st === 'glass') {
							color = look.accent;
							scale = 1.05;
						} else color = look.accent;
					}
					const pad = st === 'marker' || st === 'block';
					return (
						<span
							key={i}
							style={{
								position: 'relative',
								fontFamily: family(font),
								fontWeight: Math.max(FONTS[font].weight, 800),
								fontSize: size,
								lineHeight: 1.12,
								textTransform: caps ? 'uppercase' : 'none',
								letterSpacing: caps ? '0.01em' : '-0.01em',
								color,
								background: bg,
								padding: pad ? `0 ${size * 0.14}px` : 0,
								borderRadius: st === 'marker' ? 4 : 0,
								transform: `${tx === 'none' ? '' : tx} scale(${scale})`,
								textShadow: st === 'lower' ? `0 ${size * 0.04}px ${size * 0.2}px rgba(0,0,0,0.75), 0 2px 4px rgba(0,0,0,0.6)` : st === 'glass' && active ? `0 0 ${size * 0.4}px ${alpha(look.accent, 0.8)}` : undefined,
								display: 'inline-block',
							}}
						>
							{words[i]}
							{st === 'lower' && active ? <span style={{position: 'absolute', left: 0, right: 0, bottom: -size * 0.06, height: Math.max(5, size * 0.07), background: look.accent}} /> : null}
						</span>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

export const Captions: React.FC<{words: Word[]; look: Look; total: number}> = ({words, look, total}) => {
	const pages = useMemo(() => toPages(words, total, look.captionStyle === 'block' ? 15 : 19), [words, total, look.captionStyle]);
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			{look.captionStyle === 'lower' ? <AbsoluteFill style={{background: 'linear-gradient(180deg, transparent 0%, transparent 62%, rgba(0,0,0,0.55) 74%, rgba(0,0,0,0.0) 86%)'}} /> : null}
			{pages.map((p, i) => (
				<Sequence key={i} from={p.from} durationInFrames={p.to - p.from} layout="none" name={`cap ${i}`}>
					<PageView page={p} look={look} />
				</Sequence>
			))}
		</AbsoluteFill>
	);
};
