# Research V2 (experimental)

An alternative Research tab, built to be compared side by side with the original (V1) before one is
chosen. Development builds only: a small **V1 / V2** chip at the top left of the Research tab
switches between them instantly. The choice is remembered on the device (`research-ui:version`).
Release builds always show V1 and have no switch (`RESEARCH_V2_ENABLED = __DEV__` in `version.ts`).

## What is where

| Path | What it is |
| --- | --- |
| `ResearchVersions.tsx` | The tab's root while comparing: mounts V1 and V2 once each, hides the other |
| `VersionSwitch.tsx`, `version.ts` | The dev-only switch and its remembered choice |
| `ResearchV2.tsx` | V2's header and its four sections: Discover, Explore, Trails, Library |
| `sections/` | The four sections. `Explore.tsx` is also V1's Papers sub-tab (below) |
| `screens/` | Paper, trail and collection pages (routes in `app/(tabs)/(research)/rx/`) |
| `components.tsx`, `sheets.tsx` | V2's cards, tags, follow chips, trail tiles; note and collection sheets |
| `data.ts` | One catalog for every V2 screen: real API papers merged with the mock catalog; all actions |
| `recommend.ts` | Discover ranking, Explore search and filters, related papers (on the device) |
| `store.ts` | **Mock persistence**: follows, collections, notes, history, trails |
| `mock/` | **Editorial drafts**: headlines, difficulty, reading time and plain explanations for the 20 library papers, learning and evolution trails |
| `strings.ts` | V2's own English and Bangla strings |

## V1 uses V2's Explore

Since 12 Dec 2026 (owner's request) V1's Research tab has two sub-tabs, Papers and Roadmaps.
Papers is `sections/Explore.tsx`, the same component, with `filterMode="sheet"`: its domain,
difficulty and "used for" filters sit behind a filter button (domains multiple-choice, the other
two one each). V2 keeps `filterMode="inline"`. V1 passes `onOpenPaper`, so every card opens V1's own paper page
(`/paper/[id]`, the 11-part summary); V2 passes nothing, so its cards open V2's page.

Since 12 Dec 2026 (owner's request) every paper is from the app's **paper library**
(`packages/shared/src/papers/`, imported as `@doshomik/shared/papers`): 21 papers, four per area and five in ML fundamentals, each
with all 11 parts in its code. The catalog (`data.ts`) is built from it with no request; only the
student's saved state and reading step come from the server, which has the same papers under the
same ids. There are no sample (device-only) papers any more.
So V1, which release builds show, now depends on this folder: `sections/Explore.tsx`, `components.tsx`, `data.ts`, `model.ts`,
`recommend.ts`, `nav.ts`, `store.ts`, `strings.ts`, `sheets.tsx`, `mock/`, `screens/RxPaperScreen.tsx`
and `screens/RxTrailScreen.tsx` (a paper lists its trails), and the `rx/paper` and `rx/trail`
routes. The mock catalog reaches release builds through it.

## Real data and integrations reused

- Papers from `GET /v1/papers` (the same query and cache as V1). Saves (`PUT/DELETE /papers/:id/save`)
  and reading steps (`PUT /papers/:id/reading`) of real papers go to the server, so V1 shows them
  too. V2's *Reading* is step 1 (Explored) and *Completed* is step 2 (Studied); a step 3 is never lowered.
  Notes on real papers are also written to the server's private note (`PUT /papers/:id/note`).
- The real paper card is the **Technical explanation** (V1's `SummaryTab`, with figures).
- The 38 Learn topics (`/v1/topics`) are the followable topics; prerequisites open the existing
  topic screens, and **Open Learn first** opens V1's Learn first screen.
- The real field interests (`/v1/me/interests`) feed Discover's ranking; the team's roadmaps
  (`/v1/fields/:slug/roadmap`) appear as learning trails ("From the team").

## Mock data and mock persistence

- `mock/catalog.ts`: curiosity headlines, difficulty, reading time and plain-language explanations
  (drafts for testing, not reviewed content) for the 20 library papers, by library key.
- `mock/trails.ts`: 5 learning trails and 3 evolution trails.
- Topic follows, collections, notes, reading history and started trails live in one device key, `research-v2:mock:v1`. No database writes, no migrations,
  no new API endpoints, no new dependencies.

## Removing it

**Keep V1 only:** in `app/(tabs)/(research)/research.tsx`, export `ResearchTab` from
`@/features/research/ResearchTab` again, and delete `ResearchV2.tsx`, `ResearchVersions.tsx`,
`VersionSwitch.tsx`, `version.ts`, the other three sections and the Discover-only pieces. Keep
everything V1's Papers sub-tab uses (the list above) until Explore's editorial fields are real columns;
then move those files into `features/research/` and drop the mock catalog. The `leading` prop on
`ResearchTab` can stay (unused) or be removed.

**Keep V2:** move the pieces you want out of this folder, replace the mock fields with real columns
or endpoints (headline, difficulty, reading time, topic follows, collections), and drop `version.ts`,
`VersionSwitch.tsx` and `ResearchVersions.tsx`.

To wipe the mock state on a device: remove the `research-v2:mock:v1` storage key (in the browser,
DevTools → Application → Local Storage).
