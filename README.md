# Interactive book

Bulgarian-language fantasy gamebook. Chapter 1 and three alternative routes.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm test
npm run build
```

Saves stay in this browser (`localStorage`). They do not sync between devices.

## Content

- Story scenes: `src/content/scenes.ts`
- Item catalog: `src/content/items.ts`
- Numbers (health, slots, heals): `src/content/balance.ts`
- Player-facing chrome: `src/content/ui.ts`

Do not put narrative in React components.

## Add a scene

1. Give it a stable `id` (never reuse a display title).
2. Add a `Scene` object to `SCENES` with `paragraphs`, and either `continueTo` or `choices`.
3. If the continuation is not written yet, set `unwritten: true` on the choice and omit `to`.
4. Put one-time awards in `enterEffects`. They run once even after refresh.
5. Run `npm test` so missing destinations and unknown item IDs fail.

## Not in this release

Combat encounters, shops, money, willpower formulas, corruption UI, item use in scenes, and the A1–A3 / B1–B3 / C1–C3 outcomes.

Corruption is tracked in save data but hidden until the story introduces it.

## Open source questions (not invented here)

- The protagonist has no given name in the manuscript.
- Starting coin is not specified, so money is omitted.
- Chance checks and enemy combat values are not authored yet.
- “Орвен” is used as written (working name in the bible).
