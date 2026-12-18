// Flat vector backgrounds with parallax: sky, room, city, space, nature. Every layer scrolls
// with the global frame `t`, so a background keeps moving across scene cuts. The ground line
// (y 1290) is shared by all of them, so the mascot always stands on something.
import React from 'react';
import {INK, W, H, ZONE, C} from './theme';
import type {CartoonBg} from '../types';

/** Repeats children across the loop width so a slow horizontal drift never shows a seam. */
const Loop: React.FC<{t: number; speed: number; width?: number; y?: number; children: React.ReactNode}> = ({t, speed, width = W, y = 0, children}) => {
	const off = -((t * speed) % width);
	return (
		<g transform={`translate(0 ${y})`}>
			<g transform={`translate(${off} 0)`}>{children}</g>
			<g transform={`translate(${off + width} 0)`}>{children}</g>
			{off + width * 2 < W ? <g transform={`translate(${off + width * 2} 0)`}>{children}</g> : null}
		</g>
	);
};

const Cloud: React.FC<{x: number; y: number; s: number; fill?: string; stroke?: boolean}> = ({x, y, s, fill = '#fff', stroke = true}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<path d="M-70,30 Q-100,30 -100,4 Q-100,-18 -72,-20 Q-70,-52 -34,-52 Q-8,-52 0,-28 Q34,-34 44,-6 Q76,-4 76,16 Q76,30 54,30 Z" fill={fill} stroke={stroke ? INK : 'none'} strokeWidth={stroke ? 6 / s : 0} strokeLinejoin="round" />
	</g>
);

const Sunny: React.FC<{x: number; y: number; r: number; t: number; color?: string; ray?: string}> = ({x, y, r, t, color = C.sun, ray = '#FFE27A'}) => (
	<g transform={`translate(${x} ${y})`}>
		<g transform={`rotate(${t * 0.25})`} opacity={0.65}>
			{[...Array(12)].map((_, i) => (
				<path key={i} d={`M-18,${-r - 20} L0,${-r - 90} L18,${-r - 20} Z`} fill={ray} transform={`rotate(${i * 30})`} />
			))}
		</g>
		<circle r={r} fill={color} stroke={INK} strokeWidth={7} />
		<circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.18} fill="#fff" opacity={0.6} />
	</g>
);

const Ground: React.FC<{fill: string; fill2: string; stripe?: string; top?: number}> = ({fill, fill2, stripe, top = ZONE.ground - 18}) => (
	<g>
		<rect x={-20} y={top} width={W + 40} height={H - top + 20} fill={fill} />
		<path d={`M-20,${top} H${W + 20}`} stroke={INK} strokeWidth={8} />
		<rect x={-20} y={top + 4} width={W + 40} height={70} fill={fill2} opacity={0.55} />
		{stripe ? <rect x={-20} y={top + 130} width={W + 40} height={10} fill={stripe} opacity={0.35} /> : null}
	</g>
);

const Hills: React.FC<{y: number; fill: string; amp: number; seed: number}> = ({y, fill, amp, seed}) => (
	<path d={`M0,${y} ${Array.from({length: 5}, (_, i) => `Q${i * W / 4 + W / 8},${y - amp * (1 + ((i * seed) % 3) * 0.3)} ${(i + 1) * W / 4},${y}`).join(' ')} V${H} H0 Z`} fill={fill} stroke={INK} strokeWidth={7} />
);

type Pal = {a: string; b: string; far: string; mid: string; near: string; ground: string; ground2: string};
const SKY: Pal[] = [
	{a: '#6FCBFF', b: '#D4F3FF', far: '#9ED8F5', mid: '#6FD08B', near: '#4DBB6F', ground: '#5BCB6E', ground2: '#3FAE57'},
	{a: '#FF9E7A', b: '#FFE3A8', far: '#FFBE9A', mid: '#B79CFF', near: '#8C74E8', ground: '#7C6AE0', ground2: '#5E4CC4'},
];
const NATURE: Pal[] = [
	{a: '#8FDCFF', b: '#E8FAD7', far: '#A6D8C9', mid: '#76CF7A', near: '#4DB868', ground: '#5ACB6B', ground2: '#3CAA55'},
	{a: '#FFD98A', b: '#FFF2CC', far: '#E9C38B', mid: '#9BCB5C', near: '#6FAE45', ground: '#8CCB4E', ground2: '#6BAE38'},
];
const CITY: Pal[] = [
	{a: '#7DC8FF', b: '#FFE9C7', far: '#A9C4F2', mid: '#7F9BE0', near: '#5B73C4', ground: '#6B7599', ground2: '#555E80'},
	{a: '#3A2E7A', b: '#FF8FA3', far: '#6A55B8', mid: '#4D3E99', near: '#33297A', ground: '#3C3566', ground2: '#2B2550'},
];

const Skyline: React.FC<{fill: string; seed: number; base: number; hmin: number; hmax: number; t: number; night?: boolean; windows?: boolean}> = ({fill, seed, base, hmin, hmax, t, night, windows}) => {
	const bs: React.ReactNode[] = [];
	let x = -10;
	let i = 0;
	while (x < W + 10) {
		const w = 90 + ((i * 37 + seed * 13) % 70);
		const h = hmin + ((i * 71 + seed * 29) % (hmax - hmin));
		bs.push(
			<g key={i}>
				<rect x={x} y={base - h} width={w} height={h + 40} fill={fill} stroke={INK} strokeWidth={6} />
				{windows
					? [...Array(Math.floor(h / 56))].map((_, r) =>
							[...Array(Math.max(1, Math.floor(w / 42)))].map((__, c) => {
								const on = ((r * 7 + c * 3 + i * 5 + Math.floor(t / 70)) % 4) !== 0;
								return <rect key={`${r}-${c}`} x={x + 12 + c * 36} y={base - h + 16 + r * 54} width={20} height={26} rx={4} fill={night ? (on ? '#FFE27A' : '#2B2550') : on ? '#EAF7FF' : '#9AB2E8'} />;
							}),
					  )
					: null}
			</g>,
		);
		x += w;
		i++;
	}
	return <>{bs}</>;
};

const Backs: Record<CartoonBg, React.FC<{t: number; v: number}>> = {
	sky: ({t, v}) => {
		const p = SKY[v % SKY.length];
		return (
			<g>
				<defs><linearGradient id="skg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.a} /><stop offset="1" stopColor={p.b} /></linearGradient></defs>
				<rect width={W} height={H} fill="url(#skg)" />
				<Sunny x={860} y={185} r={68} t={t} />
				<Loop t={t} speed={0.35} y={0}><Cloud x={160} y={250} s={1.4} /><Cloud x={650} y={140} s={1.0} /></Loop>
				<Loop t={t} speed={0.8}><Cloud x={420} y={740} s={1.5} /><Cloud x={930} y={690} s={1.1} /></Loop>
				<Loop t={t} speed={1.6}><Cloud x={80} y={1120} s={1.3} fill="#fff" /><Cloud x={620} y={1010} s={1.0} /></Loop>
				<Hills y={1190} fill={p.mid} amp={130} seed={3} />
				<Hills y={1260} fill={p.near} amp={90} seed={5} />
				<Ground fill={p.ground} fill2={p.ground2} />
				<Loop t={t} speed={3}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <g key={i} transform={`translate(${60 + i * 170} ${1400 + ((i * 3) % 5) * 85})`}><path d="M0,0 q-10,-26 0,-40 M0,0 q4,-30 14,-34 M0,0 q16,-18 28,-18" stroke={p.ground2} strokeWidth={7} strokeLinecap="round" fill="none" /></g>)}</Loop>
			</g>
		);
	},
	room: ({t}) => (
		<g>
			<rect width={W} height={H} fill="#FFE3C2" />
			{[...Array(8)].map((_, i) => <rect key={i} x={i * 140} y={0} width={70} height={ZONE.ground} fill="#FFD7A8" opacity={0.7} />)}
			<rect x={0} y={ZONE.ground - 120} width={W} height={102} fill="#E8A86A" stroke={INK} strokeWidth={0} />
			<path d={`M0,${ZONE.ground - 120} H${W}`} stroke={INK} strokeWidth={6} />
			{/* window with drifting cloud */}
			<g transform="translate(90 650) scale(0.84)">
				<rect x={-14} y={-14} width={328} height={328} rx={20} fill="#fff" stroke={INK} strokeWidth={8} />
				<clipPath id="wcl"><rect x={0} y={0} width={300} height={300} rx={10} /></clipPath>
				<g clipPath="url(#wcl)">
					<rect width={300} height={300} fill="#8FDCFF" />
					<g transform={`translate(${((t * 0.5) % 420) - 100} 0)`}><Cloud x={100} y={110} s={0.9} /></g>
					<circle cx={240} cy={60} r={34} fill={C.sun} />
					<rect y={240} width={300} height={60} fill="#5ACB6B" />
				</g>
				<path d="M150,0 V300 M0,150 H300" stroke={INK} strokeWidth={8} />
			</g>
			{/* shelf with books + plant */}
			<g transform="translate(640 590)">
				<rect x={0} y={150} width={330} height={16} rx={6} fill="#B9784A" stroke={INK} strokeWidth={6} />
				{[['#FF6B6B', 60], ['#6EC6FF', 44], ['#FFC93C', 52], ['#8C6BFF', 48]].map(([c, h], i) => <rect key={i} x={20 + i * 36} y={150 - (h as number)} width={30} height={h as number} rx={4} fill={c as string} stroke={INK} strokeWidth={5} />)}
				<g transform="translate(250 150)"><path d="M-26,0 L-18,-44 H18 L26,0 Z" fill="#FF9F43" stroke={INK} strokeWidth={6} strokeLinejoin="round" />{[-1, 0, 1].map((k) => <path key={k} d={`M0,-44 q${k * 40 + Math.sin(t / 20 + k) * 4},-50 ${k * 28},-86`} stroke={INK} strokeWidth={16} strokeLinecap="round" fill="none" />)}{[-1, 0, 1].map((k) => <path key={k} d={`M0,-44 q${k * 40 + Math.sin(t / 20 + k) * 4},-50 ${k * 28},-86`} stroke="#5BCB6E" strokeWidth={7} strokeLinecap="round" fill="none" />)}</g>
			</g>
			<Ground fill="#C98A56" fill2="#A86C3C" top={ZONE.ground - 18} />
			{[...Array(6)].map((_, i) => <path key={i} d={`M${i * 190},${ZONE.ground} V${H}`} stroke={INK} strokeWidth={4} opacity={0.18} />)}
			<g><path d="M540,0 V120" stroke={INK} strokeWidth={6} /><path d="M450,190 Q540,90 630,190 Z" fill="#FF6B6B" stroke={INK} strokeWidth={7} strokeLinejoin="round" /><ellipse cx={540} cy={198} rx={44} ry={14} fill={C.sun} stroke={INK} strokeWidth={5} /></g><ellipse cx={540} cy={ZONE.ground + 380} rx={470} ry={46} fill="#8C6BFF" stroke={INK} strokeWidth={7} />
			<ellipse cx={540} cy={ZONE.ground + 380} rx={380} ry={28} fill="none" stroke="#B9A3FF" strokeWidth={8} />
			{[...Array(10)].map((_, i) => <circle key={i} cx={(i * 211 + t * 0.6) % W} cy={420 + ((i * 97 + t * 0.4) % 800)} r={3 + (i % 3)} fill="#fff" opacity={0.55} />)}
		</g>
	),
	city: ({t, v}) => {
		const p = CITY[v % CITY.length];
		const night = v % CITY.length === 1;
		return (
			<g>
				<defs><linearGradient id="ctg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.a} /><stop offset="1" stopColor={p.b} /></linearGradient></defs>
				<rect width={W} height={H} fill="url(#ctg)" />
				{night ? [...Array(18)].map((_, i) => <circle key={i} cx={(i * 197) % W} cy={260 + ((i * 131) % 600)} r={3} fill="#fff" opacity={0.5 + 0.5 * Math.abs(Math.sin(t / 15 + i))} />) : <Sunny x={850} y={190} r={64} t={t} />}
				{night ? <g><circle cx={850} cy={200} r={60} fill="#FFF0B8" stroke={INK} strokeWidth={7} /><circle cx={828} cy={184} r={11} fill="#F0DC9A" /></g> : null}
				<Loop t={t} speed={0.4}><Cloud x={200} y={220} s={1.2} fill={night ? '#8F80D8' : '#fff'} /><Cloud x={640} y={720} s={1} fill={night ? '#8F80D8' : '#fff'} /></Loop>
				<Loop t={t} speed={0.9}><Skyline fill={p.far} seed={1} base={1170} hmin={260} hmax={520} t={t} night={night} /></Loop>
				<Loop t={t} speed={2}><Skyline fill={p.mid} seed={4} base={1250} hmin={150} hmax={330} t={t} night={night} windows /></Loop>
				<Ground fill={p.ground} fill2={p.ground2} />
				<Loop t={t} speed={6}>{[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x={i * 220 + 40} y={ZONE.ground + 260} width={110} height={16} rx={8} fill="#fff" opacity={0.85} /><rect x={i * 220 + 90} y={ZONE.ground + 420} width={110} height={16} rx={8} fill="#fff" opacity={0.6} /></g>)}</Loop>
			</g>
		);
	},
	space: ({t}) => (
		<g>
			<defs><linearGradient id="spg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B1649" /><stop offset="1" stopColor="#4A2C8A" /></linearGradient></defs>
			<rect width={W} height={H} fill="url(#spg)" />
			<Loop t={t} speed={0.3}>{[...Array(26)].map((_, i) => <circle key={i} cx={(i * 83) % W} cy={((i * 197) % 1150) + 40} r={2 + (i % 3)} fill="#fff" opacity={0.35 + 0.65 * Math.abs(Math.sin(t / 14 + i * 1.7))} />)}</Loop>
			<Loop t={t} speed={0.9}>{[...Array(10)].map((_, i) => <circle key={i} cx={(i * 131 + 40) % W} cy={((i * 263) % 1100) + 120} r={3 + (i % 2) * 2} fill="#FFE27A" opacity={0.7} />)}</Loop>
			<g transform={`translate(${850 - Math.sin(t / 90) * 12} 170) rotate(${-18}) scale(0.72)`}>
				<ellipse rx={150} ry={34} fill="none" stroke={INK} strokeWidth={30} transform="translate(0 4)" />
				<circle r={86} fill="#FF9F43" stroke={INK} strokeWidth={8} />
				<path d="M-70,-30 q70,-30 140,6 M-82,10 q80,-24 160,10 M-60,50 q60,-14 120,12" stroke="#FFC47A" strokeWidth={14} strokeLinecap="round" fill="none" />
				<path d="M-150,0 a150,34 0 0 0 300,0" fill="none" stroke="#FFE3A8" strokeWidth={14} />
				<path d="M-150,0 a150,34 0 0 0 300,0" fill="none" stroke={INK} strokeWidth={6} opacity={0.4} />
			</g>
			<g transform={`translate(150 170)`}><circle r={44} fill="#6EC6FF" stroke={INK} strokeWidth={7} /><path d="M-30,-10 q20,-20 40,0 q-10,26 -30,20 z M14,22 q14,-8 22,6 q-10,10 -22,-6z" fill="#5BCB6E" /></g>
			<g transform={`translate(${((t * 5) % 1500) - 300} ${300 + ((t * 2.6) % 600) * 0.3})`} opacity={0.9}><path d="M0,0 L-120,-34" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.4} /><circle r={9} fill="#fff" stroke={INK} strokeWidth={3} /></g>
			<Loop t={t} speed={1.4}><path d={`M0,${ZONE.ground - 130} Q200,${ZONE.ground - 210} ${W * 0.5},${ZONE.ground - 150} Q${W * 0.75},${ZONE.ground - 110} ${W},${ZONE.ground - 130} V${H} H0 Z`} fill="#6A5BB5" stroke={INK} strokeWidth={7} /></Loop>
			<Ground fill="#8F83D8" fill2="#6C5FC0" />
			{[[180, 1590, 64], [560, 1720, 48], [880, 1630, 72], [380, 1810, 40], [100, 1790, 34]].map(([x, y, r], i) => <g key={i}><ellipse cx={x} cy={y} rx={r} ry={(r as number) * 0.4} fill="#6C5FC0" stroke={INK} strokeWidth={5} /></g>)}
		</g>
	),
	nature: ({t, v}) => {
		const p = NATURE[v % NATURE.length];
		return (
			<g>
				<defs><linearGradient id="ntg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.a} /><stop offset="1" stopColor={p.b} /></linearGradient></defs>
				<rect width={W} height={H} fill="url(#ntg)" />
				<Sunny x={190} y={190} r={62} t={t} />
				<Loop t={t} speed={0.4}><Cloud x={560} y={230} s={1.2} /><Cloud x={980} y={150} s={0.9} /></Loop>
				<Loop t={t} speed={0.7}><path d={`M-20,1200 L160,760 L260,940 L360,820 L560,1200 Z M520,1200 L760,700 L900,950 L980,860 L1160,1200 Z`} fill={p.far} stroke={INK} strokeWidth={7} strokeLinejoin="round" /><path d="M160,760 L120,840 L180,820 L208,852 L226,820 L260,940" fill="#fff" opacity={0.7} /></Loop>
				<Hills y={1170} fill={p.mid} amp={110} seed={4} />
				<Loop t={t} speed={2.2}>
					{[0, 1, 2, 3].map((i) => (
						<g key={i} transform={`translate(${70 + i * 270} ${1230 + (i % 2) * 20}) scale(${0.9 + (i % 3) * 0.15})`}>
							<rect x={-12} y={-30} width={24} height={90} rx={8} fill="#A9703C" stroke={INK} strokeWidth={6} />
							<g transform={`rotate(${Math.sin(t / 22 + i) * 2.2} 0 -20)`}><circle cx={0} cy={-90} r={62} fill={p.near} stroke={INK} strokeWidth={7} /><circle cx={-34} cy={-52} r={40} fill={p.near} stroke={INK} strokeWidth={7} /><circle cx={34} cy={-52} r={40} fill={p.near} stroke={INK} strokeWidth={7} /><circle cx={0} cy={-62} r={44} fill={p.near} /><path d="M-30,-120 q12,-14 30,-12" stroke="#fff" opacity={0.4} strokeWidth={8} strokeLinecap="round" fill="none" /></g>
						</g>
					))}
				</Loop>
				<Ground fill={p.ground} fill2={p.ground2} />
				<Loop t={t} speed={3.2}>{[...Array(8)].map((_, i) => <g key={i} transform={`translate(${40 + i * 130} ${1390 + ((i * 7) % 6) * 68})`}><path d="M0,0 V-34" stroke={INK} strokeWidth={6} strokeLinecap="round" /><circle cy={-44} r={13} fill={['#FF8FB1', '#FFC93C', '#fff', '#8C6BFF'][i % 4]} stroke={INK} strokeWidth={5} /><circle cy={-44} r={4} fill={C.sun} /></g>)}</Loop>
				{[0, 1].map((i) => <g key={i} transform={`translate(${((t * (1.2 + i * 0.5) + i * 500) % 1300) - 100} ${900 + i * 160 + Math.sin(t / 10 + i) * 18})`}><path d={`M-18,0 q9,${-14 + Math.sin(t * 0.6 + i) * 10} 18,0 q9,${-14 + Math.sin(t * 0.6 + i) * 10} 18,0`} stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" /></g>)}
			</g>
		);
	},
};

export const Backdrop: React.FC<{kind: CartoonBg; t: number; variant: number}> = ({kind, t, variant}) => {
	const B = Backs[kind];
	return (
		<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
			<B t={t} v={variant} />
		</svg>
	);
};
