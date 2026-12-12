// Number-led scenes: stat count-up, bar comparison, value table, timer.
// Count-up with spring entrance adapted from reactvideoeditor "stat-counter" (MIT).
import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor} from '../lib/look';
import {reveal} from '../lib/plan';
import {CONTENT_W, Kicker, clamp, ease, fitSize} from '../lib/ui';
import {Content, Stage, colorOf, lineOf, useHook, type SceneProps} from './common';

/** "8.849 m" / "1,5 juta" / "75%" → parts for a count-up in Indonesian number style. */
export function parseNumber(raw: string): {pre: string; value: number; decimals: number; post: string} | null {
	const m = raw.trim().match(/^([^\d-]*?)(-?\d[\d.,]*)(.*)$/);
	if (!m) return null;
	let num = m[2];
	let decimals = 0;
	if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(num)) num = num.replace(/\./g, ''); // 8.849 / 1.000.000
	if (/,\d+$/.test(num)) {
		decimals = num.split(',')[1].length;
		num = num.replace(',', '.');
	} else if (/^\d+\.\d{1,2}$/.test(num)) decimals = num.split('.')[1].length; // 1.5 written English style
	const value = parseFloat(num.replace(/,/g, ''));
	if (!isFinite(value)) return null;
	return {pre: m[1], value, decimals, post: m[3]};
}
const fmt = (v: number, decimals: number) => v.toLocaleString('id-ID', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});

export const Stat: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const {hook, d, punch} = useHook(s);
	const st = s.step as any;
	const raw = String(st.number?.value ?? st.big?.text ?? '');
	const label = String(st.number?.label ?? st.big?.sub ?? lineOf(s.step).text);
	const parsed = parseNumber(raw);
	const countEnd = Math.max(d(10), Math.round(s.dur * 0.45));
	const t = interpolate(frame, [d(3), countEnd], [0, 1], {...clamp, easing: ease});
	const shown = parsed ? `${parsed.pre}${fmt(parsed.value * t, parsed.decimals)}${parsed.post}` : raw;
	const finalText = parsed ? `${parsed.pre}${fmt(parsed.value, parsed.decimals)}${parsed.post}` : raw;
	const caps = FONTS[look.display].caps;
	const size = Math.min(hook ? 400 : 360, fitSize(finalText, CONTENT_W * (s.variant === 2 ? 0.86 : s.variant === 0 ? 0.66 : 0.98), look.display, 400, parsed ? 120 : 64, caps));
	const pop = spring({frame: frame - d(2), fps, config: {damping: 11, stiffness: 120}});
	const land = spring({frame: frame - countEnd, fps, config: {damping: 8, stiffness: 220}});
	const v = s.variant;
	const ring = interpolate(frame, [d(3), countEnd], [0, 1], {...clamp, easing: ease});
	const fill = v === 2 ? look.accent : 'transparent';
	const numColor = v === 2 ? onColor(look.accent) : look.accent;
	return (
		<Stage s={s} look={look} seed={seed} shade={0.3}>
			{v === 0 ? (
				<svg width={1080} height={1080} style={{position: 'absolute', top: 210, left: 0, opacity: 0.9}}>
					<circle cx={540} cy={540} r={430} fill="none" stroke={alpha(look.ink, 0.08)} strokeWidth={22} />
					<circle cx={540} cy={540} r={430} fill="none" stroke={look.accent} strokeWidth={22} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform="rotate(-90 540 540)" />
				</svg>
			) : null}
			{v === 3 ? (
				<div style={{position: 'absolute', left: 0, right: 0, bottom: 700, height: 600, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 18, opacity: 0.22}}>
					{Array.from({length: 12}, (_, i) => (
						<div key={i} style={{width: 56, height: interpolate(frame, [d(2 + i), d(18 + i)], [0, 120 + ((i * 53) % 420)], clamp), background: i % 3 === 0 ? look.accent2 : look.accent, borderRadius: 8}} />
					))}
				</div>
			) : null}
			<Content style={{transform: `scale(${punch})`}}>
				<div
					style={{
						background: fill,
						padding: v === 2 ? '40px 56px 30px' : 0,
						borderRadius: look.radius,
						transform: `scale(${(0.7 + pop * 0.3) * (1 + land * 0.04 - 0.04 * Math.min(1, land))}) rotate(${v === 2 ? look.tilt : 0}deg)`,
						boxShadow: v === 2 ? `0 40px 90px ${alpha('#000000', 0.35)}` : undefined,
					}}
				>
					<div
						style={{
							fontFamily: family(look.display),
							fontWeight: FONTS[look.display].weight,
							fontSize: size,
							lineHeight: 0.95,
							color: numColor,
							textTransform: caps ? 'uppercase' : 'none',
							letterSpacing: caps ? '0' : '-0.04em',
							fontVariantNumeric: 'tabular-nums',
							textShadow: v === 2 ? undefined : `0 0 60px ${alpha(look.accent, 0.35)}`,
							whiteSpace: 'nowrap',
						}}
					>
						{shown}
					</div>
				</div>
				<div
					style={{
						marginTop: 46,
						maxWidth: v === 0 ? 620 : CONTENT_W,
						textAlign: 'center',
						fontFamily: family(look.body),
						fontWeight: 700,
						fontSize: v === 0 ? 52 : Math.min(64, fitSize(label, CONTENT_W, look.body, 64, 40)),
						lineHeight: 1.15,
						color: look.ink,
						opacity: interpolate(frame, [d(10), d(20)], [0, 1], clamp),
						transform: `translateY(${interpolate(frame, [d(10), d(20)], [30, 0], clamp)}px)`,
					}}
				>
					{label}
				</div>
				<div style={{marginTop: 26, height: 8, width: 220 * interpolate(frame, [d(14), d(28)], [0, 1], {...clamp, easing: ease}), background: look.accent2, borderRadius: 4}} />
			</Content>
		</Stage>
	);
};

export const Bars: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const st = s.step as any;
	const c = st.compare ?? st.bars ?? {};
	const items: {label: string; sub?: string; value: number; unit?: string; color?: string}[] = (c.items ?? []).slice(0, 4).map((x: any) => ({...x, value: Number(x.value) || 0}));
	const max = Math.max(1, ...items.map((x) => x.value));
	const title = String(c.title ?? lineOf(s.step).text);
	const vertical = s.variant % 2 === 1 && items.length <= 3;
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start">
				<Kicker text={String(c.accent ?? 'Perbandingan')} look={look} delay={2} />
				<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(110, fitSize(title, CONTENT_W, look.display, 110, 54, FONTS[look.display].caps)), lineHeight: 1.02, color: look.ink, marginTop: 18, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none', opacity: interpolate(frame, [3, 12], [0, 1], clamp)}}>
					{title}
				</div>
				{vertical ? (
					<div style={{display: 'flex', alignItems: 'flex-end', gap: 30, height: 660, marginTop: 40, width: CONTENT_W, justifyContent: 'center'}}>
						{items.map((it, i) => {
							const at = reveal(i, items.length, s.dur, 8);
							const p = interpolate(frame, [at, at + 22], [0, 1], {...clamp, easing: ease});
							const col = colorOf(it.color, look, i);
							return (
								<div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', width: Math.floor((CONTENT_W - 30 * (items.length - 1)) / items.length)}}>
									<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: items.length > 2 ? 78 : 96, lineHeight: 1, color: col, opacity: p, whiteSpace: 'nowrap'}}>
										{fmt(it.value * p, Number.isInteger(it.value) ? 0 : 1)}
									</div>
									<div style={{fontFamily: family(look.body), fontWeight: 600, fontSize: 32, color: look.muted, opacity: p, marginTop: 4}}>{it.unit ?? ''}</div>
									<div style={{width: '78%', height: 400 * (it.value / max) * p + 6, background: col, borderRadius: `${Math.min(look.radius, 24)}px ${Math.min(look.radius, 24)}px 0 0`, marginTop: 12}} />
									<div style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 42, color: look.ink, marginTop: 16, textAlign: 'center', lineHeight: 1.1}}>{it.label}</div>
								</div>
							);
						})}
					</div>
				) : (
					<div style={{display: 'flex', flexDirection: 'column', gap: 40, marginTop: 56, width: CONTENT_W}}>
						{items.map((it, i) => {
							const at = reveal(i, items.length, s.dur, 8);
							const p = interpolate(frame, [at, at + 22], [0, 1], {...clamp, easing: ease});
							const col = colorOf(it.color, look, i);
							return (
								<div key={i} style={{opacity: interpolate(frame, [at - 4, at + 4], [0, 1], clamp)}}>
									<div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontFamily: family(look.body), color: look.ink}}>
										<span style={{fontWeight: 700, fontSize: 46}}>
											{it.label}
											{it.sub ? <span style={{fontWeight: 500, fontSize: 32, color: look.muted, marginLeft: 14}}>{it.sub}</span> : null}
										</span>
										<span style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 64, color: col}}>
											{fmt(it.value * p, Number.isInteger(it.value) ? 0 : 1)}
											<span style={{fontSize: 34, marginLeft: 6}}>{it.unit ?? ''}</span>
										</span>
									</div>
									<div style={{height: 46, borderRadius: Math.min(look.radius, 23), background: alpha(look.ink, 0.08), marginTop: 12, overflow: 'hidden'}}>
										<div style={{height: '100%', width: `${(it.value / max) * 100 * p}%`, background: `linear-gradient(90deg, ${alpha(col, 0.75)}, ${col})`, borderRadius: Math.min(look.radius, 23)}} />
									</div>
								</div>
							);
						})}
					</div>
				)}
				{c.note ? (
					<div style={{marginTop: 46, fontFamily: family(look.body), fontWeight: 700, fontSize: 42, color: look.accent2, opacity: interpolate(frame, [s.dur * 0.6, s.dur * 0.6 + 10], [0, 1], clamp)}}>{String(c.note)}</div>
				) : null}
			</Content>
		</Stage>
	);
};

export const Table: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const nb = (s.step as any).notebook ?? {};
	const rows: {task: string; value: string}[] = (nb.rows ?? []).slice(0, 5).map((r: any) => ({task: String(r.task ?? ''), value: String(r.value ?? '')}));
	const title = String(nb.title ?? lineOf(s.step).text);
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start">
				<Kicker text={title} look={look} delay={2} />
				<div style={{marginTop: 40, width: CONTENT_W, background: alpha(look.ink, look.dark ? 0.05 : 0.04), borderRadius: look.radius, border: `2px solid ${alpha(look.ink, 0.1)}`, padding: '20px 40px'}}>
					{rows.map((r, i) => {
						const at = reveal(i, rows.length, s.dur, 6);
						const typed = Math.round(interpolate(frame, [at + 4, at + 4 + r.value.length * 1.5], [0, r.value.length], clamp));
						return (
							<div key={i} style={{display: 'flex', alignItems: 'baseline', gap: 18, padding: '26px 0', borderBottom: i < rows.length - 1 ? `2px dashed ${alpha(look.ink, 0.14)}` : 'none', opacity: interpolate(frame, [at, at + 6], [0, 1], clamp)}}>
								<span style={{fontFamily: family(look.body), fontWeight: 600, fontSize: 46, color: look.ink, flex: 1}}>{r.task}</span>
								<span style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 60, color: look.accent, fontVariantNumeric: 'tabular-nums'}}>
									{r.value.slice(0, typed)}
									<span style={{opacity: typed < r.value.length && Math.floor(frame / 4) % 2 ? 1 : 0}}>|</span>
								</span>
							</div>
						);
					})}
				</div>
			</Content>
		</Stage>
	);
};

export const Timer: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const hg = (s.step as any).hourglass ?? {};
	const label = String(hg.label ?? lineOf(s.step).text);
	const items: string[] = (hg.items ?? []).map(String).slice(0, 3);
	const p = interpolate(frame, [4, s.dur], [0, 1], clamp);
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content>
				<svg width={520} height={520}>
					<circle cx={260} cy={260} r={220} fill="none" stroke={alpha(look.ink, 0.1)} strokeWidth={26} />
					<circle cx={260} cy={260} r={220} fill="none" stroke={look.accent} strokeWidth={26} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={p} transform="rotate(-90 260 260)" />
					<line x1={260} y1={260} x2={260 + Math.sin(p * Math.PI * 2) * 150} y2={260 - Math.cos(p * Math.PI * 2) * 150} stroke={look.ink} strokeWidth={12} strokeLinecap="round" />
					<circle cx={260} cy={260} r={18} fill={look.accent2} />
				</svg>
				<div style={{marginTop: 30, fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(100, fitSize(label, CONTENT_W, look.display, 100, 50, FONTS[look.display].caps)), color: look.ink, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none', textAlign: 'center'}}>{label}</div>
				<div style={{display: 'flex', gap: 16, marginTop: 30, flexWrap: 'wrap', justifyContent: 'center'}}>
					{items.map((t, i) => (
						<span key={i} style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 38, padding: '12px 26px', borderRadius: 999, background: alpha(look.accent2, 0.16), color: look.ink, opacity: interpolate(frame, [10 + i * 8, 18 + i * 8], [0, 1], clamp)}}>{t}</span>
					))}
				</div>
			</Content>
		</Stage>
	);
};
