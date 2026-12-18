# NORS Shorts renderer (Remotion)

Renders a NORS YouTube Short (1080×1920, 30 fps) from the NORS Command Center storyboard as
**one** Remotion composition: scenes in one of four style families joined by a `TransitionSeries`,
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

## Visual system (v3)

Four style families. The family comes from the video id: the number in `CNT-0123` modulo 4, so
consecutive videos never share a family; the palette (3 per family), display font and tilt rotate
with the rest of the id. The storyboard writer never picks the style (its accent colour is only a
hint, used when it reads well on the family background).

| family | look | headline | captions | cuts |
| --- | --- | --- | --- | --- |
| `poster` | paper, ink, hard shadows, tape, tilted photo frames | serif words rise out of a mask, key word on a marker sweep | ink card, spoken word on a highlighter | slide, wipe, push |
| `night` | dark, glow, glass, gradient numbers, ring counters | words blur/rise in, key word glows | glass pill, spoken word lit | zoom, slide, iris |
| `brutal` | flat colour, thick borders, tilted blocks, ticker strips | caps, words slam in, key word on a rotated block | black block, spoken word on an accent block | whip, push, blinds |
| `doc` | graded full-bleed media, lower thirds, crop marks, scope band | words slide in, key word underlined | white with shadow, spoken word underlined | iris, slide, wipe |

Scene kinds (`lib/plan.ts`): `media` (footage or photo, 2 layouts per family plus a full-bleed hook
layout), `type` (3 typographic compositions per family), `stat` (count-up number), `bars`, `steps`
(flow / list / table / schematic / timer rows), `quiz`, `split` (before/after). Photos and clips
always carry a camera move (push, drift, pull-back). Headline words land on the frame the same word is
spoken (`wordTimes`); captions are paged from the exact word timings. Transitions are chosen for what
comes next: calm family cuts between ordinary scenes, impact cuts (flash, zoom, whip, blinds) going
into a number, a chart, a quiz or a before/after. Light leaks only between two media scenes in the
`night` and `doc` families.

Input compatibility: a step may use `caption`/`hl`/`headline`, `footageQuery`, `image` (`wiki`,
`caption`, `data[]` shown as chips), `number`/`big`, `compare`/`bars`, `flow`/`uicard`/`list`/`notebook`/
`schematic`/`hourglass`, `quiz`, `wipe`/`myth`, `rank`, `kinetic`, and `comp` as a string or an object
(`normalizeStep`). Unknown fields are ignored.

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
