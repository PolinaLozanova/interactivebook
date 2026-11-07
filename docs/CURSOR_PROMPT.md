# Implement the approved bridge branches

Work in the existing repository. Read the committed files in its root `docs/` directory, starting with `docs/scenes.json`, `docs/implementation_scope.md`, `docs/state_contract.md`, and `docs/scene_map.md`. Use content version 2026-11-07-handoff-2. Inspect the current implementation before editing it.

Update the existing game so `c_arrival` opens approved scenes `c1`, `c2`, and `c3` through their respective choices. Use the exact Bulgarian paragraphs and choices from `docs/scenes.json`. The Cyrillic route В maps to ASCII c. Each of the nine outgoing choices points to its own unwritten boundary. Keep those choices unavailable with the existing pending treatment and apply no effects. Keep branch knowledge separate. The receipt in C1 predates the attack, C2 only sees the cloak and an unidentified wounded person, and C3 learns Alden's rank and the missing gate record from the overheard conversation.

Preserve existing IDs, reader layout, inventory, and working A/B routes. Check existing saved games and verify that a save at the bridge arrival can use the new choices. Keep author notes and old drafts out of the player bundle. Scope this update to story and functional integration. Layout refinements, illustrations, and UI copy polish are deferred.

Run the project's checks and verify each C route from the messenger question through the equipment selection and its three pending choices. Report the changes and test results. Leave deployment to the project owner.
