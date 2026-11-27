# English Hub

Practice activities for English at Cambridge International School Bratislava, in the same family as the Maths Hub and the Science Hub. Written by teachers at CIS Bratislava. Not produced or endorsed by any exam board.

The first module is **Irregular Verbs** (Levels 1 to 3): Meet the Families, Fill the Gap, Spot the Wrong Verb and a printable Verb Families Table.

## How it works

- Plain HTML, CSS and JavaScript. No build step, and no requests to any other website (the Fredoka font is stored in `hub/fonts/`).
- `index.html` is the hub home. Its cards come from `data/activities.json`. A zone with no activities is not shown.
- `irregular-verbs/index.html` is the module. `irregular-verbs/reference.html` is the printable table.
- `engine/` holds the parts any module can reuse: marking, the three Leitner boxes and the activity types (sort, gap-fill, spot-error). They know nothing about verbs, so a new word bank is mostly new data files.
- `data/` holds all the content as JSON. **The JSON files are the master copy:** edit them, not the drafts.
- Nothing about pupils leaves the device. The browser keeps only the level, a session count and each verb's box, under `englishhub.irregularVerbs.v1`.
- `sw.js` keeps a copy of every file so the hub works offline.

## Settings

`config.js` has one setting, `SHOW_UNREVIEWED`. With `true`, items marked `"reviewed": false` are shown with a banner (for writing and checking). With `false`, they are hidden from pupils.

## Trying it on a computer

The pages load JSON files, so double-clicking `index.html` does not work. Serve the folder, then open http://localhost:3470:

```
python -m http.server 3470
```

If the computer has no Python, Claude Code can start the preview from `.claude/launch.json` in the folder above this one.

## Checks (Node needed)

Run these inside this folder:

| Command | What it does |
|---|---|
| `node tools/validate.mjs` | Checks every data file: verb forms fit their family, no duplicate verbs, one gap with the verb in brackets, the answer fits the tense and is not given away elsewhere in the sentence, passage mistakes are real and every wrong form is marked, no en or em dashes, every item has `reviewed`, every objective code is in `data/objectives.json`, family hints do not use a verb from the hub. Stops with a list if anything needs fixing. |
| `node tools/coverage.mjs` | Rewrites `COVERAGE.md`: how much content there is per family and level, and any verbs short of sentences. |
| `node tools/test-marking.mjs` | Tests the typed-answer marking. |
| `node tools/update-sw.mjs` | Refreshes the offline file list and cache name in `sw.js`. |

## Before each publish

1. `node tools/validate.mjs` shows no problems.
2. `node tools/test-marking.mjs` passes.
3. `node tools/coverage.mjs`, then read `COVERAGE.md`.
4. `SHOW_UNREVIEWED` is `false` in `config.js`.
5. `node tools/update-sw.mjs` (always last, so the offline copy includes every change).

## Objectives

The hub uses its own codes (EN3-VRB-1 and so on), listed in `data/objectives.json`. The mapping to the Cambridge framework is kept privately by the school and must never be added to this folder or the public repository.
