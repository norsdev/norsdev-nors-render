// Diagram scenes: process flow, numbered list / ranking, technical schematic.
import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS, family} from '../lib/fonts';
import {alpha, onColor} from '../lib/look';
import {reveal} from '../lib/plan';
import {CONTENT, CONTENT_W, Icon, Kicker, clamp, ease, fitSize, iconFor} from '../lib/ui';
import {Content, Stage, colorOf, lineOf, type SceneProps} from './common';

export const Flow: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const f = (s.step as any).flow ?? {};
	const steps: {text: string; bad?: boolean}[] = (f.steps ?? []).slice(0, 4).map((x: any) => ({text: String(x.text ?? x), bad: Boolean(x.bad)}));
	const title = String(f.title ?? lineOf(s.step).text);
	// fit all boxes between the title and the caption band
	const avail = CONTENT.bottom - CONTENT.top - 230;
	const n = Math.max(1, steps.length);
	const boxH = Math.min(150, Math.floor((avail * 0.66) / n));
	const gap = Math.min(80, Math.floor((avail - boxH * n) / Math.max(1, n - 1)));
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start" justify="flex-start" style={{paddingTop: 0}}>
				<Kicker text={String(f.accent ?? 'Cara kerjanya')} look={look} delay={2} />
				<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(96, fitSize(title, CONTENT_W, look.display, 96, 40, FONTS[look.display].caps)), color: look.ink, marginTop: 14, lineHeight: 1.02, whiteSpace: 'nowrap', textTransform: FONTS[look.display].caps ? 'uppercase' : 'none'}}>{title}</div>
				<div style={{position: 'relative', marginTop: 36, width: CONTENT_W}}>
					{steps.map((st, i) => {
						const at = reveal(i, steps.length, s.dur, 8);
						const p = spring({frame: frame - at, fps, config: {damping: 14, stiffness: 180}});
						const col = st.bad ? look.danger : i === steps.length - 1 ? look.accent : look.ink;
						const lineP = interpolate(frame, [at + 4, at + 14], [0, 1], {...clamp, easing: ease});
						const x = s.variant % 2 ? (i % 2 ? 160 : 0) : 0;
						return (
							<React.Fragment key={i}>
								<div
									style={{
										height: boxH,
										marginLeft: x,
										width: CONTENT_W - 160,
										display: 'flex',
										alignItems: 'center',
										gap: 28,
										padding: '0 36px',
										borderRadius: look.radius,
										background: st.bad ? alpha(look.danger, 0.14) : i === steps.length - 1 ? look.accent : alpha(look.ink, look.dark ? 0.08 : 0.06),
										border: `3px solid ${st.bad ? look.danger : i === steps.length - 1 ? look.accent : alpha(look.ink, 0.16)}`,
										transform: `translateX(${(1 - p) * 120}px) scale(${0.9 + p * 0.1})`,
										opacity: Math.min(1, p * 1.4),
									}}
								>
									<span style={{width: 64, height: 64, borderRadius: 32, background: st.bad ? look.danger : i === steps.length - 1 ? onColor(look.accent) : look.accent, color: st.bad ? '#fff' : i === steps.length - 1 ? look.accent : onColor(look.accent), fontFamily: family(look.body), fontWeight: 800, fontSize: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0}}>
										{st.bad ? '!' : i + 1}
									</span>
									<span style={{fontFamily: family(look.body), fontWeight: 700, fontSize: 48, color: i === steps.length - 1 && !st.bad ? onColor(look.accent) : col}}>{st.text}</span>
								</div>
								{i < steps.length - 1 ? (
									<svg width={CONTENT_W} height={gap} style={{display: 'block'}}>
										<path
											d={`M ${x + 80} 4 C ${x + 80} ${gap * 0.6}, ${(s.variant % 2 ? ((i + 1) % 2 ? 160 : 0) : 0) + 80} ${gap * 0.4}, ${(s.variant % 2 ? ((i + 1) % 2 ? 160 : 0) : 0) + 80} ${gap - 10}`}
											fill="none"
											stroke={steps[i + 1].bad ? look.danger : look.accent}
											strokeWidth={6}
											strokeLinecap="round"
											pathLength={1}
											strokeDasharray={1}
											strokeDashoffset={1 - lineP}
										/>
									</svg>
								) : null}
							</React.Fragment>
						);
					})}
				</div>
			</Content>
		</Stage>
	);
};

export const List: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const st = s.step as any;
	const rank = st.rank ? {n: String(st.rank.n ?? ''), text: String(st.rank.text ?? '')} : null;
	if (rank && !st.uicard && !st.list) {
		const p = spring({frame: frame - 2, fps, config: {damping: 12, stiffness: 140}});
		return (
			<Stage s={s} look={look} seed={seed}>
				<Content>
					<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 420, lineHeight: 0.9, color: look.accent, transform: `scale(${0.5 + p * 0.5})`}}>#{rank.n}</div>
					<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(110, fitSize(rank.text, CONTENT_W, look.display, 110, 50, FONTS[look.display].caps)), color: look.ink, textAlign: 'center', marginTop: 20, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none', opacity: interpolate(frame, [8, 18], [0, 1], clamp)}}>{rank.text}</div>
				</Content>
			</Stage>
		);
	}
	const u = st.uicard ?? {};
	const rows: {title: string; sub?: string}[] = (u.rows ?? (st.list?.items ?? []).map((t: unknown) => ({title: String(t)}))).slice(0, 4).map((r: any) => ({title: String(r.title ?? r), sub: r.sub ? String(r.sub) : undefined}));
	const title = String(u.title ?? lineOf(s.step).text);
	const v = s.variant;
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start">
				<Kicker text={String(u.accent ?? title)} look={look} delay={2} />
				{u.accent ? <div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(96, fitSize(title, CONTENT_W, look.display, 96, 50, FONTS[look.display].caps)), color: look.ink, marginTop: 14, textTransform: FONTS[look.display].caps ? 'uppercase' : 'none'}}>{title}</div> : null}
				<div style={{display: 'flex', flexDirection: 'column', gap: v === 1 ? 0 : 26, marginTop: 44, width: CONTENT_W, position: 'relative'}}>
					{v === 1 ? <div style={{position: 'absolute', left: 38, top: 20, bottom: 20, width: 6, background: alpha(look.accent, 0.35), borderRadius: 3}} /> : null}
					{rows.map((r, i) => {
						const at = reveal(i, rows.length, s.dur, 6);
						const p = spring({frame: frame - at, fps, config: {damping: 15, stiffness: 190}});
						return (
							<div
								key={i}
								style={{
									display: 'flex',
									alignItems: 'center',
									gap: 30,
									padding: v === 1 ? '22px 0' : '28px 32px',
									borderRadius: look.radius,
									background: v === 1 ? 'transparent' : alpha(look.ink, look.dark ? 0.07 : 0.05),
									border: v === 1 ? 'none' : `2px solid ${alpha(look.ink, 0.1)}`,
									transform: `translateY(${(1 - p) * 50}px)`,
									opacity: Math.min(1, p * 1.5),
								}}
							>
								<span style={{width: 80, height: 80, borderRadius: v === 2 ? 16 : 40, background: i === 0 ? look.accent : look.bg2, border: `3px solid ${look.accent}`, color: i === 0 ? onColor(look.accent) : look.accent, fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative'}}>
									{i + 1}
								</span>
								<div>
									<div style={{fontFamily: family(look.body), fontWeight: 800, fontSize: 50, color: look.ink, lineHeight: 1.1}}>{r.title}</div>
									{r.sub ? <div style={{fontFamily: family(look.body), fontWeight: 500, fontSize: 36, color: look.muted, marginTop: 6}}>{r.sub}</div> : null}
								</div>
							</div>
						);
					})}
				</div>
			</Content>
		</Stage>
	);
};

type Node = {id: string; label: string; sub?: string; icon?: string; x: number; y: number; hot?: boolean; bad?: boolean};
type Link = {from: string; to: string; label?: string; color?: string; bad?: boolean; off?: boolean};

export const Schematic: React.FC<SceneProps> = ({s, look, seed}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const sc = (s.step as any).schematic ?? {};
	const nodes: Node[] = (sc.nodes ?? []).slice(0, 6).map((n: any, i: number) => ({id: String(n.id ?? i), label: String(n.label ?? ''), sub: n.sub ? String(n.sub) : undefined, icon: n.icon ? String(n.icon) : iconFor(String(n.label ?? '')), x: Math.max(0, Math.min(1, Number(n.x ?? 0.5))), y: Math.max(0, Math.min(1, Number(n.y ?? 0.5))), hot: Boolean(n.hot), bad: Boolean(n.bad)}));
	const links: Link[] = (sc.links ?? []).slice(0, 8).map((l: any) => ({from: String(l.from), to: String(l.to), label: l.label ? String(l.label) : undefined, color: l.color, bad: Boolean(l.bad), off: Boolean(l.off)}));
	const title = String(sc.title ?? lineOf(s.step).text);
	// diagram box inside the content area, below the title
	const box = {x: 110, y: 200, w: CONTENT_W - 220, h: CONTENT.bottom - CONTENT.top - 330};
	const pos = (n: Node) => ({x: box.x + n.x * box.w, y: box.y + n.y * box.h});
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const R = 78;
	return (
		<Stage s={s} look={look} seed={seed}>
			<Content align="flex-start" justify="flex-start">
				<Kicker text={String(sc.accent ?? 'Skema')} look={look} delay={2} />
				<div style={{fontFamily: family(look.display), fontWeight: FONTS[look.display].weight, fontSize: Math.min(92, fitSize(title, CONTENT_W, look.display, 92, 40, FONTS[look.display].caps)), color: look.ink, marginTop: 12, whiteSpace: 'nowrap', textTransform: FONTS[look.display].caps ? 'uppercase' : 'none'}}>{title}</div>
				<svg width={CONTENT_W} height={CONTENT.bottom - CONTENT.top} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
					{links.map((l, i) => {
						const a = byId.get(l.from), b = byId.get(l.to);
						if (!a || !b) return null;
						const pa = pos(a), pb = pos(b);
						const dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
						const x1 = pa.x + (dx / len) * (R + 8), y1 = pa.y + (dy / len) * (R + 8), x2 = pb.x - (dx / len) * (R + 14), y2 = pb.y - (dy / len) * (R + 14);
						const at = reveal(i, links.length, s.dur, 14);
						const p = interpolate(frame, [at, at + 12], [0, 1], {...clamp, easing: ease});
						const col = l.bad ? look.danger : colorOf(l.color, look, 0);
						const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
						return (
							<g key={i} opacity={p > 0 ? 1 : 0}>
								<line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={alpha(col, 0.3)} strokeWidth={10} strokeLinecap="round" />
								{!l.off ? (
									<line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={col} strokeWidth={6} strokeLinecap="round" strokeDasharray="18 22" strokeDashoffset={-frame * 2.2} />
								) : null}
								{p > 0.95 ? <polygon points="0,-12 22,0 0,12" fill={col} transform={`translate(${x2},${y2}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`} /> : null}
								{l.off && p > 0.9 ? (
									<g transform={`translate(${mx},${my})`}>
										<circle r={30} fill={look.danger} />
										<path d="M-12,-12 L12,12 M12,-12 L-12,12" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
									</g>
								) : null}
								{l.label && p > 0.9 ? (
									<text x={mx} y={my - 30} textAnchor="middle" fontFamily={family(look.body)} fontWeight={700} fontSize={30} fill={look.ink}>
										{l.label}
									</text>
								) : null}
							</g>
						);
					})}
				</svg>
				{nodes.map((n, i) => {
					const p0 = pos(n);
					const at = 6 + i * 4;
					const p = spring({frame: frame - at, fps, config: {damping: 12, stiffness: 170}});
					const pulse = n.hot ? 1 + Math.sin(frame / 5) * 0.05 : 1;
					const col = n.bad ? look.danger : n.hot ? look.accent : look.ink;
					return (
						<div key={n.id} style={{position: 'absolute', left: p0.x - 130, top: p0.y - R, width: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${p * pulse})`}}>
							<div style={{width: R * 2, height: R * 2, borderRadius: look.radius >= 28 ? R : look.radius + 10, background: n.hot ? alpha(look.accent, 0.18) : look.bg2, border: `4px solid ${col}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: n.hot ? `0 0 50px ${alpha(look.accent, 0.5)}` : undefined}}>
								<Icon name={n.icon} size={84} color={col} stroke={1.7} />
							</div>
							<div style={{marginTop: 12, fontFamily: family(look.body), fontWeight: 800, fontSize: 36, color: look.ink, textAlign: 'center', lineHeight: 1.1}}>{n.label}</div>
							{n.sub ? <div style={{fontFamily: family(look.body), fontWeight: 500, fontSize: 28, color: look.muted, textAlign: 'center'}}>{n.sub}</div> : null}
						</div>
					);
				})}
			</Content>
		</Stage>
	);
};
