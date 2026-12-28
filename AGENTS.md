# For AI tools and developers

Quinnmeleon is the personal website and archive of the artist Quinn. Quinn owns the repository, the site, the source and every account. You help; Quinn decides. Quinn writes Chinese by default: answer in plain, short Chinese unless asked otherwise.

- Site: https://quinnmeleon.github.io/ (Chinese: `/zh/`)
- Repository: https://github.com/quinnmeleon/quinnmeleon.github.io, branch `main`. Every push to `main` is checked and published by `.github/workflows/deploy.yml`.
- Stack: Node 22 or newer, plain HTML, CSS and JavaScript modules, no framework. Two packages: `sharp` (pictures) and `subset-font` (fonts).

## Commands

| Command                | What it does                                                                   |
| ---------------------- | ------------------------------------------------------------------------------ |
| `npm ci`               | once, after a fresh copy                                                       |
| `npm start`            | the site and the editor (`/__edit/`) on this computer, rebuilt as files change |
| `npm run build`        | writes the finished site to `dist/`                                            |
| `npm run check`        | builds and checks links, both languages, pictures, private data, sizes         |
| `npm run preview`      | builds and serves `dist/`                                                      |
| `npm run publish-site` | checks, lists what becomes public, asks, commits, pushes                       |

`cd trace-backend && npm ci && npm test` tests the optional service for shared drawings.

## Where things are

- `content/`: every word, picture and order on the site. JSON plus JPG. The format is in [docs/4-content-files.md](docs/4-content-files.md). Most requests only need this folder.
- `src/style.css`, `src/app/*.js`: the look and the interactions. What each script does is in the same guide.
- `tools/pages.mjs`: the HTML of every page. `tools/build.mjs`, `images.mjs`, `content.mjs`: the build. `tools/check.mjs`: the checks. `tools/editor*`: the editor.
- `life/`: “人工生命世界”, a toy of its own (plain JavaScript, Chinese only, no build). The build copies it to `/life/` as it is. It is not one of the works: do not link it from the site or add it to the sitemap unless Quinn asks.
- `local-only/`: hidden works and the source drawings of the loading picture. Git leaves it out. It exists only on Quinn's computer; a fresh clone builds without it.
- `trace-backend/`: Cloudflare Worker and D1 database for “Leave a trace”. Its state is in `content/trace.json`: an empty `endpoint` means it is not online, and the page says so.

## Rules

1. Ask Quinn before you push, publish, change the domain, delete something, or turn on any paid service. Never ask for passwords, codes or tokens.
2. Never invent facts: titles, dates, materials, sizes, exhibitions, prizes, intentions. No information means no field.
3. Always write both languages (`en` and `zh`). A page never mixes them. The one exception is the invitation on the last sketchbook spread.
4. Never commit originals, private photographs, diaries, keys, or paths from Quinn's computer. No internal notes in `content/`: it is public.
5. Do not take a work out of `local-only/` unless Quinn says so.
6. A work's `id` is its address. Do not rename one that is online.
7. No open-source licence. See [COPYRIGHT.md](COPYRIGHT.md).
8. Music never plays by itself. Only audio that Quinn made or has permission for goes into `content/music/`.
9. After a change: `npm run check` has to pass, then look at the pages at 1440 px and 390 px, in both languages, with a mouse and by keyboard.

## What Quinn likes

- Cold, natural, strange, clear, never childish. The home page is for play. Index and work pages are calm, like a museum archive.
- Everything strange on the site is cut from Quinn's own drawings. Do not generate creatures, logos or pictures in Quinn's place.
- Things react as if alive: hairs stand up, letters crack under the insect, lines squirm slightly, blue, green and purple slowly change. The three colours come from one place, `src/app/skin.js`.
- Not wanted: an AI look, glass, glow or metal effects, water, cream backgrounds, one flat green, science fiction, soft rounded fonts, template layouts, rough cut-outs, explanatory filler text.
- Ground `#e9e9e9`, ink `#111`, Instrument Sans at one small size.

## Things that are easy to break

- Addresses are relative, so the site works at `/`, `/quinnmeleon/` and on its own domain. Do not write root-relative links.
- `main.js` replaces only `<main>` when a link is followed. A page part returns a function that cleans up after itself.
- Every page has to work without JavaScript, without WebGL and with “reduce motion”.
- A click that moves a few pixels still counts as a click (see `main.js`). Browsers would otherwise treat it as dragging the link.
- The strange people on other pages keep away from what the visitor reads (`visit.js`).
- WeChat keeps a page for a long time and shows it again after an update, when its scripts have a new address. `anew()` in `pages.mjs` then fetches the new page. Do not remove it, nor the small `app/<old>/main.js` files written by `build.mjs`.
- WeChat's browser can be some years old. The build writes `vh` before every `svh` and `dvh` in the style sheet. In scripts, set a `vh` value first.
- The index opens with the works in `front` (`content/archive.json`), held by branches that grow out of the word “Index” (`roots.js`; places in `tools/roots.mjs`). Quinn wants no heading over them. `veins.js` says where they run, `branch.js` how they are drawn, here and on the home page: a few thin pencil lines that wind round each other, part and meet, press where the branch turns and end in one fine line. Few branches, much paper. Quinn chose this from a drawing by somebody else: learn from its line only, never copy its tree. What Quinn turned down: smooth strands like hair, a tight bunch under the word (“nose hair”), short hairs at the side (“leg hair”), a fork with two equal legs, ends that are cut off. The colours on hover stay as they are; no line is coloured before.
- On the home page a line grows out of “Index”, winds round what the drum has thrown out and pulls it in, jerk by jerk; small, it hangs under the word, and the oldest goes into the word when there is no room left (`vine.js`). It is Quinn's idea: the works are kept in the index. Nothing there may cover the drum: in a wide window things hang to the right of the drawing. What the visitor has moved by hand is left alone. If nobody touches the drum, it throws one thing out by itself (`IDLE` in `drum.js`).
- Lines added to the machine are Quinn's own strokes from the same drawing: above it on a phone a few long lines and one leaf (`d_crown.webp`, from under the drum, turned round, because the paper ends there; whole strokes that end in a point, never faded out; not many, Quinn found the first ones too much and the next ones a little too few) and some at its left side (`d_left.webp`, the long lines of the right side, mirrored).
- `https://quinnmeleon.github.io/tools/` is another repository (`tools`), not part of this one. `BESIDE` in `tools/check.mjs` lists such folders, so that links to them pass the check. Try a check as the server runs it with `SITE_URL=https://quinnmeleon.github.io npm run check`.
- A work with much to show has `parts` (see `docs/4-content-files.md`). *Interlocking Breath* holds what used to be two works; `moved` in `archive.json` forwards the old address. Texts come only from what Quinn wrote in the visual diaries: select and shorten, do not invent.
- Phones: scripts ask `core.js` (`phone`, `art()`) and get lighter copies: `art/s/`, `art/drum/s/`, 760 px pictures. New large drawings need such a copy too (`little()` in `images.mjs`). The home page starts with the first six things and the rest drop in later. Works that fly in must not widen the page, or the phone zooms out.
- `sketchbook/#<id>` opens the book at that page. Drawings thrown out of the drum on the home page use it.
- Pressing “Listen” lets a small pod grow out of the word and spit out three small eyes (`sprout.js`). Quinn chose it: keep it small and at the word, and keep the box of buttons beside the word, never over it: the eyes walk along the upper edge of the box. The box can be dragged; its × closes it and stops the sound.
- The song is `live` in `content/music.json`, a score played by `forest.js`. Phones play `recording` instead: an iPhone switched to silent mutes everything made by Web Audio, but not an `<audio>` file. The recording also steps in where the engine cannot be reached. When the score changes, `npm run check` prints a reminder: record it again (four seasons, 256 bars) and put the new score's code into `recordedFrom`. Finished songs go into `tracks`.
- Digital works (`content/works/digital/`): the page shows the work as it is now, then a closed “Process” (`steps`) at the bottom. Quinn wants no pictures of talks with an AI, no production notes and no question-style openings. ROOTS holds a private diary: only pictures with invented entries. Other people's faces in the fish tank stay covered.
- The drawing tools on the last sketchbook spread have names of their own (`tr-…` in `trace.js`): Quinn's friends did not find the small ones, so keep them large and labelled.
- Visitors' traces are stored in Quinn's Cloudflare account, never in this repository. Updating the site does not touch them.

## Handing over

End your work with a short note to Quinn: what changed, which files, what you checked, what is still open.
