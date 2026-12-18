// Downloads the Google Fonts files the renderer uses into public/fonts/ (for offline checks
// with NORS_LOCAL_FONTS=1). Same files @remotion/google-fonts loads; all SIL OFL.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const src = fs.readFileSync(new URL('../src/lib/fonts.ts', import.meta.url), 'utf8');
const weights = {};
for (const m of src.matchAll(/^\t(\w+): (\[[^\]]*\]),$/gm)) weights[m[1]] = JSON.parse(m[2].replace(/'/g, '"'));
const mod = {Anton: 'Anton', BebasNeue: 'BebasNeue', BarlowCondensed: 'BarlowCondensed', Oswald: 'Oswald', Montserrat: 'Montserrat', SpaceGrotesk: 'SpaceGrotesk', Syne: 'Syne', BricolageGrotesque: 'BricolageGrotesque', DMSerifDisplay: 'DMSerifDisplay', Fraunces: 'Fraunces', Poppins: 'Poppins', Unbounded: 'Unbounded', Sora: 'Sora', Outfit: 'Outfit', Inter: 'Inter', Manrope: 'Manrope', DMSans: 'DMSans', Fredoka: 'Fredoka', LilitaOne: 'LilitaOne', Baloo2: 'Baloo2'};
fs.mkdirSync(new URL('../public/fonts/', import.meta.url), {recursive: true});
let n = 0;
for (const [key, ws] of Object.entries(weights)) {
	const {getInfo} = await import(`@remotion/google-fonts/${mod[key]}`);
	const info = getInfo();
	for (const w of ws) {
		const url = info.fonts.normal[w]?.latin;
		if (!url) continue;
		const out = new URL(`../public/fonts/${key}-${w}.woff2`, import.meta.url).pathname;
		if (!fs.existsSync(out)) execFileSync('curl', ['-sSfL', '-o', out, url]);
		n++;
	}
}
console.log('fonts', n);
