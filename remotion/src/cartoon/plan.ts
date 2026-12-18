// Plans the cartoon: per scene a background, props, mascot pose / mood / side, a bubble, and the
// transition into the next scene. Everything the writer leaves out is filled from the text and the seed,
// so a storyboard with only `say` and `caption` still renders as a complete cartoon.
import {random} from 'remotion';
import type {NorsProps, SceneInput, Step, CartoonBg, CartoonPose, CartoonMood, PropId, CartoonFx} from '../types';
import {CARTOON_BGS, CARTOON_POSES, CARTOON_MOODS, CARTOON_FX, CARTOON_PROPS} from '../types';
import {MASCOT_X} from './theme';
import {TRANS_FRAMES, type CTransition} from './transitions';
import {lineOf} from '../scenes/common';

export type CScene = SceneInput & {
	index: number;
	seqDur: number;
	after?: {kind: CTransition; frames: number; dir: number};
	bg: CartoonBg;
	variant: number;
	props: PropId[];
	pose: CartoonPose;
	mood: CartoonMood;
	bubble?: string;
	fx?: CartoonFx;
	side: 'left' | 'right';
	mascotX: number;
	hook: boolean;
	last: boolean;
	headline: {text: string; em: string[]};
	number?: {value: string; label: string};
};

const inList = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (typeof v === 'string' && (list as readonly string[]).includes(v.trim().toLowerCase()) ? (v.trim().toLowerCase() as T) : undefined);

// writer words that are not in the id list but clearly mean one
const PROP_ALIAS: Record<string, PropId> = {
	money: 'coin', cash: 'bag', price: 'coin', idea: 'bulb', light: 'bulb', lamp: 'bulb', mobile: 'phone', smartphone: 'phone', earth: 'globe', world: 'globe', planet: 'globe',
	time: 'clock', watch: 'clock', timer: 'clock', graph: 'chart', growth: 'chart', stats: 'chart', space: 'rocket', ship: 'rocket', kitten: 'cat', puppy: 'dog', animal: 'cat',
	food: 'pizza', fruit: 'apple', search: 'magnifier', zoom: 'magnifier', password: 'lock', secure: 'shield', security: 'shield', setting: 'gear', settings: 'gear', engine: 'gear',
	science: 'flask', lab: 'flask', water: 'drop', rain: 'cloud', weather: 'cloud', hot: 'fire', flame: 'fire', win: 'trophy', prize: 'trophy', quiz: 'question', ask: 'question',
	internet: 'wifi', signal: 'wifi', power: 'battery', energy: 'battery', mind: 'brain', think: 'brain', travel: 'plane', vehicle: 'car', home: 'house', photo: 'camera', coffee: 'cup', tea: 'cup',
};
// Indonesian / English keywords in the narration -> prop, used only when the writer gave none
const PROP_WORDS: [RegExp, PropId][] = [
	[/\b(dunia|bumi|global|negara|planet)\b/i, 'globe'], [/\b(uang|harga|rupiah|dolar|bayar|gaji|koin|murah|mahal)\b/i, 'coin'], [/\b(hp|ponsel|aplikasi|layar|telepon)\b/i, 'phone'],
	[/\b(ide|pintar|lampu|cerdas)\b/i, 'bulb'], [/\b(kucing)\b/i, 'cat'], [/\b(anjing)\b/i, 'dog'], [/\b(burung|terbang)\b/i, 'bird'], [/\b(ikan|laut|lautan|air asin)\b/i, 'fish'],
	[/\b(apel|buah|sehat)\b/i, 'apple'], [/\b(pizza|makan|makanan|lapar)\b/i, 'pizza'], [/\b(grafik|naik|turun|data|persen|angka|statistik)\b/i, 'chart'], [/\b(jam|waktu|detik|menit|lama|cepat)\b/i, 'clock'],
	[/\b(roket|antariksa|luar angkasa|bulan)\b/i, 'rocket'], [/\b(bintang|juara)\b/i, 'star'], [/\b(cinta|hati|suka)\b/i, 'heart'], [/\b(buku|baca|belajar|sejarah)\b/i, 'book'],
	[/\b(cari|teliti|periksa|lihat|ternyata)\b/i, 'magnifier'], [/\b(kunci|rahasia)\b/i, 'key'], [/\b(aman|kunci|sandi|privasi)\b/i, 'lock'], [/\b(mesin|cara kerja|sistem|roda gigi)\b/i, 'gear'],
	[/\b(matahari|panas|siang)\b/i, 'sun'], [/\b(malam|tidur|bulan)\b/i, 'moon'], [/\b(pohon|hutan|kayu)\b/i, 'tree'], [/\b(bunga|taman)\b/i, 'flower'], [/\b(rumah|tinggal)\b/i, 'house'],
	[/\b(mobil|jalan|kendaraan)\b/i, 'car'], [/\b(pesawat|perjalanan)\b/i, 'plane'], [/\b(baterai|listrik|daya|energi)\b/i, 'battery'], [/\b(internet|sinyal|wifi|online)\b/i, 'wifi'],
	[/\b(menang|hadiah|terbaik|rekor)\b/i, 'trophy'], [/\b(kenapa|mengapa|apa|siapa|bagaimana|\?)/i, 'question'], [/\b(lindungi|keamanan|perisai|bahaya)\b/i, 'shield'], [/\b(otak|pikir|memori|ingat)\b/i, 'brain'],
	[/\b(sains|kimia|percobaan|eksperimen)\b/i, 'flask'], [/\b(air|tetes|hujan)\b/i, 'drop'], [/\b(api|terbakar|membara)\b/i, 'fire'], [/\b(kaya|tabungan|dompet|untung)\b/i, 'bag'],
	[/\b(awan|cuaca|langit)\b/i, 'cloud'], [/\b(foto|kamera|gambar)\b/i, 'camera'], [/\b(kopi|teh|minum)\b/i, 'cup'],
];
const BG_WORDS: [RegExp, CartoonBg][] = [
	[/\b(luar angkasa|antariksa|planet|bintang|galaksi|bulan|roket|astronot)\b/i, 'space'], [/\b(kota|gedung|jalan|mobil|toko|pasar|kantor)\b/i, 'city'],
	[/\b(hutan|pohon|hewan|binatang|laut|gunung|sungai|alam|bunga|ikan|burung)\b/i, 'nature'], [/\b(rumah|kamar|dapur|tidur|sekolah|belajar|buku|hp|aplikasi)\b/i, 'room'],
	[/\b(langit|awan|terbang|cuaca|pesawat|hujan|angin)\b/i, 'sky'],
];

export const toPropId = (v: unknown): PropId | undefined => {
	const s = String(v ?? '').trim().toLowerCase();
	return inList(s, CARTOON_PROPS) ?? PROP_ALIAS[s];
};

const MOOD_OF_TONE: [RegExp, CartoonMood][] = [[/kaget|wow|terkejut/i, 'wow'], [/penasaran|serius|pelan|mikir/i, 'think'], [/sedih|masalah|bahaya|gagal/i, 'oops']];

export function plan(props: NorsProps): {scenes: CScene[]} {
	const R = (k: string) => random(`${props.seed}:c:${k}`);
	const n = props.scenes.length;
	const videoBg = CARTOON_BGS[Math.floor(R('bg') * CARTOON_BGS.length)];
	const variant = Math.floor(R('var') * 2);
	let prevBg: CartoonBg = videoBg;
	let prevSide: 'left' | 'right' = R('side0') < 0.5 ? 'left' : 'right';
	let prevPose: CartoonPose | undefined;
	let prevT: CTransition | undefined;
	const usedProps: PropId[] = [];

	const scenes: CScene[] = props.scenes.map((s, i) => {
		const st = s.step as Record<string, any>;
		const say = String(st.say ?? '');
		const text = `${say} ${st.caption ?? ''} ${st.hl ?? ''}`;
		const hook = i === 0;
		const last = i === n - 1;

		// background: writer choice, else the topic keywords, else keep the previous one (continuity)
		let bg = inList(st.bg, CARTOON_BGS);
		if (!bg) bg = BG_WORDS.find(([re]) => re.test(text))?.[1];
		if (!bg) bg = prevBg;
		prevBg = bg;

		// props: writer ids (aliases allowed), else keywords; never the same single prop twice in a row
		let pr: PropId[] = (Array.isArray(st.props) ? st.props : typeof st.props === 'string' ? [st.props] : [])
			.map(toPropId)
			.filter((x: PropId | undefined, k: number, a: (PropId | undefined)[]): x is PropId => !!x && a.indexOf(x) === k)
			.slice(0, 3);
		const wantsNumber = Boolean(st.number || st.big);
		if (!pr.length && !st.image && !wantsNumber) {
			const hit = PROP_WORDS.filter(([re]) => re.test(text)).map(([, id]) => id);
			pr = hit.filter((id) => id !== usedProps[usedProps.length - 1]).slice(0, 1);
			if (!pr.length) pr = [CARTOON_PROPS[Math.floor(R('p' + i) * CARTOON_PROPS.length)]];
		}
		usedProps.push(...pr);

		const hasStage = pr.length > 0 || Boolean(s.footage) || wantsNumber;

		// mood from the writer, else from the tone, else happy
		let mood = inList(st.mood, CARTOON_MOODS) ?? inList(st.expr, CARTOON_MOODS);
		if (!mood) mood = hook ? 'wow' : MOOD_OF_TONE.find(([re]) => re.test(String(st.tone ?? '')))?.[1] ?? (/\?/.test(say) ? 'think' : 'happy');

		let pose = inList(st.pose, CARTOON_POSES);
		if (!pose) pose = hook ? 'wave' : last ? 'wave' : mood === 'think' ? 'think' : mood === 'oops' ? 'shrug' : mood === 'wow' ? 'cheer' : hasStage ? 'point' : 'idle';
		if (pose === prevPose && pose === 'point' && i % 3 === 0) pose = 'idle';
		prevPose = pose;

		// side: alternate, with the odd repeat so it never feels mechanical
		const side: 'left' | 'right' = i === 0 ? prevSide : R('side' + i) < 0.78 ? (prevSide === 'left' ? 'right' : 'left') : prevSide;
		prevSide = side;

		let bubble = typeof st.bubble === 'string' ? st.bubble.replace(/[*_`#]/g, '').trim().slice(0, 26) : '';
		if (!bubble && st.hl && i % 2 === 1 && !hook) bubble = String(st.hl).slice(0, 18);

		const {text: hl, em} = lineOf(s.step, 5);
		const num = st.number && typeof st.number === 'object' ? {value: String(st.number.value ?? '').slice(0, 7), label: String(st.number.label ?? '').slice(0, 26)} : undefined;

		// transition into the next scene, chosen for what comes next
		const next = props.scenes[i + 1];
		const gap = next ? next.from - s.from : props.totalFrames - s.from;
		let after: CScene['after'];
		let seqDur = gap;
		if (next) {
			const nextGap = (props.scenes[i + 2]?.from ?? props.totalFrames) - next.from;
			const room = Math.floor(Math.min(gap, nextGap) * 0.45);
			const order: CTransition[] = ['smear', 'iris', 'pop', 'slide'];
			let t = order[Math.floor(R('t' + i) * order.length)];
			if (t === prevT) t = order[(order.indexOf(t) + 1) % order.length];
			prevT = t;
			const frames = Math.max(4, Math.min(TRANS_FRAMES[t], room));
			after = {kind: t, frames, dir: R('d' + i) < 0.5 ? 1 : -1};
			seqDur = gap + frames;
		}
		return {
			...s, footage: st.image ? s.footage : undefined, index: i, seqDur, after, bg, variant, props: pr, pose, mood, bubble: bubble || undefined,
			fx: inList(st.fx, CARTOON_FX), side, mascotX: side === 'left' ? MASCOT_X.left : MASCOT_X.right, hook, last, headline: {text: hl, em}, number: num && num.value ? num : undefined,
		};
	});
	return {scenes};
}
