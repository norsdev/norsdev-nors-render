# NORS Shorts renderer (Remotion)

Renders a NORS YouTube Short (1080×1920, 30 fps) from the NORS Command Center storyboard as
**one** Remotion composition: cartoon scenes with an original mascot joined by a `TransitionSeries`,
one continuous narration track, music ducked under the voice, sound effects on cuts and
reveals, word-synced captions, light leaks on a few cuts and film grain.

Test mode only for now: `render-2d.yml` with `test=true`, `renderer=remotion`, a content
`code` and a `pubkey` (the video is uploaded as an encrypted run artifact). Production renders
are unchanged until the Owner approves.

## Pipeline (CI)

1. `.github/render2d/prep.py` – storyboard (with v2 enrichment) + one TTS narration + timeline.
2. `.github/render2d/align.py` – exact word timing (faster-whisper).
3. `scripts/photos.py` – real photos of the subjects a step names (Wikimedia Commons, CC0/PD/CC BY/CC BY-SA
   only, credits to `work/credits.txt`); then `scripts/pixabay.py` – Pixabay footage only, only when NORS
   judges a frame relevant and the clip is sharp; portrait clips full screen, landscape clips in a framed card.
4. `scripts/music.py` – music bed (Kevin MacLeod, CC BY 4.0, credit in `music_credit.txt`).
5. `scripts/sfx.py` – sound effects synthesized from noise and sine waves (no third-party audio).
6. `scripts/build_props.py` – `public/job/props.json` for the `NorsShort` composition.
7. `npx remotion render src/index.ts NorsShort out/video.mp4 --props=public/job/props.json`.

## Visual system: cartoon (default)

Every video is a 2D cartoon in the style of a kids-edu / explainer channel, all drawn in code (`src/cartoon/`):

- **Mascot "Noru"** (`Mascot.tsx`, original design): mint sprout-blob with cream belly, round ears and a yellow bulb antenna,
  thick navy outline. Parts move separately: blink, mouth (0..1) driven by the word timings (vowels open wide, m/b/p close),
  6 arm poses (`idle point wave shrug think cheer`), 4 expressions (`happy wow think oops`), squash and stretch, an antenna that
  lags behind. `MascotLayer.tsx` keeps it one continuous character on top of the scenes: it drops in on the hook, hops between its
  two stage spots on every cut, hops on the key word of each scene, and always stands on the ground line (y 1290).
- **World** (`Backdrop.tsx`): flat vector backgrounds `sky room city space nature` with parallax layers and drifting clouds that keep
  moving across cuts; the palette variant comes from the video id.
- **Props** (`props.tsx`): 40 generic animated SVG props (globe, coin, phone, bulb, cat, dog, bird, fish, apple, pizza, chart, clock,
  rocket, star, heart, book, magnifier, key, lock, gear, sun, moon, tree, flower, house, car, plane, battery, wifi, trophy, question,
  shield, brain, flask, drop, fire, bag, cloud, camera, cup). Clock hands turn, the rocket flame flickers, the coin spins, chart bars grow.
- **Effects** (`fx.tsx`, `transitions.tsx`): speech bubbles for key words, pop bursts, sparkles, speed lines; transitions are iris wipe
  (with a ring), smear, pop and slide, all with springs.
- **Captions** (`CartoonCaptions.tsx`): Fredoka bold, white with a navy outline, the spoken word pops in yellow, y 1330-1500.
  Headlines are Lilita One stickers; the key word sits on a coral pill. Both are Google Fonts (SIL OFL).
- **Photos** are optional: only a step with `image` shows its photo, inside a taped cartoon frame beside the mascot.

Layout zones (never overlap): headline y 275-640, bubble y 655-815, mascot and props y 850-1290, captions y 1330-1500, nothing
important in the top 250 px, the bottom 380 px or the right 100 px. The mascot stands left or right and the props / photo / number badge
sit on the opposite side.

Storyboard fields (contract with the Command Center writer, `src/lib/cartoon-contract.ts` there; lists live in `src/types.ts` here):
`bg`, `props` (1-3 ids), `pose`, `mood`, `bubble` (≤3 words), `fx`, plus `caption`/`hl`/`headline`, `number` {value,label} and `image`.
Anything missing is filled from the text and the seed (`cartoon/plan.ts`), so a plain `say` + `caption` still renders. Unknown ids are ignored.
`style: 'legacy'` in the props renders the four older style families (poster, night, brutal, doc) for comparison.

Length: the writer is told 25-40 s; the hook (headline, mascot drop, first prop) is on screen within about 10 frames.

## Layout rules

- Safe area for Shorts UI: no text in the top 250 px or the bottom 380 px, and nothing important in
  the right 100 px. Scene content sits in y 320-1200 (x 84-980), captions around y 1330.
- The first scene is the hook: full-bleed media (or a giant key word) with the headline fully on screen
  within about a second, a punch-in and a flash on frame 0.
- Headlines are fitted with measured glyph widths (`fitBlock`): balanced lines, never cut off.
- Length: the writer is told 25-40 s; `build_props.py` prints a notice above 42 s.
- No large labels or watermarks.

## Licences

- Remotion (`remotion`, `@remotion/*`): Remotion License – free for individuals and companies
  of up to 3 people; larger companies need a company licence (remotion.pro).
- Fonts: Google Fonts via `@remotion/google-fonts`, all SIL Open Font License.
- Adapted ideas/code (MIT): reactvideoeditor/remotion-templates (text-highlight, whip-pan,
  noise-grain), social-media-skills/remotion-shorts-skill (scene-JSON architecture).
  Caption paging follows the approach of remotion-dev/template-tiktok; written for NORS.
- Footage: Pixabay Content License (credits written to `work/credits.txt`, not to the log).
- Music: Kevin MacLeod (incompetech.com), CC BY 4.0.
- Sound effects: generated by `scripts/sfx.py`.
- No AGPL or non-commercial assets. The repository is public: logs print codes and numbers only.

## Local check

```
npm ci
python3 scripts/sfx.py public/sfx
python3 scripts/build_props.py <workdir> public/job
npx remotion render src/index.ts NorsShort out/video.mp4 --props=public/job/props.json
```
Offline font mode for machines without access to Google Fonts: `node scripts/fetch_fonts.mjs`
once, then render with `NORS_LOCAL_FONTS=1` in an env file.

## Tutorial Shorts (composition `Tutorial`)

A "how to use this tool" Short: a real phone screen recording in a device frame, presented by Noru, who points at the current step.
Nothing about a specific tool is stored in this repo: the recipe, step labels, hook text and link arrive in the storyboard
(`scene.tutorial`, from `/api/render-scene`) at run time.

1. `.github/render2d/prep.py` + `align.py` - narration (Gemini TTS via NORS) and word timing, as for every video.
2. `.github/tutorial/record.mjs` - generic Playwright recipe runner. iPhone 13 viewport, slow actions with a visible finger
   (tap indicator drawn in the page), `recordVideo`; writes `screen.mp4`, `events.json` (phases, key taps, waits) and still shots.
   `samples.mjs` draws neutral sample files (object photo, portrait illustration, document page, landscape, numbered PDF) at run time.
   Actions: `phase upload tap type select wait scroll hold shot download` (see the header of `record.mjs`).
3. `scripts/build_tutorial_props.py` - re-times the recording onto the narration (waits are sped up, short steps are held on
   the last frame), maps key taps to output frames, writes `public/job/props.json`.
4. `npx remotion render src/index.ts Tutorial out/video.mp4 --props=public/job/props.json`.

Layout: sticker hook of at most 2 s (result first: before/after wipe), step badges across the top (1 / 2 / 3 light up with the
narration), phone with zoom-ins on every key tap, Noru on the left, word-synced captions, end card with the link. At most 40 s.
CI job: `tutorial` in `render-2d.yml` (claimed from the queue; `/api/render-claim` returns `kind: "tutorial"`).
