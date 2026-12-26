# Doshomik Bytes: front-end demo

The Doshomik Bytes app with no backend. This is the real app's code (`apps/mobile` from the main
repository's `dev` branch at commit `d713920`, 21 Dec 2026), unchanged screen for screen, running on
a mock API that lives in the page. Every request the app makes is answered in the browser from a
captured snapshot of real content, so the design, layout, type, motion, hover and press states are
the app's own.

Everything a visitor does works and is kept in their browser: likes, saves, comments, follows and
blocks, posts with photos and reels, a new profile photo, practice answers, quiz runs, course
progress, XP, levels and titles, notifications, paper saves, notes and reading steps, and search.

Content: 58 posts and reels, 59 lessons, 13 courses, 62 quizzes, and two papers, InstructGPT and
the student-dropout paper (Dermol & Skrbinjek 2026), each with its five section videos. The visitor is
the seeded `admin` account.

## Run it

Node 22 and pnpm 11.9.0 (`corepack enable`, or `npm i -g pnpm@11.9.0`).

```sh
pnpm install
pnpm start          # web dev server: press w, or open http://localhost:8081
```

> **Windows:** run Expo commands from PowerShell, not Git Bash. Git Bash's lowercase `e:\`
> working directory makes Metro build a doubled path and bundling fails.

```sh
pnpm build          # static site in dist/ (about 820 MB, almost all of it media)
pnpm serve          # serve dist/ like Vercel does: http://localhost:4173
pnpm typecheck
pnpm lint
```

Add `?reset` to any address (`http://localhost:8081/?reset`) to start over: the visitor's saved
progress, cached screens and uploads are forgotten.

In development builds the browser console has the mock API at hand:

```js
await __demoApi('GET', '/me/xp')
await __demoApi('PUT', '/posts/<id>/like')
await __demoApi('GET', '/papers/search', { query: { q: 'dropout' } })
```

## Deploy (Vercel, free)

`vercel.json` holds the whole setup: install with pnpm 11.9.0, `expo export --platform web` into
`dist/`, share-link redirects (`/p/:id` to `/post/:id`, `/papers/:id`, `/courses/:id`), every
other page served by the app, and long cache lifetimes for the hashed bundles and the media.
`package.json` pins Node 22.x, the version the demo is built and tested on.

1. Push this folder to a GitHub repository under your personal account. The free Hobby plan
   cannot import a repository owned by a GitHub organization.
2. On vercel.com, **Add New → Project**, import the repository and deploy. No settings or
   environment variables to fill in.

Deploy through Git, not the Vercel CLI. On Hobby a CLI deploy may upload at most 100 MB of source
files, and this repository is about 815 MB. A Git deploy builds on Vercel, and Vercel sets "no
upper limit for output files created during a build" ([limits](https://vercel.com/docs/limits)).
Every push to the default branch redeploys.

Things to know about the free plan:

- **Bandwidth.** Hobby includes 100 GB of transfer a month. The media is real video: a visitor who
  watches the paper videos and a few reels downloads tens of megabytes.
- **Large files.** The biggest video is 76 MB, under GitHub's 100 MB per-file limit, so Git LFS is
  not needed. GitHub warns about files over 50 MB on push; the warning is harmless.

## How it works

```
app screens ──▶ src/api/client.ts ──▶ src/demo/router.ts ──▶ handlers (social, learn, practice,
 (unchanged)     request() calls the     same paths, shapes,     research, search, media, xp)
                 mock, not fetch()       status and error codes        │
                                                                       ▼
                       public/demo-data/snapshot.json  +  the visitor's state (localStorage)
```

- **The seam.** Only three of the app's files differ from `apps/mobile`: `src/api/client.ts`
  (requests go to the mock), and `src/lib/upload.ts` and `upload.web.ts` (a file "uploads" into
  the mock). `src/config.ts` is gone, since there is no API address. Everything else under `src/`
  is the app, byte for byte, except the files named in the next two points.
- **Roadmaps.** The redesign of 24 Dec 2026 is the app's own (`RoadmapView.tsx`, `FieldTabs.tsx`,
  `FieldSwipe.tsx`, `Timeline.tsx`). Only the content is the demo's: every field has a six-paper
  sample roadmap (`src/demo/roadmaps.ts`). InstructGPT and the student-dropout paper open their
  paper page and say "In app"; the others are not in the library, so their step carries
  `external_url` and opens the official page (arXiv, the journal or the proceedings) in a new tab,
  with an arrow. Files that differ from `apps/mobile` for this: `src/features/research/Timeline.tsx`,
  `src/api/types.ts` (`Step.external_url`), and the strings `roadmap.openOutside` and
  `roadmap.inApp` in `src/i18n/en.ts` and `bn.ts`.
- **Paper tabs (demo only, 21 Dec 2026).** No Connections tab: a paper with a brief has Video |
  Summary, one without has Summary | Discussion. The section videos open from the play buttons in
  the Summary, as in the app (24 Dec 2026: the Breakdown tab and its "Trial" badge are gone). The
  file that differs from `apps/mobile` for this: `src/features/research/PaperScreen.tsx`.
- **Progress redesign (26 Dec 2026).** XP, Progress, the level collection, the alias sheet, XP
  history and the level-up were redesigned here first and then copied to `apps/mobile` unchanged
  (main repository `docs/frontend-implementation-notes.md` §51). Only the
  look changed: no XP rule, threshold, alias eligibility or API call. Progress runs in this order:
  level card, profile alias, level collection, ways to earn, recent XP (latest three).
  - Level card: the banner's dark face in a layered frame, with an amber back layer. The emblem
    stands in depth. The bar names the next alias, the XP it needs and what is left. At the top
    level an amber "Every level collected" plate replaces the bar.
  - Level collection: a three-column grid of equal tiles in four states. Earned has a check;
    current is raised on a teal rim and marked "Current"; next is the amber tone block with the
    XP still to go. Locked is flat grey with diagonal hatching, a greyscale emblem, a padlock and
    "Locked".
  - Ways to earn: every rule in three raised panels: Learning, Practice, Quizzes & exams. A rule
    goes to a panel by its code, so a new rule still shows.
  - Alias sheet: "Your level's alias" as a full-width card, then a two-column grid. Team aliases
    sit under "Special aliases" on amber. The subtitle keeps the earned level apart from the alias
    shown.
  - History: grouped by day with each day's XP total and no per-row times. A level reached is an
    amber achievement card.
  - Level-up: the emblem rises in depth over solid amber rays, with a "New alias unlocked" tag
    and fewer confetti pieces.

  No file differs from `apps/mobile` for this any more: `src/features/xp/`, `PROGRESS_PAINT`,
  `Trophy`, `go.learn` and the new `xp.*` strings are the same in both.
- **The mock** (`src/demo/`) is a port of `apps/api`'s logic: visibility and privacy rules,
  pagination, validation errors, XP rules with daily caps in Dhaka time, level-ups and titles,
  practice streaks, quiz scoring, learn-first readiness, search ranking and suggestions. A request
  takes 80 to 220 ms, as on a good connection.
- **Content** is `public/demo-data/snapshot.json`, lesson pages in `public/demo-data/lessons/`, and
  every image and video in `public/media/`, copied byte for byte from the real backend.
- **Time.** All timestamps in the snapshot move forward by the time since it was captured, counted
  from the visitor's first visit, so "2 h ago" stays "2 h ago".
- **The visitor's state** is the demo database (`demo-db:v1` in localStorage). Uploaded files stay
  in IndexedDB (`doshomik-demo-uploads`) and are shown through object URLs. A new snapshot (a
  different `captured_at`) starts every visitor over.
- **Startup.** `index.ts` is the entry point: before Expo Router starts, `src/demo/startup.ts`
  handles `?reset` and drops cached screens that point at a previous page's object URLs.
- **Native.** The demo also runs in Expo Go (`pnpm start:go`) or an APK. A phone loads content from
  the machine Metro runs on, or from `EXPO_PUBLIC_DEMO_ORIGIN` (see `.env.example`).

## Refresh the content

`pnpm capture` (`tools/capture.mjs`) reads a running copy of the real backend and rewrites
`public/demo-data/` and `public/media/`. It needs the main repository's API running with
`DEV_AUTH_BYPASS` (requests act as `admin`) and its local PostgreSQL. The defaults fit the main
repository's local setup; `.env.example` lists the variables that change them. Only the two demo
papers are kept (`DEMO_PAPERS` in the script, matching `shared/src/papers/index.ts`).

## Updating the app code from the main repository

1. Copy `apps/mobile/src` over `src/`, **except** `src/api/client.ts`, `src/lib/upload.ts`,
   `src/lib/upload.web.ts` and `src/demo/`, and delete `src/config.ts` again. Keep the files
   listed under "How it works" as differing, or merge the app's changes into them. The RD
   theme (below) lives only here: copying the app's `src/` over it removes RD, so merge the
   files it lists instead of overwriting them.
2. Copy `packages/shared` over `shared/`, keeping `shared/src/papers/index.ts` and only the two
   demo papers' files.
3. If `apps/mobile/package.json` changed, carry its dependencies over and run `pnpm install`.
   Keep `main` (`index.ts`), `engines`, the name and the scripts.
4. If the API gained or changed endpoints the app calls, mirror them in `src/demo/`. A missing
   route answers 404 `Route GET:/v1/... not found`, which the console shows in development.
5. `pnpm capture` for fresh content, then `pnpm typecheck`, `pnpm lint` and `pnpm build`.

## Differences from the app

On purpose:

- It runs as a release build, so the development-only parts are hidden: Settings › "Act as" and
  the Research V1/V2 switch (visitors see Research V1, as in a store build). In `pnpm start`
  (development) both appear, and "Act as" has no effect: the visitor is always `admin`.
- Two papers in the library. The roadmaps' other papers open outside the app, so they can't be
  saved or marked as read.
- Deleting the account is refused ("Not available in the demo"). Reports are accepted and go
  nowhere.
- Paper search matches words and prefixes. The real API adds semantic search.
- Nobody else is online: notifications come only from the visitor's own posts and level-ups.

### RD theme (demo only, 26 Dec 2026)

A third theme beside Light and Dark: Settings › Theme › **RD**, an academic, editorial look
inspired by ResearchDen, without its branding. It is saved in `prefs:v1` like the other themes and
comes back after a reload. Light stays the default, "System" still follows the device between
Light and Dark only, and RD is picked only by name. It was built in the demo alone, so these
files differ from `apps/mobile`:

- `package.json`, `pnpm-lock.yaml`: `@expo-google-fonts/newsreader` (RD's heading face).
- `src/theme/tokens.ts`: `SchemeName` gains `'rd'`, with `palettes.rd`. New palette keys
  `primary`, `onPrimary`, `primaryEdge`, `buttonOutline`, `cardShadow` and `headerRule` carry what
  RD styles differently. In Light and Dark they hold the values those themes already used, or
  `null`, so neither theme changes. Also `isDarkScheme` and `ColorToken`.
- `src/theme/areaColors.ts`: every `Record<SchemeName, …>` has an RD entry. Area blocks for RD
  come from the Light look mixed toward parchment (`withRd`), so a new area gets its RD look
  without extra work.
- `src/theme/fonts.ts`, `typography.ts`, `theme.tsx`: the `editorial` role (Newsreader), `rdType`,
  `loadRdFonts()`, `useDisplayFamily()` and `useFigureFace()`.
- `src/ui/AppText.tsx`: RD reads `rdType`. A bare figure such as "1130", "40%" or "1130 / 1400"
  is set in JetBrains Mono. `emphasis` gives the blue Newsreader italic.
- `src/ui/Button.tsx`, `LayerCard.tsx`, `Raised.tsx`, `ScreenHeader.tsx`, `Segmented.tsx`,
  `IconButton.tsx`; `src/features/research/brief/` (`blocks`, `parts`, `Takeaway`, `VideoTab`);
  `src/features/learn/htmlPage.ts`; `src/features/home/HomeHeader.tsx`;
  `src/features/xp/Confetti.tsx`; `src/features/profile/SettingsScreens.tsx`;
  `src/lib/prefs.ts`; `src/app/_layout.tsx`; `set.themeRd` and `set.themeRdA11y` in
  `src/i18n/en.ts` and `bn.ts`.

Decisions:

- **Palette.** The brief's colours are used as given. The OKLCH accents are converted to hex
  because React Native has no OKLCH: accent `#2A669F`, accent edge `#0E5794`, accent wash
  `#D9EAFC`, gold `#BF9752`. The brief's muted `#6B7587` is 3.9:1 on the surface, below AA, so
  secondary text uses `#2D3D55` and tertiary text `#5C6677` (4.8:1). The other states were added
  at AA or better: success `#2C6C47`, danger `#A83630`, warning and gold text `#7E5D1D`.
- **Type.** Newsreader sets headings, paper titles, course titles and screen titles. Inter stays
  for body and UI, and JetBrains Mono for labels, years, figures and XP. Bangla keeps Noto Sans
  Bengali, with Galada for display.
- **Surfaces.** The primary button is solid navy with parchment text. The secondary button is
  compact, bordered and transparent. Cards keep their 3D ledge and add a soft two-layer shadow.
  Headers sit on the surface colour with a hairline rule. There is no glass, gradient or neon.
- **Behaving like Light.** Code that only asks whether the theme is dark treats RD as Light, so
  pages and components needed no copies. Lesson pages open with `data-theme="light" data-rd`, and
  RD's variables override Light's there.
- **No flash.** The start-up loader is always the brand colour. When RD is the saved theme, it
  stays up until Newsreader has loaded. Picking RD in Settings loads the font before the switch.
  Light and Dark never load Newsreader.
- **Kept as is.** Video, reel art, figures, emblems, avatars and data-vis colours, such as the
  difficulty dots and area accents, look the same in RD. The Practice hero's ink button keeps its
  gold label.
- Takeaway emphasis is wired up, but neither demo paper has a takeaway, so no demo screen
  shows it yet.

Checked (headless Chromium, 390 x 844, scripts in `E:\Projects\money\pw-shots`): all 17 main
routes in RD. Light and Dark were captured before the change and compared pixel by pixel after
it. They match, except Settings, which shows the new fourth option. The switch from Settings, a
reload, the alias sheet, Bangla, and switching back to Light (which matches the old Light again)
were also checked. Level-up was not triggered; it draws only from palette and tone-block tokens.

Inherited from the app's web build (the same in `apps/mobile`; fix them there, then copy):

- Picking a reel shows "0 s". On the web, expo-image-picker reports a video's length in seconds
  and native in milliseconds; `CreatePostScreen` divides by 1000. Reels over 90 seconds are still
  refused once processed.
- The worked-example board lesson renders at about half width on the web.
