// Number- and structure-led scenes: stat, bars, steps (flow / list / table), quiz, before/after.
// Count-up with spring entrance adapted from reactvideoeditor "stat-counter" (MIT).
import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor, textOn} from '../lib/look';
import {reveal, stepRows} from '../lib/plan';
import {CONTENT, CONTENT_W, Frame, Headline, Icon, Kicker, clamp, ease, fitSize, ramp, useIn, wordTimes} from '../lib/ui';
import {Box, Shell, colorOf, lineOf, useLine, type SceneProps} from './common';

/** "8.849 m" / "1,5 juta" / "75%" -> parts for a count-up in Indonesian number style. */
export function parseNumber(raw: string): {pre: string; value: number; decimals: number; post: string} | null {
	const m = raw.trim().match(/^([^\d-]*?)(-?\d[\d.,]*)(.*)$/);
	if (!m) return null;
	let num = m[2];
	let decimals = 0;
	if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(num)) num = num.replace(/\./g, '');
	if (/,\d+$/.test(num)) {
		decimals = num.split(',')[1].length;
		num = num.replace(',', '.');
	} else if (/^\d+\.\d{1,2}$/.test(num)) decimals = num.split('.')[1].length;
	const value = parseFloat(num.replace(/,/g, ''));
	if (!isFinite(value)) return null;
	return {pre: m[1], value, decimals, post: m[3]};
}
const fmt = (v: number, decimals: number) => v.toLocaleString('id-ID', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});

const bodyStyle = (look: SceneProps['look'], size: number, weight = 700): React.CSSProperties => ({fontFamily: family(look.body), fontWeight: weight, fontSize: size, lineHeight: 1.12});

// ───────────────────────── stat ─────────────────────────

export const StatScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const st = s.step as Record<string, any>;
	const rank = st.rank ? `#${String(st.rank.n ?? '').replace(/^#/, '')}` : '';
	const raw = String(st.number?.value ?? st.big?.text ?? rank);
	const label = String(st.number?.label ?? st.big?.sub ?? st.rank?.text ?? lineOf(s.step).text).slice(0, 60);
	const parsed = parseNumber(raw);
	const fam = look.family;
	const caps = FONTS[look.display].caps;
	const start = s.hook ? 2 : 4;
	const end = Math.max(start + 10, Math.round(s.dur * 0.42));
	const t = interpolate(frame, [start, end], [0, 1], {...clamp, easing: ease});
	const finalText = parsed ? `${parsed.pre}${fmt(parsed.value, parsed.decimals)}${parsed.post}` : raw;
	const shown = parsed ? `${parsed.pre}${fmt(parsed.value * t, parsed.decimals)}${parsed.post}` : raw;
	const size = Math.min(s.hook ? 420 : 380, fitSize(finalText, CONTENT_W - (fam === 'brutal' ? 120 : fam === 'night' ? 190 : 0), look.display, 420, parsed ? 120 : 64, caps));
	const pop = spring({frame: frame - start + 2, fps, config: {damping: 11, stiffness: 130}});
	const land = spring({frame: frame - end, fps, config: {damping: 7, stiffness: 240}});
	const bump = 1 + 0.05 * Math.sin(Math.min(1, land) * Math.PI);
	const labelP = ramp(frame, end - 6, end + 8);
	const numBase: React.CSSProperties = {fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: size, lineHeight: 0.98, textTransform: caps ? 'uppercase' : 'none', letterSpacing: caps ? 0 : '-0.045em', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap'};
	const lab = (color: string, extra?: React.CSSProperties): React.ReactNode => (
		<div style={{...bodyStyle(look, Math.min(64, fitSize(label, CONTENT_W, look.body, 64, 40)), 800), color, textAlign: 'center', maxWidth: CONTENT_W, opacity: labelP, transform: `translateY(${(1 - labelP) * 30}px)`, ...extra}}>{label}</div>
	);
	let body: React.ReactNode;
	if (fam === 'poster') {
		const draw = ramp(frame, end, end + 18);
		body = (
			<Box top={360} bottom={1200} style={{justifyContent: 'center', alignItems: 'center'}}>
				<div style={{position: 'relative', transform: `scale(${(0.75 + pop * 0.25) * bump}) rotate(${look.tilt * 0.5}deg)`}}>
					<div style={{...numBase, color: look.ink, padding: '0 40px'}}>{shown}</div>
					<svg style={{position: 'absolute', left: -40, top: -30, width: 'calc(100% + 80px)', height: 'calc(100% + 60px)', overflow: 'visible'}} viewBox="0 0 100 100" preserveAspectRatio="none">
						<ellipse cx={50} cy={52} rx={50} ry={46} fill="none" stroke={look.accent} strokeWidth={9} vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} strokeLinecap="round" transform="rotate(-3 50 50)" />
					</svg>
				</div>
				{lab(look.ink, {marginTop: 70})}
			</Box>
		);
	} else if (fam === 'night') {
		const ring = ramp(frame, start, end);
		body = (
			<Box top={330} bottom={1200} style={{justifyContent: 'center', alignItems: 'center'}}>
				<svg width={900} height={900} style={{position: 'absolute', top: -10, left: -2, opacity: 0.9}} viewBox="0 0 900 900">
					<circle cx={450} cy={450} r={420} fill="none" stroke={alpha(look.ink, 0.07)} strokeWidth={14} />
					<circle cx={450} cy={450} r={420} fill="none" stroke={look.accent} strokeWidth={14} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform="rotate(-90 450 450)" style={{filter: `drop-shadow(0 0 16px ${alpha(look.accent, 0.9)})`}} />
				</svg>
				<div style={{...numBase, backgroundImage: `linear-gradient(120deg, ${look.accent}, ${look.accent2})`, WebkitBackgroundClip: 'text', color: 'transparent', filter: `drop-shadow(0 0 50px ${alpha(look.accent, 0.45)})`, transform: `scale(${(0.7 + pop * 0.3) * bump})`, }}>{shown}</div>
				{lab(look.ink, {marginTop: 40, maxWidth: 700})}
			</Box>
		);
	} else if (fam === 'brutal') {
		body = (
			<Box top={340} bottom={1200} style={{justifyContent: 'center', alignItems: 'center'}}>
				<Frame look={look} style={{padding: '30px 50px 20px', transform: `rotate(${look.tilt}deg) scale(${(0.7 + pop * 0.3) * bump})`}}>
					<div style={{...numBase, color: '#0A0A0A', textShadow: `10px 10px 0 ${look.accent}`}}>{shown}</div>
				</Frame>
				<div style={{...bodyStyle(look, 54, 800), marginTop: 70, background: '#0A0A0A', color: look.bg, padding: '14px 34px', transform: `rotate(${-look.tilt}deg) translateY(${(1 - labelP) * 40}px)`, opacity: labelP, textTransform: 'uppercase', textAlign: 'center', maxWidth: CONTENT_W}}>{label}</div>
			</Box>
		);
	} else {
		const line = ramp(frame, 0, 20);
		body = (
			<Box top={380} bottom={1200} style={{justifyContent: 'center', alignItems: 'flex-start'}}>
				<div style={{width: CONTENT_W * line, height: 3, background: look.accent, marginBottom: 30}} />
				<div style={{...numBase, color: look.ink, fontWeight: 500, transform: `translateX(${(1 - pop) * -60}px)`, opacity: Math.min(1, pop * 1.5)}}>{shown}</div>
				<div style={{width: CONTENT_W * line, height: 3, background: alpha(look.ink, 0.35), margin: '30px 0 34px'}} />
				{lab(look.ink, {textAlign: 'left', ...{fontWeight: 600, letterSpacing: '0.04em'}})}
			</Box>
		);
	}
	return (
		<Shell s={s} look={look} seed={seed}>
			{body}
		</Shell>
	);
};

// ───────────────────────── bars ─────────────────────────

export const BarsScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const st = s.step as Record<string, any>;
	const c = st.compare ?? st.bars ?? {};
	const items: {label: string; sub?: string; value: number; unit?: string; color?: string}[] = (c.items ?? []).slice(0, 4).map((x: any) => ({...x, label: String(x.label ?? '').slice(0, 14), value: Number(x.value) || 0}));
	const max = Math.max(1, ...items.map((x) => x.value));
	const title = String(c.title ?? lineOf(s.step).text).slice(0, 44);
	const fam = look.family;
	const vertical = s.variant % 2 === 1 && items.length <= 3;
	const hOf = fam === 'doc' ? 18 : fam === 'brutal' ? 74 : 56;
	const trackStyle = (col: string): React.CSSProperties =>
		fam === 'poster' ? {border: `3px solid ${look.ink}`, borderRadius: 4, background: look.card}
		: fam === 'night' ? {background: alpha(look.ink, 0.09), borderRadius: 999}
		: fam === 'brutal' ? {border: '6px solid #0A0A0A', background: '#FFFFFF'}
		: {background: alpha(look.ink, 0.14)};
	const fillStyle = (col: string): React.CSSProperties =>
		fam === 'poster' ? {background: `repeating-linear-gradient(135deg, ${col} 0 14px, ${alpha(col, 0.8)} 14px 22px)`}
		: fam === 'night' ? {background: `linear-gradient(90deg, ${alpha(col, 0.6)}, ${col})`, borderRadius: 999, boxShadow: `0 0 28px ${alpha(col, 0.6)}`}
		: fam === 'brutal' ? {background: col}
		: {background: col};
	const numColor = (col: string) => (fam === 'brutal' ? '#0A0A0A' : textOn(col, look.bg, look.ink));
	return (
		<Shell s={s} look={look} seed={seed}>
			<Box top={320} bottom={1200} style={{justifyContent: 'center'}}>
				<Kicker text={String(c.accent ?? 'Perbandingan').slice(0, 24)} look={look} delay={2} />
				<div style={{height: 20}} />
				<Headline text={title} em={[]} look={look} times={title.split(' ').map((_, i) => 3 + i * 3)} maxH={210} max={104} color={look.ink} />
				{vertical ? (
					<div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 28, height: 600, marginTop: 30, width: CONTENT_W}}>
						{items.map((it, i) => {
							const at = reveal(i, items.length, s.dur, 8);
							const p = ramp(frame, at, at + 22);
							const col = colorOf(it.color, look, i);
							const w = Math.floor((CONTENT_W - 28 * (items.length - 1)) / items.length);
							return (
								<div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', width: w}}>
									<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: items.length > 2 ? 76 : 96, color: numColor(col), opacity: p, whiteSpace: 'nowrap', lineHeight: 1}}>
										{fmt(it.value * p, Number.isInteger(it.value) ? 0 : 1)}
										<span style={{...bodyStyle(look, 32, 700), color: look.muted, marginLeft: 6}}>{it.unit ?? ''}</span>
									</div>
									<div style={{...fillStyle(col), width: '82%', height: 360 * (it.value / max) * p + 8, marginTop: 14, borderRadius: fam === 'night' ? 24 : 0, border: fam === 'brutal' ? '6px solid #0A0A0A' : fam === 'poster' ? `3px solid ${look.ink}` : undefined}} />
									<div style={{...bodyStyle(look, 40, 800), color: look.ink, marginTop: 14, textAlign: 'center'}}>{it.label}</div>
								</div>
							);
						})}
					</div>
				) : (
					<div style={{display: 'flex', flexDirection: 'column', gap: 34, marginTop: 44, width: CONTENT_W}}>
						{items.map((it, i) => {
							const at = reveal(i, items.length, s.dur, 8);
							const p = ramp(frame, at, at + 22);
							const col = colorOf(it.color, look, i);
							return (
								<div key={i} style={{opacity: Math.min(1, p * 4)}}>
									<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10}}>
										<span style={{...bodyStyle(look, 46, 800), color: look.ink}}>
											{it.label}
											{it.sub ? <span style={{...bodyStyle(look, 30, 500), color: look.muted, marginLeft: 14}}>{it.sub}</span> : null}
										</span>
										<span style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 68, color: numColor(col), whiteSpace: 'nowrap'}}>
											{fmt(it.value * p, Number.isInteger(it.value) ? 0 : 1)}
											<span style={{...bodyStyle(look, 32, 700), color: look.muted, marginLeft: 8}}>{it.unit ?? ''}</span>
										</span>
									</div>
									<div style={{...trackStyle(col), height: hOf, overflow: 'hidden'}}>
										<div style={{...fillStyle(col), height: '100%', width: `${(it.value / max) * 100 * p}%`}} />
									</div>
								</div>
							);
						})}
					</div>
				)}
				{c.note ? <div style={{...bodyStyle(look, 44, 800), color: fam === 'brutal' ? look.ink : look.accentInk, marginTop: 40, opacity: ramp(frame, s.dur * 0.6, s.dur * 0.6 + 10), background: fam === 'brutal' ? look.card : undefined, padding: fam === 'brutal' ? '8px 20px' : 0, alignSelf: 'flex-start'}}>{String(c.note).slice(0, 36)}</div> : null}
			</Box>
		</Shell>
	);
};

// ───────────────────────── steps (flow / list / table) ─────────────────────────

export const StepsScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {mode, title, rows} = stepRows(s.step);
	const fam = look.family;
	const head = (title || lineOf(s.step).text).slice(0, 44);
	const n = Math.max(1, rows.length);
	const rowH = Math.min(176, Math.floor(620 / n));
	const connector = mode === 'flow';
	return (
		<Shell s={s} look={look} seed={seed}>
			<Box top={320} bottom={1200} style={{justifyContent: 'center'}}>
				<Headline text={head} em={[]} look={look} times={head.split(' ').map((_, i) => 2 + i * 3)} maxH={200} max={96} color={look.ink} />
				<div style={{height: 36}} />
				<div style={{position: 'relative', width: CONTENT_W}}>
					{fam === 'doc' && rows.length > 1 ? <div style={{position: 'absolute', left: 21, top: 30, width: 3, height: (rowH + 14) * (rows.length - 1) * ramp(frame, 6, s.dur * 0.6), background: alpha(look.accent, 0.7)}} /> : null}
					{rows.map((r, i) => {
						const at = reveal(i, rows.length, s.dur, 6);
						const p = ramp(frame, at, at + 14);
						const col = r.bad ? look.danger : look.accent;
						const last = i === rows.length - 1;
						const num = String(i + 1).padStart(2, '0');
						const title = (
							<div style={{flex: 1, minWidth: 0}}>
								<div style={{...bodyStyle(look, r.title.length > 22 ? 42 : 50, 800), color: fam === 'brutal' ? '#0A0A0A' : fam === 'poster' ? look.ink : look.ink}}>{r.title}</div>
								{r.sub ? <div style={{...bodyStyle(look, 32, 500), color: fam === 'brutal' ? '#222' : look.muted, marginTop: 6}}>{r.sub}</div> : null}
							</div>
						);
						const value = r.value ? <div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 56, color: fam === 'brutal' ? '#0A0A0A' : textOn(col, look.bg, look.ink), whiteSpace: 'nowrap'}}>{r.value}</div> : null;
						const wrapBase: React.CSSProperties = {display: 'flex', alignItems: 'center', gap: 28, height: rowH, marginBottom: 14, opacity: Math.min(1, p * 2)};
						if (fam === 'poster')
							return (
								<div key={i} style={{...wrapBase, borderBottom: `3px solid ${look.ink}`, transform: `translateX(${(1 - p) * -90}px)`}}>
									<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 112, color: textOn(col, look.bg, look.ink), width: 130, lineHeight: 1}}>{i + 1}</div>
									{title}
									{value}
									{connector && !last ? <div style={{fontSize: 56, color: look.ink}}>↓</div> : null}
								</div>
							);
						if (fam === 'night')
							return (
								<div key={i} style={{...wrapBase, padding: '0 32px', borderRadius: 32, background: alpha(look.ink, 0.07), border: `2px solid ${alpha(col, 0.5)}`, boxShadow: `0 0 40px ${alpha(col, 0.14)}`, transform: `translateY(${(1 - p) * 60}px) scale(${0.95 + p * 0.05})`}}>
									<div style={{width: 68, height: 68, borderRadius: 34, background: `linear-gradient(135deg, ${col}, ${look.accent2})`, color: onColor(col), display: 'flex', alignItems: 'center', justifyContent: 'center', ...bodyStyle(look, 38, 800), flexShrink: 0}}>{r.bad ? '!' : i + 1}</div>
									{title}
									{value}
								</div>
							);
						if (fam === 'brutal')
							return (
								<div key={i} style={{...wrapBase, padding: '0 30px', background: r.bad ? look.danger : i % 2 ? look.accent : '#FFFFFF', border: '6px solid #0A0A0A', boxShadow: '10px 10px 0 #0A0A0A', transform: `translateX(${(1 - p) * (i % 2 ? 160 : -160)}px) rotate(${(i % 2 ? 1 : -1) * 0.8}deg)`}}>
									<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 80, color: '#0A0A0A', width: 90, lineHeight: 1}}>{i + 1}</div>
									<div style={{flex: 1, minWidth: 0, color: i % 2 || r.bad ? onColor(r.bad ? look.danger : look.accent) : '#0A0A0A'}}>
										<div style={{...bodyStyle(look, r.title.length > 22 ? 42 : 50, 800), textTransform: 'uppercase'}}>{r.title}</div>
										{r.sub ? <div style={{...bodyStyle(look, 30, 500), marginTop: 4}}>{r.sub}</div> : null}
									</div>
									{r.value ? <div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 56, color: i % 2 ? onColor(look.accent) : '#0A0A0A'}}>{r.value}</div> : null}
								</div>
							);
						return (
							<div key={i} style={{...wrapBase, transform: `translateX(${(1 - p) * 70}px)`, height: rowH}}>
								<div style={{width: 44, height: 44, borderRadius: 22, background: p > 0.5 ? col : 'transparent', border: `3px solid ${col}`, flexShrink: 0, boxShadow: p > 0.5 ? `0 0 0 8px ${alpha(col, 0.18)}` : undefined}} />
								<div style={{...bodyStyle(look, 30, 600), color: look.muted, width: 56}}>{num}</div>
								{title}
								{value}
							</div>
						);
					})}
				</div>
			</Box>
		</Shell>
	);
};

// ───────────────────────── quiz ─────────────────────────

export const QuizScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const q = (s.step as Record<string, any>).quiz ?? {};
	const question = String(q.q ?? lineOf(s.step).text).slice(0, 70);
	const yes = q.answer !== false && q.answer !== 'false';
	const at = Math.round(s.dur * 0.58);
	const p = spring({frame: frame - at, fps, config: {damping: 9, stiffness: 170}});
	const c = yes ? (look.family === 'brutal' ? look.accent : look.good) : look.danger;
	const fam = look.family;
	const word = yes ? 'Benar' : 'Mitos';
	const stamp: React.CSSProperties = {fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 150, textTransform: 'uppercase', lineHeight: 1, padding: '14px 56px', opacity: frame >= at ? Math.min(1, p * 1.6) : 0, transform: `scale(${interpolate(p, [0, 1], [2.4, 1])}) rotate(${fam === 'night' ? 0 : -8 + (1 - p) * -12}deg)`, color: c, border: `${fam === 'doc' ? 4 : 10}px solid ${c}`, borderRadius: fam === 'night' ? 999 : fam === 'poster' ? 8 : 0};
	if (fam === 'night') Object.assign(stamp, {boxShadow: `0 0 60px ${alpha(c, 0.6)}, inset 0 0 40px ${alpha(c, 0.3)}`});
	if (fam === 'brutal') Object.assign(stamp, {background: c, color: onColor(c), border: '10px solid #0A0A0A', boxShadow: '16px 16px 0 #0A0A0A'});
	const times = wordTimes(question.split(' '), s.words, s.from, s.dur, 2);
	return (
		<Shell s={s} look={look} seed={seed}>
			<Box top={340} bottom={1200} style={{justifyContent: 'center', alignItems: 'center'}}>
				<Headline text={question} em={[]} look={look} times={times} maxH={420} max={130} align="center" color={look.ink} />
				<div style={{height: 100}} />
				<div style={stamp}>{word}</div>
			</Box>
		</Shell>
	);
};

// ───────────────────────── before / after ─────────────────────────

export const SplitScene: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const w = (s.step as Record<string, any>).wipe ?? {};
	const before = String(w.before ?? '').slice(0, 60);
	const after = String(w.after ?? '').slice(0, 60);
	const fam = look.family;
	const x = ramp(frame, Math.round(s.dur * 0.25), Math.round(s.dur * 0.5));
	const panel = (label: string, text: string, hot: boolean, p: number, off: number) => {
		const col = hot ? look.accent : look.muted;
		const size = Math.min(124, fitSize(text, CONTENT_W - 110, look.display, 124, 54, FONTS[look.display].caps));
		const filled = hot && (fam === 'brutal' || fam === 'poster');
		return (
			<Frame look={look} fill={filled ? look.accent : look.card} style={{padding: '36px 48px 44px', opacity: p, transform: `translateY(${(1 - p) * 70}px) rotate(${fam === 'brutal' || fam === 'poster' ? off : 0}deg)`, minHeight: 280}}>
				<div style={{...bodyStyle(look, 36, 800), letterSpacing: '0.16em', textTransform: 'uppercase', color: filled ? onColor(look.accent) : col}}>{label}</div>
				<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: size, lineHeight: 1.04, color: filled ? onColor(look.accent) : look.cardInk, marginTop: 14, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none', textDecoration: !hot && fam !== 'doc' ? 'line-through' : undefined, textDecorationThickness: 6, textDecorationColor: look.danger}}>{text}</div>
			</Frame>
		);
	};
	return (
		<Shell s={s} look={look} seed={seed}>
			<Box top={340} bottom={1200} style={{justifyContent: 'center', gap: 44}}>
				{panel('Dulu', before, false, ramp(frame, 3, 16), -look.tilt * 0.6)}
				{panel('Sekarang', after, true, x, look.tilt * 0.6)}
			</Box>
		</Shell>
	);
};
