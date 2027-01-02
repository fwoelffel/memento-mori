# Memento Mori

A life in weeks, built in 3D bricks: a week is a stud, a moment is a brick. What it is and is not: `PRODUCT.md`.

## Stack
Vite and TypeScript, WebGL 2 for the bricks. No framework, no runtime dependency, no account, no environment variable. Two modes, chosen at build time:
- **browser** (default): the site alone, the life stays in the browser;
- **server** (`--mode server`, Docker image): a small Node server without dependencies keeps the life in `life.json`.

## Architecture
- `src/weeks.ts`: the rules of the calendar. Days and weeks are plain numbers, without time zone.
- `src/life.ts`: what a life and a moment are, what makes a date of birth usable, and how a life is written and read. The browser and the exported file hold the same text.
- `src/store.ts`: where a life is kept, behind one interface: in the browser, on one's own server, or nowhere for a life opened by its address.
- `src/server/`: the server, which gives the app and `/api/life`. Node runs its TypeScript as it is. The page does not import it; it reuses `life.ts`.
- `src/main.ts`: the page. It holds the state and answers the person. `change()` is the only way to change a life.
- `src/words.ts`: the texts, in English and in French. Those that name what is seen belong to the style. A text of `index.html` is named by its `data-t`.
- `src/page.css`: what holds in every style, and the page before its style is there.
- `src/styles/index.ts`: what a style decides: its sheet, its words, the small pictures of the categories, and the drawing of a life, so also the week under the finger. All the rest is the page's.
- `src/styles/bricks/`: the style of the app.
  - `bricks.ts`: which bricks a life makes and how they stack. It knows neither colours nor the screen.
  - `scene.ts`: draws boxes and studs, with their shadows, their fall and the jump of the bricks around. It knows nothing of weeks.
  - `drawing.ts`: between the two, it gives the bricks their colours and marks, moves the camera and frames the chosen week.
- `public/fonts/`: the typeface and its licence, which is published with it. The server lets browsers keep it for good: a font that changes takes a new name.
- `public/demo-life.json`: the invented life of the demo.
- `public/icon.svg`: the icon, one brick. `apple-touch-icon.png` is the same on the sky, and `share.png` is the plate of the demo, for link previews: both are pictures taken of real pages.

`weeks.ts`, `life.ts`, `words.ts` and `bricks.ts` do not touch the page: their tests run in Node.

## URL parameter
- `?life=<path or address>`: shows that file (the one of "Export") without touching the life that is kept: what is changed there is not kept. Another site must allow it to be read (CORS).

## Commands
- `npm run dev`
- `npm run check`: lint, types and tests, as in CI
- `npm run build`: writes `dist/`, which the CI publishes from `main` to https://memento-mori.fwoelffel.me (GitHub Pages)
- `npm run build:server && npm start`: the server mode, on port 8080, with its life in `data/` (create the folder first)
- `docker build .`: the image, which the CI checks and publishes from `main` to `ghcr.io/fwoelffel/memento-mori` (`docs/hosting.md`)

The CI only knows `npm run check`, `npm run build` and `dist/`, where it opens `/?life=demo-life.json` and looks for the number of moments in brackets, as in "All my moments (411)": keep these names and that count, whatever the stack. The ruleset of the repository, in its settings on GitHub, names the jobs that must pass before a merge, here `check` and `image`: a job added to `ci.yml` is not required until it is there, and a job renamed in one place only blocks every pull request.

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
- 2027-01-02 · An optional personal server, which only keeps one file: the same life on every device, without an account or a database.
- 2027-01-02 · Node runs the TypeScript of the server directly rather than a second build: one thing less to build and to publish.
- 2027-01-02 · The CI builds the image with Docker's own actions, in a job of its own, and pushes that very image: what is published is what was checked.
- 2027-01-02 · A mark in ink on the bricks rather than other colours: the mix of colours is the product. Family has none, since ink shows least on red in protanopia. The ring and the dot, the two closest marks, are on pink and blue, which red-green and blue-yellow colour blindness keep apart.
- 2027-01-02 · Light only rather than a dark theme too: "dark or morbid" is how the product fails (`DESIGN.md`).
- 2027-01-02 · A moment of a week sits on the week of its middle day rather than on every week its dates touch: a corrected date of birth shifts the weeks, and would show it twice.
