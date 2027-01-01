# Memento Mori

A life in weeks, built in 3D bricks: a week is a stud, a moment is a brick. What it is and is not: `PRODUCT.md`.

## Stack
Vite and TypeScript, WebGL 2 for the bricks. No framework, no runtime dependency, no server, no account, no environment variable.

## Architecture
- `src/weeks.ts`: the rules of the calendar. Days and weeks are plain numbers, without time zone.
- `src/life.ts`: what a life and a moment are, what makes a date of birth usable, and how a life is written and read. The browser and the exported file hold the same text.
- `src/store.ts`: where a life is kept, behind one interface: in the browser, or nowhere for a life opened by its address.
- `src/bricks.ts`: which bricks a life makes and how they stack. It knows neither colours nor the screen.
- `src/scene.ts`: draws boxes and studs, with their shadows, their fall and the jump of the bricks around. It knows nothing of weeks.
- `src/words.ts`: every text, in English and in French. A text of `index.html` is named by its `data-t`.
- `src/main.ts`: the page. It holds the state, gives the bricks their colours, moves the camera and answers the person. `change()` is the only way to change a life.
- `public/fonts/`: the typeface and its licence, which is published with it.
- `public/demo-life.json`: the invented life of the demo.

`weeks.ts`, `life.ts` and `bricks.ts` do not touch the page: their tests run in Node.

## URL parameter
- `?life=<path or address>`: shows that file (the one of "Export") without touching the life that is kept: what is changed there is not kept. Another site must allow it to be read (CORS).

## Commands
- `npm run dev`
- `npm run check`: lint, types and tests, as in CI
- `npm run build`: writes `dist/`, which the CI publishes from `main` to https://memento-mori.fwoelffel.me (GitHub Pages)
- `tools/github.sh`: applies the GitHub settings again, after a change to `.github/ruleset.json` or once the repository is public

The CI only knows `npm run check`, `npm run build` and `dist/`: keep these three names, whatever the stack. `.github/ruleset.json` names the jobs that must pass before a merge: a job added to `ci.yml` is not required until it is there, and a job renamed in one place only blocks every pull request.

## Contributing
Commit format, branches, code, tests and what to check before merging:

@CONTRIBUTING.md

## Decisions
One line each, with its date and its reason: `- YYYY-MM-DD · This rather than that: why.`
- 2027-01-02 · WebGL 2 by hand rather than Three.js: two shapes repeated thousands of times take one file, and nothing else to download.
- 2027-01-02 · No framework: one page, written again from the state after each change.
- 2027-01-02 · A moment keeps its dates rather than the number of its week: correcting the date of birth does not move it.
- 2027-01-02 · A saved life is read whole or refused, and the unreadable copy is set aside: a moment must not vanish in silence.
- 2027-01-02 · No real date or moment of anybody in the code, the tests, the pictures or the history: the repository is meant to be public.
