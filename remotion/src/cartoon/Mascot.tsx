// "Noru": the NORS mascot. An original chubby sprout-blob drawn from SVG primitives: mint body,
// cream belly, round ears, a bobbing yellow bulb on a stalk, big eyes, thick navy outline.
// Every part is a separate element so it can move: blink, mouth (0..1 open), 6 arm poses,
// 4 expressions, squash and stretch, antenna that lags behind the body.
import React from 'react';
import {C, INK, lerp, easeOut} from './theme';
import type {CartoonMood, CartoonPose} from '../types';

export type MascotProps = {
	uid: string; // unique per instance (clip ids)
	pose: CartoonPose;
	prevPose: CartoonPose;
	poseT: number; // frames since the pose changed
	mood: CartoonMood;
	prevMood: CartoonMood;
	moodT: number;
	mouth: number; // 0 closed .. 1 wide open
	blink: number; // 0 open .. 1 closed
	t: number; // global frame (idle motion)
	pointDir: 1 | -1; // which side the pointing / waving arm reaches to (-1 = viewer left)
	lookX?: number; // -1..1
	lookY?: number;
	sway?: number; // antenna lag, -1..1
};

type V = [number, number];
type Arms = {l: V; r: V; lBend: number; rBend: number};

// shoulders (viewBox 400x480): left (66,300) right (334,300). Hand targets per pose.
const SH_L: V = [66, 300];
const SH_R: V = [334, 300];

function armsFor(pose: CartoonPose, dir: 1 | -1, t: number): Arms {
	const idle: Arms = {l: [34 + Math.sin(t / 17) * 3, 372], r: [366 - Math.sin(t / 17) * 3, 372], lBend: 16, rBend: 16};
	switch (pose) {
		case 'point': {
			// the arm on the pointing side reaches out and slightly up, the other hangs
			const reach: V = [dir === 1 ? 392 + 8 : 8, 232 + Math.sin(t / 5) * 4];
			return dir === 1 ? {...idle, r: reach, rBend: -4} : {...idle, l: reach, lBend: -4};
		}
		case 'wave': {
			const w = Math.sin(t / 2.6) * 22;
			const raised: V = [dir === 1 ? 372 + w : 28 + w, 128 + Math.abs(w) * 0.2];
			return dir === 1 ? {...idle, r: raised, rBend: 6} : {...idle, l: raised, lBend: 6};
		}
		case 'shrug':
			return {l: [8, 262 + Math.sin(t / 9) * 3], r: [392, 262 + Math.sin(t / 9) * 3], lBend: 34, rBend: 34};
		case 'think':
			return dir === 1
				? {l: [34, 372], r: [244, 322 + Math.sin(t / 14) * 2], lBend: 16, rBend: -26}
				: {l: [156, 322 + Math.sin(t / 14) * 2], r: [366, 372], lBend: -26, rBend: 16};
		case 'cheer': {
			const b = Math.sin(t / 3.2) * 10;
			return {l: [26, 124 + b], r: [374, 124 - b], lBend: 8, rBend: 8};
		}
		default:
			return idle;
	}
}

const mixArms = (a: Arms, b: Arms, k: number): Arms => ({
	l: [lerp(a.l[0], b.l[0], k), lerp(a.l[1], b.l[1], k)],
	r: [lerp(a.r[0], b.r[0], k), lerp(a.r[1], b.r[1], k)],
	lBend: lerp(a.lBend, b.lBend, k),
	rBend: lerp(a.rBend, b.rBend, k),
});

const Arm: React.FC<{from: V; to: V; side: 1 | -1; bend: number; finger?: boolean}> = ({from, to, side, bend, finger}) => {
	const mx = (from[0] + to[0]) / 2 + side * bend;
	const my = (from[1] + to[1]) / 2 + 26;
	const d = `M${from[0]},${from[1]} Q${mx},${my} ${to[0]},${to[1]}`;
	const ang = Math.atan2(to[1] - my, to[0] - mx);
	return (
		<g>
			<path d={d} fill="none" stroke={INK} strokeWidth={50} strokeLinecap="round" />
			<path d={d} fill="none" stroke={C.mint} strokeWidth={34} strokeLinecap="round" />
			{finger ? (
				<g transform={`translate(${to[0]} ${to[1]}) rotate(${(ang * 180) / Math.PI})`}>
					<rect x={6} y={-9} width={46} height={18} rx={9} fill={C.mint} stroke={INK} strokeWidth={7} />
				</g>
			) : null}
			<circle cx={to[0]} cy={to[1]} r={27} fill={C.mint} stroke={INK} strokeWidth={8} />
			<ellipse cx={to[0] - 7} cy={to[1] - 8} rx={7} ry={5} fill="#fff" opacity={0.55} />
		</g>
	);
};

const Brow: React.FC<{a: V; b: V; c: V}> = ({a, b, c}) => (
	<path d={`M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
);

type MoodShape = {eye: number; pupil: number; brows: [V, V, V, V, V, V]; corner: [number, number]; ctrl: number; look: V; lidL: number; lidR: number; sweat: boolean};
// brows: left a,b,ctrl ... encoded as [aL,bL,cL,aR,bR,cR]
const MOODS: Record<CartoonMood, MoodShape> = {
	happy: {eye: 1, pupil: 20, brows: [[112, 160], [180, 160], [146, 148], [220, 160], [288, 160], [254, 148]], corner: [282, 282], ctrl: 306, look: [0, 0], lidL: 0, lidR: 0, sweat: false},
	wow: {eye: 1.14, pupil: 15, brows: [[110, 140], [182, 136], [146, 122], [218, 136], [290, 140], [254, 122]], corner: [292, 292], ctrl: 292, look: [0, 0], lidL: 0, lidR: 0, sweat: false},
	think: {eye: 1, pupil: 20, brows: [[112, 170], [180, 160], [146, 164], [220, 138], [288, 150], [254, 128]], corner: [292, 284], ctrl: 292, look: [0.6, -0.9], lidL: 0.18, lidR: 0, sweat: false},
	oops: {eye: 1.02, pupil: 21, brows: [[112, 176], [182, 148], [146, 156], [218, 148], [288, 176], [254, 156]], corner: [296, 296], ctrl: 280, look: [0, 0.5], lidL: 0, lidR: 0, sweat: true},
};

export const Mascot: React.FC<MascotProps> = ({uid, pose, prevPose, poseT, mood, prevMood, moodT, mouth, blink, t, pointDir, lookX = 0, lookY = 0, sway = 0}) => {
	const k = easeOut(poseT / 9);
	const arms = mixArms(armsFor(prevPose, pointDir, t), armsFor(pose, pointDir, t), k);
	const mk = easeOut(moodT / 6);
	const A = MOODS[prevMood];
	const B = MOODS[mood];
	const mix = (f: (m: MoodShape) => number) => lerp(f(A), f(B), mk);
	const eyeS = mix((m) => m.eye);
	const pupil = mix((m) => m.pupil);
	const lx = mix((m) => m.look[0]) * 0.55 + lookX;
	const ly = mix((m) => m.look[1]) * 0.55 + lookY;
	const corner = mix((m) => m.corner[0]);
	const cornerR = mix((m) => m.corner[1]);
	const ctrl = mix((m) => m.ctrl);
	const br = B.brows.map((p, i) => [lerp(A.brows[i][0], p[0], mk), lerp(A.brows[i][1], p[1], mk)] as V);
	const wowK = mood === 'wow' ? mk : prevMood === 'wow' ? 1 - mk : 0;
	const o = Math.max(mouth, wowK * 0.55);
	const eyeH = 1 - Math.min(1, blink) * 0.93;
	const antennaRot = Math.sin(t / 8) * 6 + sway * 16;
	const bulbPulse = 1 + Math.sin(t / 6) * 0.05;

	// mouth: top lip and bottom lip are two quadratic curves between the same corners
	const x0 = 168;
	const x1 = 232;
	const topCtrl = ctrl - o * 14 * (ctrl > 290 ? 1 : 0.2);
	const h = o * 40;
	const botCtrl = topCtrl + 2 * h + (wowK > 0 ? wowK * 16 : 0);
	const yL = corner;
	const yR = cornerR;
	const mouthW = lerp(1, 0.72, wowK);
	const xa = 200 - (200 - x0) * mouthW;
	const xb = 200 + (x1 - 200) * mouthW;
	const mouthPath = `M${xa},${yL} Q200,${topCtrl} ${xb},${yR} Q200,${botCtrl} ${xa},${yL} Z`;
	const clipId = `mc-${uid}`;
	const showTeeth = o > 0.25;

	const eye = (cx: number, lid: number) => (
		<g transform={`translate(${cx} 218) scale(${eyeS} ${eyeS * eyeH * (1 - lid * 0.5)}) translate(${-cx} -218)`}>
			<ellipse cx={cx} cy={218} rx={34} ry={41} fill="#fff" stroke={INK} strokeWidth={7} />
			<circle cx={cx + lx * 12} cy={222 + ly * 14} r={pupil} fill={INK} />
			<circle cx={cx + lx * 12 - 7} cy={222 + ly * 14 - 8} r={6.5} fill="#fff" />
			<circle cx={cx + lx * 12 + 6} cy={222 + ly * 14 + 8} r={3.2} fill="#fff" />
		</g>
	);

	return (
		<svg viewBox="0 0 400 480" width={400} height={480} style={{overflow: 'visible'}}>
			<defs>
				<clipPath id={clipId}>
					<path d={mouthPath} />
				</clipPath>
			</defs>
			{/* feet */}
			<ellipse cx={142} cy={434} rx={46} ry={22} fill={C.orange} stroke={INK} strokeWidth={8} />
			<ellipse cx={258} cy={434} rx={46} ry={22} fill={C.orange} stroke={INK} strokeWidth={8} />
			{/* antenna (rotates around its base, lags the body) */}
			<g transform={`rotate(${antennaRot} 200 76)`}>
				<path d="M200,80 Q196,44 214,22" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" />
				<path d="M200,80 Q196,44 214,22" fill="none" stroke={C.mintDark} strokeWidth={6} strokeLinecap="round" />
				<g transform={`translate(214 20) scale(${bulbPulse}) translate(-214 -20)`}>
					<circle cx={214} cy={20} r={24} fill={C.sun} stroke={INK} strokeWidth={8} />
					<circle cx={207} cy={13} r={7} fill="#fff" opacity={0.75} />
				</g>
			</g>
			{/* ears */}
			<circle cx={82} cy={140} r={36} fill={C.mintDark} stroke={INK} strokeWidth={8} />
			<circle cx={318} cy={140} r={36} fill={C.mintDark} stroke={INK} strokeWidth={8} />
			<circle cx={82} cy={140} r={16} fill={C.cheek} opacity={0.8} />
			<circle cx={318} cy={140} r={16} fill={C.cheek} opacity={0.8} />
			{/* body */}
			<path d="M200,70 C292,70 346,150 350,262 C354,372 312,436 200,438 C88,436 46,372 50,262 C54,150 108,70 200,70 Z" fill={C.mint} stroke={INK} strokeWidth={9} strokeLinejoin="round" />
			<path d="M92,170 C104,128 140,102 176,96" fill="none" stroke="#fff" strokeWidth={10} strokeLinecap="round" opacity={0.45} />
			<ellipse cx={200} cy={370} rx={88} ry={56} fill={C.belly} />
			{/* arms behind face parts but over the body */}
			<Arm from={SH_L} to={arms.l} side={-1} bend={arms.lBend} finger={pose === 'point' && pointDir === -1} />
			<Arm from={SH_R} to={arms.r} side={1} bend={arms.rBend} finger={pose === 'point' && pointDir === 1} />
			{/* face */}
			<ellipse cx={108} cy={278} rx={24} ry={15} fill={C.cheek} opacity={0.85} />
			<ellipse cx={292} cy={278} rx={24} ry={15} fill={C.cheek} opacity={0.85} />
			{eye(150, B.lidL * mk + A.lidL * (1 - mk))}
			{eye(250, B.lidR * mk + A.lidR * (1 - mk))}
			<Brow a={br[0]} b={br[1]} c={br[2]} />
			<Brow a={br[3]} b={br[4]} c={br[5]} />
			<path d={mouthPath} fill="#7A1F3D" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
			<g clipPath={`url(#${clipId})`}>
				<ellipse cx={200} cy={lerp(yL, botCtrl, 0.5) + 6} rx={26} ry={14 + o * 6} fill={C.coral} />
				{showTeeth ? <rect x={176} y={Math.min(yL, topCtrl) - 6} width={48} height={12} rx={5} fill="#fff" /> : null}
			</g>
			{mood === 'oops' ? (
				<g transform={`translate(${312 + Math.sin(t / 8) * 2} ${150 + ((t % 40) / 40) * 10})`}>
					<path d="M0,-26 C16,-4 20,10 0,18 C-20,10 -16,-4 0,-26 Z" fill="#8FE3FF" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
				</g>
			) : null}
		</svg>
	);
};
