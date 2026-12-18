// A library of ~40 generic flat SVG props (200x200 viewBox, thick navy outline). `t` is the scene
// frame so some of them move inside (clock hands, rocket flame, coin spin, chart bars, fish tail).
import React from 'react';
import {INK, C} from './theme';
import type {PropId} from '../types';

type P = {t: number};
const S = {stroke: INK, strokeWidth: 7, strokeLinejoin: 'round', strokeLinecap: 'round'} as const;
const R = (x: number, y: number, w: number, h: number, r: number, fill: string, extra?: React.SVGProps<SVGRectElement>) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} {...S} {...extra} />;
const Ci = (cx: number, cy: number, r: number, fill: string, sw = 7) => <circle cx={cx} cy={cy} r={r} fill={fill} {...S} strokeWidth={sw} />;
const Pa = (d: string, fill: string, extra?: React.SVGProps<SVGPathElement>) => <path d={d} fill={fill} {...S} {...extra} />;
const Eyes = ({x = 0, y = 0, s = 1}: {x?: number; y?: number; s?: number}) => (
	<g transform={`translate(${x} ${y}) scale(${s})`}>
		<circle cx={78} cy={92} r={7} fill={INK} />
		<circle cx={122} cy={92} r={7} fill={INK} />
		<circle cx={80} cy={89} r={2.4} fill="#fff" />
		<circle cx={124} cy={89} r={2.4} fill="#fff" />
	</g>
);
const spin = (a: number) => Math.cos(a);
const star = (cx: number, cy: number, ro: number, ri: number, n = 5) =>
	Array.from({length: n * 2}, (_, i) => {
		const r = i % 2 ? ri : ro;
		const a = (Math.PI * i) / n - Math.PI / 2;
		return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
	}).join('') + 'Z';

export const PROPS: Record<PropId, React.FC<P>> = {
	globe: ({t}) => (
		<g>
			{Ci(100, 100, 74, '#4FB7FF')}
			<clipPath id="gl"><circle cx={100} cy={100} r={70} /></clipPath>
			<g clipPath="url(#gl)">
				<g transform={`translate(${((t * 0.8) % 140) - 70} 0)`}>
					{[-140, 0, 140].map((o) => (
						<g key={o} transform={`translate(${o} 0)`}>
							<path d="M60,70 q20,-18 44,-4 q10,20 -8,34 q-24,10 -30,-6 z M112,114 q18,-8 30,6 q-2,24 -22,26 q-12,-14 -8,-32 z" fill={C.leaf} />
						</g>
					))}
				</g>
				<path d="M38,60 q30,-20 60,-14" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.5} />
			</g>
			{Ci(100, 100, 74, 'none')}
			{Pa('M60,172 h80', 'none')}
			{R(70, 168, 60, 14, 6, C.orange)}
		</g>
	),
	coin: ({t}) => {
		const w = Math.abs(spin(t / 9));
		return (
			<g transform={`translate(100 100) scale(${0.18 + w * 0.82} 1) translate(-100 -100)`}>
				{Ci(100, 100, 74, C.sun)}
				{Ci(100, 100, 52, '#FFE27A', 6)}
				<path d={star(100, 100, 30, 13)} fill={C.orange} {...S} strokeWidth={5} />
			</g>
		);
	},
	phone: ({t}) => (
		<g transform="rotate(-8 100 100)">
			{R(56, 14, 88, 172, 20, '#3B4A86')}
			{R(66, 32, 68, 128, 8, '#CFF3FF', {strokeWidth: 5})}
			<circle cx={100} cy={174} r={6} fill="#fff" />
			<rect x={80} y={20} width={40} height={6} rx={3} fill={INK} />
			{[0, 1, 2].map((i) => (
				<g key={i} opacity={Math.min(1, Math.max(0, ((t - 4 - i * 6) % 60) / 6))}>
					{R(74, 44 + i * 36, 52, 26, 8, [C.coral, C.sun, C.leaf][i], {strokeWidth: 4})}
				</g>
			))}
		</g>
	),
	bulb: ({t}) => {
		const g = 0.5 + Math.sin(t / 5) * 0.5;
		return (
			<g>
				<g opacity={0.35 + g * 0.5} stroke={C.sun} strokeWidth={9} strokeLinecap="round">
					{[...Array(8)].map((_, i) => {
						const a = (i / 8) * Math.PI * 2;
						return <line key={i} x1={100 + Math.cos(a) * 82} y1={86 + Math.sin(a) * 82} x2={100 + Math.cos(a) * (96 + g * 6)} y2={86 + Math.sin(a) * (96 + g * 6)} />;
					})}
				</g>
				{Pa('M100,18 C146,18 162,64 140,100 C130,114 128,124 128,134 H72 C72,124 70,114 60,100 C38,64 54,18 100,18 Z', '#FFE066')}
				{R(72, 134, 56, 14, 6, '#C9D2E8')}
				{R(80, 150, 40, 14, 6, '#C9D2E8')}
				<path d="M86,100 l8,-22 l8,22 l8,-22" fill="none" stroke={C.orange} strokeWidth={6} strokeLinecap="round" />
				<path d="M70,50 q10,-16 30,-18" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.7} />
			</g>
		);
	},
	cat: ({t}) => (
		<g>
			<path d={`M140,150 q${40 + Math.sin(t / 6) * 8},-10 ${30},-60`} fill="none" stroke={INK} strokeWidth={22} strokeLinecap="round" />
			<path d={`M140,150 q${40 + Math.sin(t / 6) * 8},-10 ${30},-60`} fill="none" stroke="#FFB45E" strokeWidth={10} strokeLinecap="round" />
			{Pa('M52,60 L60,16 L90,44 Q100,42 110,44 L140,16 L148,60 Q168,100 150,138 Q128,168 100,168 Q72,168 50,138 Q32,100 52,60 Z', '#FFB45E')}
			{Pa('M62,38 l22,16 l-26,6z M138,38 l-22,16 l26,6z', '#FF9AAE', {strokeWidth: 4})}
			<Eyes y={4} />
			<path d="M92,116 q8,8 16,0 M100,108 v8" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
			<path d="M60,110 h-24 M60,120 l-22,8 M140,110 h24 M140,120 l22,8" stroke={INK} strokeWidth={4} strokeLinecap="round" />
			<path d="M100,50 v-0" stroke={INK} />
			<path d="M84,48 q16,-10 32,0" fill="none" stroke="#E98A2B" strokeWidth={8} strokeLinecap="round" />
		</g>
	),
	dog: ({t}) => (
		<g>
			<g transform={`rotate(${Math.sin(t / 4) * 4} 40 70)`}>{Pa('M38,40 Q10,52 22,110 Q44,116 56,86 Z', '#9B6B43')}</g>
			<g transform={`rotate(${-Math.sin(t / 4) * 4} 160 70)`}>{Pa('M162,40 Q190,52 178,110 Q156,116 144,86 Z', '#9B6B43')}</g>
			{Pa('M50,70 Q56,22 100,22 Q144,22 150,70 Q160,140 100,166 Q40,140 50,70 Z', '#E2B385')}
			{Pa('M70,110 Q100,98 130,110 Q136,146 100,152 Q64,146 70,110 Z', '#FFF1D6', {strokeWidth: 5})}
			<Eyes y={-2} />
			{Pa('M90,112 q10,-8 20,0 q-2,10 -10,10 q-8,0 -10,-10 Z', INK, {strokeWidth: 3})}
			<path d="M100,124 v8 M88,136 q12,10 24,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
			<ellipse cx={100} cy={146 + Math.max(0, Math.sin(t / 5)) * 6} rx={9} ry={9 + Math.max(0, Math.sin(t / 5)) * 4} fill={C.coral} />
		</g>
	),
	bird: ({t}) => (
		<g transform={`translate(0 ${Math.sin(t / 7) * 3})`}>
			{Pa('M150,98 l34,-14 l-8,30 l8,22 l-34,-14 Z', C.sun)}
			{Ci(100, 106, 62, '#6EC6FF')}
			<ellipse cx={100} cy={130} rx={36} ry={26} fill="#fff" />
			<g transform={`rotate(${Math.sin(t / 3) * 14} 88 108)`}>{Pa('M60,100 q-40,-4 -42,34 q36,6 56,-14 Z', '#3FA0E8')}</g>
			<circle cx={116} cy={90} r={9} fill="#fff" stroke={INK} strokeWidth={4} />
			<circle cx={118} cy={91} r={4.5} fill={INK} />
			{Pa('M154,96 l30,8 l-30,10 Z', C.orange, {strokeWidth: 5})}
			<path d="M96,44 q-6,-16 6,-28 M108,44 q2,-16 16,-22" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
		</g>
	),
	fish: ({t}) => (
		<g transform={`translate(0 ${Math.sin(t / 8) * 4}) rotate(${Math.sin(t / 8) * 3} 100 100)`}>
			<g transform={`rotate(${Math.sin(t / 3.4) * 14} 52 100)`}>{Pa('M60,100 L12,52 Q26,100 12,148 Z', C.coral)}</g>
			{Pa('M52,100 Q96,32 150,86 Q176,100 150,114 Q96,170 52,100 Z', C.orange)}
			{Pa('M100,52 q10,-26 38,-24 q-6,16 -8,36 Z', C.coral, {strokeWidth: 5})}
			<path d="M96,70 q-10,30 0,60 M116,66 q-8,34 0,68" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" opacity={0.7} />
			<circle cx={142} cy={92} r={10} fill="#fff" stroke={INK} strokeWidth={4} />
			<circle cx={144} cy={93} r={5} fill={INK} />
			<path d="M160,110 q6,4 12,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
			{[0, 1].map((i) => <circle key={i} cx={176 + i * 8} cy={70 - ((t * 1.2 + i * 14) % 44)} r={4 + i * 2} fill="#CFF3FF" stroke={INK} strokeWidth={3} />)}
		</g>
	),
	apple: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 10) * 3} 100 100)`}>
			{Pa('M100,58 C70,36 24,56 30,108 C36,158 76,184 100,170 C124,184 164,158 170,108 C176,56 130,36 100,58 Z', '#FF5A5F')}
			<path d="M52,84 q8,-18 28,-22" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.55} />
			<path d="M100,58 q2,-22 14,-34" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
			{Pa('M106,36 q30,-26 52,-8 q-14,28 -52,8 Z', C.leaf, {strokeWidth: 6})}
		</g>
	),
	pizza: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 12) * 3} 100 100)`}>
			{Pa('M100,184 L26,44 Q100,6 174,44 Z', '#FFD36B')}
			{Pa('M26,44 Q100,6 174,44 Q178,60 168,66 Q100,32 32,66 Q22,60 26,44 Z', '#E8A24A', {strokeWidth: 6})}
			{Ci(78, 82, 13, '#FF5A5F', 5)}
			{Ci(120, 98, 13, '#FF5A5F', 5)}
			{Ci(98, 132, 11, '#FF5A5F', 5)}
			<circle cx={106} cy={66} r={5} fill={C.leaf} />
			<circle cx={70} cy={112} r={5} fill={C.leaf} />
		</g>
	),
	chart: ({t}) => {
		const g = (i: number) => Math.min(1, Math.max(0, (t - 4 - i * 5) / 14));
		const hs = [50, 84, 118];
		return (
			<g>
				{R(20, 26, 160, 148, 16, '#fff')}
				{[0, 1, 2].map((i) => {
					const h = hs[i] * (1 - (1 - g(i)) ** 3);
					return <g key={i}>{R(40 + i * 46, 156 - h, 34, h, 6, [C.sky, C.sun, C.leaf][i])}</g>;
				})}
				<path d={`M36,${120 - 40 * g(2)} L80,${96 - 20 * g(2)} L120,${110 - 30 * g(2)} L162,${50}`} fill="none" stroke={C.coral} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={g(2)} />
				<path d={`M150,40 l16,6 l-14,12 Z`} fill={C.coral} {...S} strokeWidth={4} opacity={g(2)} />
			</g>
		);
	},
	clock: ({t}) => (
		<g>
			{R(40, 8, 24, 24, 8, C.coral)}
			{R(136, 8, 24, 24, 8, C.coral)}
			{Ci(100, 106, 76, '#fff')}
			{Ci(100, 106, 76, 'none')}
			{[...Array(12)].map((_, i) => {
				const a = (i / 12) * Math.PI * 2;
				return <line key={i} x1={100 + Math.sin(a) * 60} y1={106 - Math.cos(a) * 60} x2={100 + Math.sin(a) * 68} y2={106 - Math.cos(a) * 68} stroke={INK} strokeWidth={i % 3 ? 4 : 7} strokeLinecap="round" />;
			})}
			<line x1={100} y1={106} x2={100} y2={58} stroke={INK} strokeWidth={9} strokeLinecap="round" transform={`rotate(${(t * 1.5) % 360} 100 106)`} />
			<line x1={100} y1={106} x2={100} y2={44} stroke={C.coral} strokeWidth={6} strokeLinecap="round" transform={`rotate(${(t * 12) % 360} 100 106)`} />
			{Ci(100, 106, 9, INK, 0)}
		</g>
	),
	rocket: ({t}) => {
		const f = 1 + Math.sin(t * 1.3) * 0.18;
		return (
			<g transform={`rotate(35 100 100) translate(0 ${Math.sin(t / 6) * 4})`}>
				<g transform={`translate(100 150) scale(1 ${f}) translate(-100 -150)`}>
					{Pa('M80,150 Q100,206 120,150 Z', C.sun)}
					{Pa('M90,150 Q100,182 110,150 Z', '#fff', {strokeWidth: 0})}
				</g>
				{Pa('M64,110 L38,150 L74,140 Z M136,110 L162,150 L126,140 Z', C.coral)}
				{Pa('M100,10 C140,34 142,100 130,150 H70 C58,100 60,34 100,10 Z', '#F4F7FF')}
				{Ci(100, 78, 20, '#6EC6FF')}
				<path d="M92,70 q4,-6 10,-6" stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
				{R(70, 132, 60, 18, 6, C.coral, {strokeWidth: 5})}
			</g>
		);
	},
	star: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 9) * 8} 100 100)`}>
			{Pa(star(100, 106, 84, 40), C.sun, {strokeWidth: 8})}
			<path d="M72,78 q10,-14 24,-18" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.7} />
			<circle cx={86} cy={112} r={5} fill={INK} />
			<circle cx={114} cy={112} r={5} fill={INK} />
			<path d="M90,126 q10,10 20,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
		</g>
	),
	heart: ({t}) => {
		const b = 1 + Math.max(0, Math.sin(t / 4)) * 0.08;
		return (
			<g transform={`translate(100 104) scale(${b}) translate(-100 -104)`}>
				{Pa('M100,176 C30,126 14,76 44,48 C68,28 96,40 100,62 C104,40 132,28 156,48 C186,76 170,126 100,176 Z', C.coral, {strokeWidth: 8})}
				<path d="M52,70 q6,-14 22,-16" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.6} />
			</g>
		);
	},
	book: ({t}) => {
		const f = (Math.sin(t / 10) + 1) / 2;
		return (
			<g>
				{Pa('M100,52 Q60,34 18,48 V156 Q60,142 100,162 Z', '#F4F7FF')}
				{Pa('M100,52 Q140,34 182,48 V156 Q140,142 100,162 Z', '#F4F7FF')}
				<path d="M34,76 q30,-8 54,8 M34,98 q30,-8 54,8 M34,120 q30,-8 54,8 M112,84 q24,-16 54,-8 M112,106 q24,-16 54,-8" fill="none" stroke="#9FB1E0" strokeWidth={6} strokeLinecap="round" />
				<g transform={`translate(100 56) scale(${0.2 + f * 0.8} 1) translate(-100 -56)`}>{Pa('M100,52 Q130,36 164,48 V150 Q130,142 100,160 Z', '#FFFFFF', {strokeWidth: 5})}</g>
				{Pa('M100,52 V162', 'none', {strokeWidth: 6})}
				{Pa(star(150, 30, 16, 7), C.sun, {strokeWidth: 4})}
			</g>
		);
	},
	magnifier: ({t}) => (
		<g transform={`translate(${Math.sin(t / 9) * 6} ${Math.cos(t / 9) * 4}) rotate(-10 100 100)`}>
			<path d="M128,128 L178,178" stroke={INK} strokeWidth={30} strokeLinecap="round" />
			<path d="M128,128 L178,178" stroke={C.orange} strokeWidth={16} strokeLinecap="round" />
			{Ci(82, 82, 60, '#CFF3FF', 11)}
			<path d="M50,70 q8,-22 30,-26" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" opacity={0.85} />
		</g>
	),
	key: ({t}) => (
		<g transform={`rotate(${-35 + Math.sin(t / 9) * 5} 100 100)`}>
			{Ci(56, 100, 38, C.sun, 8)}
			{Ci(56, 100, 14, '#fff', 6)}
			{R(88, 90, 92, 20, 8, C.sun)}
			{R(138, 108, 16, 28, 4, C.sun)}
			{R(160, 108, 16, 20, 4, C.sun)}
		</g>
	),
	lock: ({t}) => (
		<g>
			<g transform={`translate(0 ${-Math.max(0, Math.sin(t / 10)) * 10})`}>
				<path d="M60,88 V62 a40,40 0 0 1 80,0 V88" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" />
				<path d="M60,88 V62 a40,40 0 0 1 80,0 V88" fill="none" stroke="#C9D2E8" strokeWidth={12} strokeLinecap="round" />
			</g>
			{R(36, 86, 128, 92, 20, C.sun)}
			{Ci(100, 128, 12, INK, 0)}
			{R(95, 130, 10, 24, 5, INK, {strokeWidth: 0})}
		</g>
	),
	gear: ({t}) => (
		<g transform={`rotate(${t * 2} 100 100)`}>
			{Pa(
				[...Array(8)].map((_, i) => {
					const a = (i / 8) * Math.PI * 2;
					const p = (r: number, d: number) => `${(100 + Math.cos(a + d) * r).toFixed(1)},${(100 + Math.sin(a + d) * r).toFixed(1)}`;
					return `${i ? 'L' : 'M'}${p(62, -0.2)} L${p(84, -0.13)} L${p(84, 0.13)} L${p(62, 0.2)}`;
				}).join(' ') + 'Z',
				'#9FB1E0',
			)}
			{Ci(100, 100, 52, '#C9D2E8')}
			{Ci(100, 100, 22, '#fff', 7)}
		</g>
	),
	sun: ({t}) => (
		<g>
			<g transform={`rotate(${t * 1.2} 100 100)`} stroke={INK} strokeWidth={7} strokeLinejoin="round">
				{[...Array(10)].map((_, i) => {
					const a = (i / 10) * Math.PI * 2;
					const c = (r: number, d: number) => `${100 + Math.cos(a + d) * r},${100 + Math.sin(a + d) * r}`;
					return <path key={i} d={`M${c(64, -0.15)} L${c(94, 0)} L${c(64, 0.15)} Z`} fill={C.orange} />;
				})}
			</g>
			{Ci(100, 100, 56, C.sun)}
			<circle cx={84} cy={96} r={6} fill={INK} />
			<circle cx={116} cy={96} r={6} fill={INK} />
			<path d="M84,116 q16,14 32,0" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
			<ellipse cx={72} cy={112} rx={9} ry={6} fill={C.cheek} opacity={0.8} />
			<ellipse cx={128} cy={112} rx={9} ry={6} fill={C.cheek} opacity={0.8} />
		</g>
	),
	moon: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 14) * 5} 100 100)`}>
			{Pa('M132,22 A84,84 0 1 0 178,128 A68,68 0 0 1 132,22 Z', '#FFE9A3', {strokeWidth: 8})}
			{Ci(70, 96, 10, '#F2D27C', 5)}
			{Ci(92, 138, 8, '#F2D27C', 5)}
			<path d={star(160, 46, 14, 6)} fill={C.sun} {...S} strokeWidth={4} />
			<g opacity={0.5 + Math.sin(t / 5) * 0.5}>{Pa(star(172, 150, 10, 4), '#fff', {strokeWidth: 4})}</g>
		</g>
	),
	tree: ({t}) => (
		<g>
			{R(86, 112, 28, 70, 8, '#A9703C')}
			<g transform={`rotate(${Math.sin(t / 13) * 2.5} 100 120)`}>
				{Ci(100, 62, 50, '#4FC46A', 8)}
				{Ci(58, 100, 38, '#5BCB6E', 8)}
				{Ci(142, 100, 38, '#5BCB6E', 8)}
				{Ci(100, 98, 40, '#5BCB6E', 0)}
				<path d="M74,42 q10,-14 28,-14" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.45} />
				{Ci(76, 78, 7, C.coral, 4)}
				{Ci(124, 94, 7, C.coral, 4)}
			</g>
		</g>
	),
	flower: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 11) * 4} 100 180)`}>
			<path d="M100,100 V184" stroke={INK} strokeWidth={16} strokeLinecap="round" />
			<path d="M100,100 V184" stroke={C.leaf} strokeWidth={7} strokeLinecap="round" />
			{Pa('M100,150 q-44,-22 -52,-6 q8,28 52,6 Z', C.leaf, {strokeWidth: 6})}
			{[...Array(6)].map((_, i) => <ellipse key={i} cx={100} cy={46} rx={22} ry={32} fill={['#FF8FB1', '#FFB3CB'][i % 2]} {...S} transform={`rotate(${i * 60} 100 80)`} strokeWidth={6} />)}
			{Ci(100, 80, 20, C.sun, 6)}
		</g>
	),
	house: ({t}) => (
		<g>
			{R(36, 86, 128, 92, 8, '#FFE9C9')}
			{Pa('M20,92 L100,22 L180,92 Z', C.coral)}
			{R(84, 124, 32, 54, 8, '#8C6BFF')}
			<circle cx={108} cy={152} r={3.5} fill={C.sun} />
			{R(46, 104, 28, 26, 6, '#CFF3FF', {strokeWidth: 5})}
			{R(126, 104, 28, 26, 6, '#CFF3FF', {strokeWidth: 5})}
			{R(132, 36, 18, 34, 4, '#C9D2E8')}
			<g opacity={0.8}>{[0, 1].map((i) => <circle key={i} cx={141 + Math.sin((t + i * 14) / 8) * 6} cy={26 - ((t * 0.8 + i * 14) % 28)} r={6 + i * 2} fill="#fff" stroke={INK} strokeWidth={3} />)}</g>
		</g>
	),
	car: ({t}) => (
		<g transform={`translate(0 ${Math.sin(t * 1.4) * 1.6})`}>
			{Pa('M16,128 V100 Q16,90 28,88 L58,84 L82,52 Q88,46 98,46 H132 Q142,46 148,54 L166,88 Q184,92 184,108 V128 Z', '#FF6B6B')}
			{Pa('M84,60 L66,86 H110 V56 H94 Z M122,56 V86 H152 L136,60 Z', '#CFF3FF', {strokeWidth: 5})}
			{[56, 146].map((x) => (
				<g key={x} transform={`rotate(${t * 14} ${x} 134)`}>
					{Ci(x, 134, 26, '#3B4A86', 8)}
					{Ci(x, 134, 10, '#C9D2E8', 5)}
				</g>
			))}
			<rect x={172} y={104} width={14} height={12} rx={4} fill={C.sun} stroke={INK} strokeWidth={4} />
		</g>
	),
	plane: ({t}) => (
		<g transform={`translate(0 ${Math.sin(t / 8) * 5}) rotate(-12 100 100)`}>
			{Pa('M12,100 Q12,78 44,76 H146 Q188,80 188,100 Q188,120 146,124 H44 Q12,122 12,100 Z', '#F4F7FF')}
			{Pa('M70,80 L38,34 H62 L116,80 Z', C.sky)}
			{Pa('M70,120 L38,166 H62 L116,120 Z', C.sky)}
			{Pa('M24,80 L12,52 H34 L44,80 Z', C.coral, {strokeWidth: 5})}
			{[100, 124, 148].map((x) => <circle key={x} cx={x} cy={96} r={7} fill="#CFF3FF" stroke={INK} strokeWidth={4} />)}
		</g>
	),
	battery: ({t}) => {
		const lv = ((t / 12) % 4) | 0;
		return (
			<g>
				{R(24, 54, 140, 92, 16, '#F4F7FF')}
				{R(164, 80, 18, 40, 6, '#C9D2E8')}
				{[0, 1, 2].map((i) => (i < lv ? <g key={i}>{R(36 + i * 40, 66, 32, 68, 8, C.leaf, {strokeWidth: 4})}</g> : null))}
				<path d="M104,40 l-22,40 h22 l-10,36 l36,-52 h-24 l12,-24 Z" fill={C.sun} {...S} strokeWidth={5} transform="translate(-4 8)" />
			</g>
		);
	},
	wifi: ({t}) => (
		<g>
			{[0, 1, 2].map((i) => (
				<path key={i} d={`M${100 - 28 * (i + 1)},${98 - 14 * i - 10 + 20} a${40 * (i + 1) * 0.8},${40 * (i + 1) * 0.8} 0 0 1 ${56 * (i + 1)},0`} fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" opacity={(t / 8 + 3 - i) % 4 > 1 ? 1 : 0.35} />
			))}
			{[0, 1, 2].map((i) => (
				<path key={i} d={`M${100 - 28 * (i + 1)},${98 - 14 * i - 10 + 20} a${40 * (i + 1) * 0.8},${40 * (i + 1) * 0.8} 0 0 1 ${56 * (i + 1)},0`} fill="none" stroke={C.sky} strokeWidth={12} strokeLinecap="round" opacity={(t / 8 + 3 - i) % 4 > 1 ? 1 : 0.35} />
			))}
			{Ci(100, 150, 15, C.sky)}
		</g>
	),
	trophy: ({t}) => (
		<g>
			{Pa('M52,40 H148 V80 Q148,128 100,134 Q52,128 52,80 Z', C.sun)}
			<path d="M52,54 Q16,52 22,86 Q28,108 58,108 M148,54 Q184,52 178,86 Q172,108 142,108" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
			<path d="M52,54 Q16,52 22,86 Q28,108 58,108 M148,54 Q184,52 178,86 Q172,108 142,108" fill="none" stroke={C.sun} strokeWidth={6} strokeLinecap="round" />
			{R(88, 132, 24, 28, 4, C.orange)}
			{R(60, 158, 80, 22, 8, C.grape)}
			<path d={star(100, 82, 20, 9)} fill="#fff" {...S} strokeWidth={4} />
			<path d="M66,56 q4,32 14,50" stroke="#fff" strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.5} />
			<g opacity={0.4 + 0.6 * Math.abs(Math.sin(t / 6))}>{Pa(star(156, 28, 12, 5), '#fff', {strokeWidth: 4})}</g>
		</g>
	),
	question: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 9) * 8} 100 100)`}>
			<path d="M64,64 Q64,24 102,24 Q140,24 140,62 Q140,88 114,104 Q100,114 100,128" fill="none" stroke={INK} strokeWidth={46} strokeLinecap="round" />
			<path d="M64,64 Q64,24 102,24 Q140,24 140,62 Q140,88 114,104 Q100,114 100,128" fill="none" stroke={C.grape} strokeWidth={26} strokeLinecap="round" />
			{Ci(100, 168, 18, C.grape, 8)}
		</g>
	),
	shield: ({t}) => (
		<g>
			{Pa('M100,16 L168,40 V94 Q168,150 100,186 Q32,150 32,94 V40 Z', '#6EC6FF')}
			{Pa('M100,34 L152,52 V94 Q152,136 100,164 Z', '#4FA9F2', {strokeWidth: 0})}
			<path d="M68,98 l24,24 l44,-52" fill="none" stroke={INK} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
			<path d="M68,98 l24,24 l44,-52" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={150} strokeDashoffset={Math.max(0, 150 - t * 8)} />
		</g>
	),
	brain: ({t}) => (
		<g transform={`scale(${1 + Math.sin(t / 7) * 0.025}) `} style={{transformOrigin: '100px 100px'}}>
			{Pa('M100,36 C80,14 46,24 46,56 C20,60 14,98 34,114 C28,142 56,168 82,152 C90,170 110,170 118,152 C144,168 172,142 166,114 C186,98 180,60 154,56 C154,24 120,14 100,36 Z', '#FF9EC0')}
			<path d="M100,38 V150 M60,66 q18,4 22,22 M140,66 q-18,4 -22,22 M54,120 q20,-6 28,10 M146,120 q-20,-6 -28,10" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
			<g opacity={0.5 + 0.5 * Math.abs(Math.sin(t / 6))}>{Pa(star(166, 28, 12, 5), C.sun, {strokeWidth: 4})}</g>
		</g>
	),
	flask: ({t}) => (
		<g>
			{Pa('M74,20 H126 M80,20 V78 L36,152 Q28,176 56,176 H144 Q172,176 164,152 L120,78 V20', '#E3F7FF', {strokeWidth: 8})}
			{Pa('M56,134 L44,152 Q38,170 58,170 H142 Q162,170 156,152 L144,134 Q124,124 100,134 Q76,144 56,134 Z', '#8C6BFF', {strokeWidth: 5})}
			{[0, 1, 2].map((i) => <circle key={i} cx={78 + i * 24 + Math.sin(t / 6 + i) * 4} cy={150 - ((t * 1.3 + i * 17) % 60)} r={6 - i} fill="#fff" stroke={INK} strokeWidth={3} opacity={0.9} />)}
			{R(66, 12, 68, 16, 8, C.orange)}
		</g>
	),
	drop: ({t}) => (
		<g transform={`translate(0 ${Math.sin(t / 8) * 5})`}>
			{Pa('M100,16 C150,80 170,106 170,128 C170,162 140,184 100,184 C60,184 30,162 30,128 C30,106 50,80 100,16 Z', '#5CC8FF')}
			<path d="M64,128 q0,24 24,34" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.7} />
			<circle cx={86} cy={118} r={5} fill={INK} />
			<circle cx={116} cy={118} r={5} fill={INK} />
			<path d="M92,134 q10,10 20,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
		</g>
	),
	fire: ({t}) => {
		const s = 1 + Math.sin(t * 0.9) * 0.05;
		return (
			<g transform={`translate(100 180) scale(${s} ${1 + Math.sin(t * 1.2) * 0.07}) translate(-100 -180)`}>
				{Pa('M100,16 C108,60 156,76 156,128 C156,166 130,186 100,186 C70,186 44,166 44,128 C44,100 62,84 70,64 C84,80 84,92 92,96 C98,70 92,40 100,16 Z', C.orange, {strokeWidth: 8})}
				{Pa('M100,92 C112,116 136,124 136,146 C136,166 120,176 100,176 C80,176 64,166 64,146 C64,128 90,118 100,92 Z', C.sun, {strokeWidth: 0})}
				{Pa('M100,128 C106,142 118,146 118,158 C118,168 110,172 100,172 C90,172 82,168 82,158 C82,148 94,142 100,128 Z', '#FFF3B0', {strokeWidth: 0})}
			</g>
		);
	},
	bag: ({t}) => (
		<g transform={`rotate(${Math.sin(t / 10) * 3} 100 150)`}>
			{Pa('M70,34 L82,62 H118 L130,34 Q100,22 70,34 Z', '#C9A36A', {strokeWidth: 6})}
			{Pa('M80,60 C30,92 20,176 100,176 C180,176 170,92 120,60 Z', '#E6BF7E')}
			<text x={100} y={146} textAnchor="middle" fontSize={64} fontWeight={800} fill={INK} fontFamily="sans-serif">$</text>
			<path d="M64,100 q6,-12 20,-18" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.5} />
		</g>
	),
	cloud: ({t}) => (
		<g transform={`translate(${Math.sin(t / 16) * 8} 0)`}>
			{Pa('M52,150 Q18,150 18,118 Q18,90 50,88 Q54,50 96,50 Q132,50 140,80 Q184,76 184,118 Q184,150 150,150 Z', '#fff')}
			<circle cx={78} cy={108} r={6} fill={INK} />
			<circle cx={118} cy={108} r={6} fill={INK} />
			<path d="M88,124 q10,10 20,0" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
			{[0, 1, 2].map((i) => <path key={i} d={`M${70 + i * 28},${164 + ((t * 2 + i * 9) % 22)} v10`} stroke="#5CC8FF" strokeWidth={7} strokeLinecap="round" />)}
		</g>
	),
	camera: ({t}) => {
		const f = Math.max(0, 1 - ((t % 70) / 6));
		return (
			<g>
				{R(18, 56, 164, 112, 20, '#6B7BC0')}
				{Pa('M66,56 L78,34 H122 L134,56 Z', '#6B7BC0')}
				{Ci(100, 112, 38, '#F4F7FF', 8)}
				{Ci(100, 112, 24, '#5CC8FF', 6)}
				<circle cx={92} cy={104} r={6} fill="#fff" />
				{R(30, 66, 24, 14, 6, C.sun, {strokeWidth: 4})}
				<circle cx={160} cy={76} r={6} fill={C.coral} />
				<circle cx={100} cy={112} r={70} fill="#fff" opacity={f} stroke="none" />
			</g>
		);
	},
	cup: ({t}) => (
		<g>
			{[0, 1, 2].map((i) => <path key={i} d={`M${72 + i * 24},${52 - ((t * 0.9 + i * 12) % 26)} q-8,-10 0,-20`} fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" opacity={0.85 - ((t * 0.9 + i * 12) % 26) / 40} />)}
			<path d="M148,86 h14 Q184,90 182,112 Q180,134 152,136" fill="none" stroke={INK} strokeWidth={22} strokeLinecap="round" />
			<path d="M148,86 h14 Q184,90 182,112 Q180,134 152,136" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" />
			{Pa('M32,70 H156 V120 Q156,170 94,170 Q32,170 32,120 Z', C.coral)}
			<path d="M32,70 H156" stroke={INK} strokeWidth={8} />
			<path d="M44,70 Q94,86 144,70 V82 Q94,98 44,82 Z" fill="#8B5A3A" stroke="none" />
			{Pa(star(94, 128, 18, 8), '#fff', {strokeWidth: 4})}
		</g>
	),
};

export const PROP_IDS = Object.keys(PROPS) as PropId[];
