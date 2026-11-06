# Cursor implementation prompt

You are updating my existing Bulgarian interactive fantasy gamebook application. Inspect the repository and its current content/state/navigation architecture first, then implement the update. This is an existing working prototype with an open-book reader; preserve its visual direction and framework. Do not rebuild the app from scratch.

## Read these files in order

1. `docs/README.md`
2. `docs/implementation_scope.md`
3. `docs/scenes.json` and `docs/items.json`
4. `docs/story_approved.md`
5. `docs/game_rules.md` and `docs/state_contract.md`
6. `docs/scene_map.md` and `docs/CHANGELOG.md`

`docs/story_bible.md`, `docs/manuscript_reference.md`, and `docs/sources/` are author context, not player-facing content. `docs/drafts/` is excluded from this release. Never render or import those author/draft files into the public runtime bundle. Approved dialogue must not be rewritten, translated, shortened, expanded, or continued by you.

## Goal

Bring the existing playable content up to date with the approved manuscript: the single last question, the three mutually exclusive routes, shared initial equipment selection, A1–A3, and B1–B3. The starting fortress is **Варден**; the protagonist is **Калиан**, his missing father figure is **Бренор**, and the captain being investigated is **Орвен**. Preserve Cyrillic spelling.

The first question is a real branch: only one dying answer can be received. Never show the other two answers during that playthrough. A route to the hunting hut, a route to the mill, and a route under the bridge are alternatives, not consecutive chapters.

At the mill, the first choice occurs BEFORE talking to the woman. B1 includes the conversation with Ilina. B2 begins directly with Sevar, and B3 is a concealed approach. Do not leak information from a route the player did not take. The mill is working; only its accounting room is controlled/locked. The military transport is presented as protecting civilian carters from the unsafe road after the northern post attack. Kalian's goal remains to find Orven and ultimately Brenor, not to conduct an unrelated flour audit.

## Implementation requirements

- Use `scenes.json` as the migration input for approved player text and explicit boundaries. You may adapt its schema to the existing engine without losing text, stable IDs, statuses, conditions, or graph links. Preserve the source files in `docs`.
- Replace obsolete versions of these scenes rather than appending duplicates. Audit existing content and old labels first; produce a migration list before/while making changes. Superseded scenes must no longer be reachable.
- `approved` scenes are playable. `draft` and `unwritten` nodes are boundaries, not finished scenes. Show their choice label with a clear Bulgarian availability note such as “Продължението предстои”, without navigating into fake prose. Do not spend items, grant clues, roll dice, start combat, or commit a choice for unavailable targets.
- `c1` is the draft В1. Keep it unavailable in the public build even though its text exists under `docs/drafts/`. There are no approved В2/В3 bodies. Never fill gaps with generated text.
- Three equipment nodes reuse one catalogue and one component. Pick exactly SIX units from TEN item types into a backpack with EIGHT slots. Duplicates count separately; two slots remain empty. Base/quest equipment is separate. No starting magical items. Do not interpret this as “choose six of eight item types”.
- Preserve the current book metaphor: two facing pages on desktop, arrow/page-turn navigation, and a readable single-page mobile layout. Do not add generic “Продължи” buttons for narrative pagination. A brief/gear/arrival split is an engine structure, not an extra story decision; forward page navigation crosses it, with equipment confirmation gating departure.
- Choices appear only after all preceding text for that scene. Page turns never choose a branch. Reading backward is view-only and must not rerun effects, change route, reopen the initial question, or erase costs.
- Fix content pagination if needed: no clipped/duplicated/missing paragraphs; no artificial half-empty spread caused by segment boundaries; no large illustration slot without an actual illustration. Recompute after fonts load and on size changes, while retaining the user's position.
- Separate content, mechanics/state, and reader UI. Avoid a huge conditional component containing story text. Use the existing codebase's conventions; do not introduce a new framework or unnecessary dependencies.
- Persist the chosen route, inventory, discovered facts, current scene and reader position. Version saves; migrate only when unambiguous, otherwise offer a clear restart without silently wiping a save.
- Numbers in game_rules are provisional values, not permission to invent enemies, random checks, currencies, corruption effects, endings, or fights. Only item-gated future choices are described in this content batch.
- Retain accessible buttons/focus, keyboard navigation, contrast, reduced-motion support where applicable, and Bulgarian screen-reader labels. Arrows need accessible names even if no visible text.

## Verification and completion

Run the repository's relevant checks and build, plus meaningful content/graph checks. Manually verify all three initial routes and B1/B2/B3 independently, equipment duplicates and 5/6/7 unit counts, save/resume, view-only backward reading, and every current content boundary. Check desktop and mobile pagination, especially the long inventory and B3 dialogue. Do not claim browser checks you did not run.

In your final report give changed files, playable scene coverage, intentionally unavailable branches, checks actually run, and any remaining issue. Do not deploy or publish automatically. Do the implementation, not just a plan.
