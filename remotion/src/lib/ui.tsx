// Shared building blocks: safe area, entrances, highlighted text, backdrops, icons, grain.
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise2D, noise3D} from '@remotion/noise';
import {measureText} from '@remotion/layout-utils';
import {FONTS, family, type FontKey} from './fonts';
import {alpha, mix, type Look} from './look';

// 1080x1920. No text in the top 250 px and the bottom 380 px (platform UI).
export const W = 1080;
export const H = 1920;
export const SAFE_TOP = 250;
export const SAFE_BOTTOM = H - 380; // 1540
// Scene graphics live above the caption band.
export const CONTENT = {top: 300, bottom: 1190, left: 84, right: W - 84};
export const CONTENT_W = CONTENT.right - CONTENT.left;

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Spring entrance 0→1 starting at `delay` frames. */
export const useIn = (delay = 0, snappy = true, stiffness?: number) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({frame: frame - delay, fps, config: snappy ? {damping: 14, stiffness: stiffness ?? 190, mass: 0.6} : {damping: 22, stiffness: stiffness ?? 110, mass: 0.9}});
};

export const ease = Easing.bezier(0.16, 1, 0.3, 1);

/** Largest font size (px) at which `text` fits in `width`, between min and max. */
export function fitSize(text: string, width: number, font: FontKey, max: number, min = 40, caps = false): number {
	const t = caps ? text.toUpperCase() : text;
	const fam = family(font);
	const estimate = Math.floor(width / (t.length * FONTS[font].width));
	// measure only once the real font is in the document (measureText caches its results)
	const ready = typeof document !== 'undefined' && document.fonts.check(`${FONTS[font].weight} 100px "${fam.split(',')[0].replace(/['"]/g, '')}"`, t);
	if (ready) {
		try {
			const m = measureText({text: t, fontFamily: fam, fontSize: 100, fontWeight: String(FONTS[font].weight), letterSpacing: '0px'});
			if (m.width > 0) return Math.max(min, Math.min(max, Math.floor((width / m.width) * 100)));
		} catch {
			/* fall back to the estimate */
		}
	}
	return Math.max(min, Math.min(max, estimate));
}

/** Words to highlight: matches ignore case and punctuation. */
export const norm = (w: string) => w.toLowerCase().replace(/[^0-9a-z%]/g, '');
export const isEm = (word: string, em: string[]) => em.some((e) => e && (norm(e) === norm(word) || norm(e).split(' ').includes(norm(word))));

/** Display text that rises in word by word; emphasized words get the accent and a marker sweep. */
export const RiseText: React.FC<{
	text: string;
	em?: string[];
	look: Look;
	size: number;
	delay?: number;
	stagger?: number;
	color?: string;
	accent?: string;
	align?: 'left' | 'center';
	marker?: boolean;
	lineHeight?: number;
	width?: number;
}> = ({text, em = [], look, size, delay = 0, stagger = 2.5, color, accent, align, marker = true, lineHeight = 1.02, width = CONTENT_W}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const caps = FONTS[look.display].caps;
	const words = text.split(/\s+/).filter(Boolean);
	return (
		<div
			style={{
				fontFamily: family(look.display),
				fontWeight: FONTS[look.display].weight,
				fontSize: size,
				lineHeight,
				color: color ?? look.ink,
				textTransform: caps ? 'uppercase' : 'none',
				letterSpacing: caps ? '0.01em' : '-0.02em',
				textAlign: align ?? look.align,
				width,
				display: 'flex',
				flexWrap: 'wrap',
				justifyContent: (align ?? look.align) === 'center' ? 'center' : 'flex-start',
				columnGap: size * 0.24,
			}}
		>
			{words.map((w, i) => {
				const d = delay + i * stagger;
				const p = spring({frame: frame - d, fps, config: look.motion === 'snappy' ? {damping: 15, stiffness: 210, mass: 0.55} : {damping: 20, stiffness: 120}});
				const hot = isEm(w, em);
				const sweep = interpolate(frame, [d + 6, d + 16], [0, 1], {...clamp, easing: ease});
				return (
					<span key={i} style={{display: 'inline-block', overflow: 'hidden', paddingBottom: size * 0.08, marginBottom: -size * 0.08}}>
						<span
							style={{
								display: 'inline-block',
								position: 'relative',
								transform: `translateY(${(1 - p) * 105}%) rotate(${(1 - p) * 6}deg)`,
								color: hot ? (marker ? onMarker(look) : accent ?? look.accent) : undefined,
							}}
						>
							{hot && marker ? (
								<span
									style={{
										position: 'absolute',
										left: -size * 0.08,
										right: -size * 0.08,
										top: '12%',
										bottom: '6%',
										background: accent ?? look.accent,
										transformOrigin: 'left center',
										transform: `scaleX(${sweep}) skewX(-6deg)`,
										borderRadius: Math.min(look.radius, 14),
										zIndex: 0,
									}}
								/>
							) : null}
							<span style={{position: 'relative', zIndex: 1}}>{w}</span>
						</span>
					</span>
				);
			})}
		</div>
	);
};

export const onMarker = (look: Look) => {
	// text on the accent marker
	const a = look.accent.replace('#', '');
	const n = parseInt(a, 16);
	const l = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
	return l > 150 ? '#0B0B0B' : '#FFFFFF';
};

/** Small uppercase label used above diagrams and charts. */
export const Kicker: React.FC<{text: string; look: Look; delay?: number; color?: string}> = ({text, look, delay = 0, color}) => {
	const p = useIn(delay, look.motion === 'snappy');
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: 14,
				fontFamily: family(look.body),
				fontWeight: 700,
				fontSize: 34,
				letterSpacing: '0.16em',
				textTransform: 'uppercase',
				color: color ?? look.accent,
				opacity: p,
				transform: `translateX(${(1 - p) * -30}px)`,
			}}
		>
			<span style={{width: 44 * p, height: 5, background: color ?? look.accent, borderRadius: 3}} />
			{text}
		</div>
	);
};

// ───────────────────────── backdrops ─────────────────────────

/** Animated designed background. `t` = absolute frame so motion continues across scenes. */
export const Backdrop: React.FC<{look: Look; t: number; seed: string; shade?: number}> = ({look, t, seed, shade = 0}) => {
	const base = shade ? mix(look.bg, look.bg2, Math.min(1, shade)) : look.bg;
	const line = alpha(look.ink, look.dark ? 0.07 : 0.09);
	const glowA = alpha(look.accent, look.dark ? 0.32 : 0.22);
	const glowB = alpha(look.accent2, look.dark ? 0.22 : 0.16);
	const nx = (k: number) => noise2D(seed + k, t / 240, k) * 160;
	const blobs = (
		<>
			<div style={{position: 'absolute', width: 1100, height: 1100, left: -380 + nx(1), top: -260 + nx(2), borderRadius: '50%', background: `radial-gradient(circle, ${glowA} 0%, transparent 62%)`}} />
			<div style={{position: 'absolute', width: 1200, height: 1200, left: 300 + nx(3), top: 980 + nx(4), borderRadius: '50%', background: `radial-gradient(circle, ${glowB} 0%, transparent 60%)`}} />
		</>
	);
	let pattern: React.ReactNode = null;
	switch (look.backdrop) {
		case 'grid': {
			const off = (t * 0.6) % 90;
			pattern = (
				<div
					style={{
						position: 'absolute',
						inset: -200,
						backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`,
						backgroundSize: '90px 90px',
						backgroundPosition: `0 ${off}px`,
						transform: 'perspective(900px) rotateX(38deg) translateY(380px) scale(1.6)',
						maskImage: 'linear-gradient(to bottom, transparent 0%, black 45%, black 100%)',
					}}
				/>
			);
			break;
		}
		case 'dots': {
			const off = (t * 0.35) % 48;
			pattern = (
				<div
					style={{
						position: 'absolute',
						inset: -60,
						backgroundImage: `radial-gradient(${alpha(look.ink, look.dark ? 0.16 : 0.18)} 2.4px, transparent 2.6px)`,
						backgroundSize: '48px 48px',
						backgroundPosition: `${off}px ${off}px`,
						maskImage: 'radial-gradient(ellipse at 50% 40%, black 20%, transparent 75%)',
					}}
				/>
			);
			break;
		}
		case 'stripes': {
			const off = (t * 0.8) % 120;
			pattern = (
				<div
					style={{
						position: 'absolute',
						inset: -400,
						backgroundImage: `repeating-linear-gradient(-32deg, ${line} 0px, ${line} 26px, transparent 26px, transparent 120px)`,
						backgroundPosition: `${off}px 0`,
						maskImage: 'linear-gradient(160deg, black 0%, transparent 55%)',
					}}
				/>
			);
			break;
		}
		case 'rings': {
			const s = 1 + ((t % 180) / 180) * 0.12;
			pattern = (
				<div
					style={{
						position: 'absolute',
						left: '50%',
						top: '38%',
						width: 2600,
						height: 2600,
						marginLeft: -1300,
						marginTop: -1300,
						transform: `scale(${s})`,
						backgroundImage: `repeating-radial-gradient(circle, transparent 0px, transparent 70px, ${line} 70px, ${line} 73px)`,
						maskImage: 'radial-gradient(circle, black 0%, transparent 60%)',
					}}
				/>
			);
			break;
		}
		case 'beams': {
			pattern = (
				<>
					{[0, 1, 2, 3].map((k) => (
						<div
							key={k}
							style={{
								position: 'absolute',
								top: -400,
								left: 120 + k * 260 + noise2D(seed + 'b' + k, t / 200, 0) * 80,
								width: 140,
								height: 2800,
								background: `linear-gradient(to bottom, transparent, ${alpha(k % 2 ? look.accent2 : look.accent, 0.1)}, transparent)`,
								transform: `rotate(${18 + k * 3}deg)`,
							}}
						/>
					))}
				</>
			);
			break;
		}
		case 'topo': {
			pattern = <Topo look={look} t={t} seed={seed} />;
			break;
		}
		default:
			pattern = null; // mesh: blobs only
	}
	return (
		<AbsoluteFill style={{background: `linear-gradient(170deg, ${base} 0%, ${mix(base, look.bg2, 0.7)} 100%)`, overflow: 'hidden'}}>
			{blobs}
			{pattern}
		</AbsoluteFill>
	);
};

const Topo: React.FC<{look: Look; t: number; seed: string}> = ({look, t, seed}) => {
	const paths = useMemo(() => {
		const out: string[] = [];
		for (let k = 0; k < 14; k++) {
			let d = '';
			for (let x = -40; x <= W + 40; x += 40) {
				const y = 200 + k * 130 + noise2D(seed + k, x / 500, k * 0.3) * 70;
				d += `${x === -40 ? 'M' : 'L'}${x},${y.toFixed(1)} `;
			}
			out.push(d);
		}
		return out;
	}, [seed]);
	return (
		<svg width={W} height={H} style={{position: 'absolute', inset: 0, transform: `translateY(${(t * 0.4) % 130}px)`}}>
			{paths.map((d, i) => (
				<path key={i} d={d} fill="none" stroke={alpha(look.ink, look.dark ? 0.08 : 0.1)} strokeWidth={2} />
			))}
		</svg>
	);
};

/** Film grain + vignette on top of everything (adapted from reactvideoeditor "noise-grain", MIT). */
export const Grain: React.FC<{amount: number; dark: boolean}> = ({amount, dark}) => {
	const frame = useCurrentFrame();
	const seed = Math.floor(frame / 2) % 24;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0, opacity: amount, mixBlendMode: dark ? 'screen' : 'multiply'}}>
				<filter id={`g${seed}`}>
					<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={seed} stitchTiles="stitch" />
					<feColorMatrix type="saturate" values="0" />
				</filter>
				<rect width="100%" height="100%" filter={`url(#g${seed})`} />
			</svg>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.32) 100%)'}} />
		</AbsoluteFill>
	);
};

// ───────────────────────── icons ─────────────────────────
// Simple line icons drawn for NORS (24x24 grid, stroke).
const ICONS: Record<string, string> = {
	bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
	battery: 'M3 7h15v10H3zM18 10h3v4h-3M6 10v4M9 10v4',
	sun: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
	bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
	water: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
	fire: 'M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-2 4-3 5-1-1-1-2-1-4-3 2-6 5-6 9a7 7 0 0 0 7 7z',
	phone: 'M7 2h10v20H7zM11 18h2',
	laptop: 'M4 5h16v10H4zM2 19h20',
	server: 'M4 4h16v6H4zM4 14h16v6H4zM7 7h.01M7 17h.01',
	cloud: 'M7 18a5 5 0 0 1-.7-9.95A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
	wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
	house: 'M3 11 12 3l9 8M5 9.5V21h14V9.5M10 21v-6h4v6',
	factory: 'M2 21V10l6 4V10l6 4V6h4l2 15zM6 18h2M11 18h2',
	car: 'M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2M7 15.5h.01M17 15.5h.01',
	plane: 'M10 21l2-7-8-3 1-2 8 1 4-7h2l-2 8 6 2v2l-6-1-3 7z',
	rocket: 'M12 2c4 3 5 8 4 12l-4 3-4-3c-1-4 0-9 4-12zM8 14l-3 3 1 4 3-2M16 14l3 3-1 4-3-2M12 8h.01',
	person: 'M12 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c1-4 4-6 8-6s7 2 8 6',
	warning: 'M12 3 2 21h20zM12 10v5M12 18h.01',
	gear: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 1v4M12 19v4M4.2 4.2 7 7M17 17l2.8 2.8M1 12h4M19 12h4M4.2 19.8 7 17M17 7l2.8-2.8',
	chip: 'M7 7h10v10H7zM10 10h4v4h-4M9 2v5M15 2v5M9 17v5M15 17v5M2 9h5M2 15h5M17 9h5M17 15h5',
	plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
	thermo: 'M10 14V4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0zM12 9v7',
	magnet: 'M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3zM5 7h4M15 7h4',
	globe: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12h20M12 2c3 3 4 6.5 4 10s-1 7-4 10c-3-3-4-6.5-4-10s1-7 4-10z',
	clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2',
	money: 'M2 6h20v12H2zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M6 9v.01M18 15v.01',
	chart: 'M3 3v18h18M7 15l4-4 3 3 5-6',
	brain: 'M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V3zM15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V3z',
	heart: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z',
	leaf: 'M5 21c0-9 6-15 16-16-1 10-7 16-16 16zM5 21l8-8',
	tower: 'M12 2 7 22M12 2l5 20M8.5 15h7M10 9h4M5 22h14',
	train: 'M6 3h12v13H6zM6 10h12M9 20l-2 2M15 20l2 2M9 13h.01M15 13h.01',
	satellite: 'M4 10l6-6 4 4-6 6zM14 14l6-6M13 17a4 4 0 0 0 4-4M13 21a8 8 0 0 0 8-8',
	check: 'M4 12l5 5L20 6',
	cross: 'M5 5l14 14M19 5 5 19',
};
const ALIAS: Record<string, string> = {
	motor: 'gear', engine: 'gear', wheel: 'gear', fan: 'gear', pump: 'water', line: 'tower', substation: 'factory', plant: 'factory', building: 'house', bridge: 'tower',
	resistor: 'chip', heat: 'thermo', switch: 'plug', breaker: 'bolt', antenna: 'satellite', sensor: 'chip', energy: 'bolt', electricity: 'bolt', listrik: 'bolt',
};

export const Icon: React.FC<{name?: string; size: number; color: string; stroke?: number; draw?: number}> = ({name, size, color, stroke = 1.8, draw = 1}) => {
	const key = name ? ICONS[name] ? name : ALIAS[name] : undefined;
	const d = key ? ICONS[key] : ICONS.bolt;
	return (
		<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
			<path d={d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
		</svg>
	);
};

/** Pick an icon from words in a sentence (Indonesian + English). */
export function iconFor(text: string): string | undefined {
	const t = text.toLowerCase();
	const rules: [RegExp, string][] = [
		[/listrik|volt|energi|baterai|battery|power|setrum/, 'bolt'],
		[/matahari|surya|sun|panas bumi/, 'sun'],
		[/air|laut|sungai|hujan|ocean|water|samudra/, 'water'],
		[/api|panas|bakar|fire|lava|gunung/, 'fire'],
		[/hp|ponsel|smartphone|aplikasi|phone/, 'phone'],
		[/komputer|laptop|internet|digital/, 'laptop'],
		[/uang|rupiah|harga|biaya|gaji|money|dolar|bayar/, 'money'],
		[/otak|ingat|belajar|pikir|brain/, 'brain'],
		[/jantung|sehat|cinta|heart/, 'heart'],
		[/waktu|jam|detik|menit|tahun|clock/, 'clock'],
		[/dunia|negara|bumi|global|planet/, 'globe'],
		[/mobil|motor|kendaraan|jalan/, 'car'],
		[/pesawat|terbang|bandara/, 'plane'],
		[/roket|antariksa|luar angkasa|nasa/, 'rocket'],
		[/pohon|hutan|daun|tanaman/, 'leaf'],
		[/rumah|kota|gedung/, 'house'],
		[/pabrik|industri/, 'factory'],
		[/naik|turun|persen|%|data|grafik/, 'chart'],
		[/bahaya|awas|risiko|ancam/, 'warning'],
		[/orang|manusia|penduduk|warga/, 'person'],
	];
	for (const [re, icon] of rules) if (re.test(t)) return icon;
	return undefined;
}

/** Deterministic jitter for decorations. */
export const jitter = (seed: string, k: number, amp = 1) => (random(seed + ':' + k) - 0.5) * 2 * amp;
export {noise3D};
