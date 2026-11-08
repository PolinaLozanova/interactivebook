# Implement A1b in the existing book-game

Read docs/encounters/A1b_Parviyat_po_stalbite.md for the approved Bulgarian prose. Inspect the existing scene graph, item catalogue, and working A1a combat, recovery and save flow. Enable the existing a1 → a1b edge using the current content workflow. Keep stable IDs and render the two choices immediately after the opening, with no intermediary choice. Render only the selected branch and matching aftermath. Keep the existing book layout.

- Trap requires leg_trap quantity ≥1. Consume one only when this choice commits. The first guard is alive and trapped for the entire encounter, never a target or reinforcement. Fight only the second guard, active from round 1. Record that the first guard survived and saw Kalian. No trap recovery.
- Sword is always available. First guard active in round 1. Second guard enters in round 2 even if the first guard is defeated in round 1. No item cost.
- Reuse A1a combat, current Kalian HP, combat experience 6, and guard stats (8 HP and combat experience 4). Preserve the 1d6 comparisons, simultaneous damage, and defeat at zero HP. Deren stays outside both fights. No Deren chance roll, additional injury, or death in A1b.
- On victory, show the common exit with the conditional trapped-guard paragraph only for the trap route. Deren survives with the original leg injury and can guide Kalian. Reuse A1a safe recovery for Kalian (herbal_kit +6, trail_food +4 at safe rest with its existing limit, cap 24, one unit per committed use). End at the existing unwritten boundary for the onward route.
- Persist the chosen tactic, costs, witness outcome, combat rounds, HP, and recovery. Reload and back-reading must not replay effects or rolls. Keep A1a behavior and existing saves intact. Leave A1c pending. Do not deploy.

Verify both choices with and without a trap, the exact one-unit cost, the round-2 reinforcement, victory and defeat, conditional aftermath, recovery, and save/resume. Smoke-test A1a and report results.
