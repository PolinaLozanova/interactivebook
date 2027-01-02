# Game rules

## Initial state (provisional balance values)

Life 24/24, combat skill 6, will 4, corruption 0/10. Life cannot heal above its maximum; zero life is defeat. Money has no approved initial amount. Corruption effects begin only after a connection to Vael is established; no such new effects are authorized in this batch. Will checks and corruption thresholds remain undefined.

## Equipment

Use items.json for the exact Bulgarian descriptions. Eight backpack slots. At departure select exactly six units from ten available item TYPES. Duplicate units are allowed and each occupies one slot. Six copies of one type occupy six slots. Do not invent per-type scarcity caps. At confirmation there are six occupied and two free slots.

Sword, ordinary armour, clothing and full waterskin are base equipment outside the backpack. Map, documents and Brenor's clasp are quest items outside it. A horse does not increase capacity. Money/information are separate.

Ordinary initial supplies only; no starting magical objects. Herbal kit: 6 life outside combat with safe care; trail food: 4 life during safe rest, at most once between journeys. This wording is provisional; do not introduce unsolicited hunger timers or automatic regeneration. Antidote is not universal and did not save the messenger. Smoke/fire/signal effects need a scene-defined situation, not generic guaranteed success.

Consumables are removed only by a committed, approved action that uses them. Tools remain unless an approved scene says otherwise. Acquiring an item at full capacity requires selecting something to leave; do not silently discard it. Three finds use that rule. On the land road a linen herbal kit can be taken at the broken spoke. On the ridge, if life is already full, the binding stays visible and locked and does not spend the kit. A wound heals up to 6, never past full life, and spends one kit. The kit can also be kept. On the boat a wooden wedge from the stern channel can be set before the existing move toward the coffin. A weak roll then spends the wedge, braces the oar, and does not show the seal. A good roll still shows the seal. The move without the wedge and the jump with Alden stay open. On the old path, only if Kalian does not camp, a cloak ring lies in the warm ash. Showing where he found it makes one of the sergeant's men confirm the path from the kilns, and the sergeant shows the wounded's ditch before Kalian chooses whether to mention Brenor and where to stand. If he later falls in the water, that earlier look lets him swim for the ditch. The place of the ambush and the path without the ring stay open. The broken edge stays fatal. None of the three finds is required to reach the finale.

## Chance and combat (future-ready rules, not new encounters)

Digital d6. An ordinary chance check may use 4+, but conditions, bonuses and consequences must be specified by the scene. Never roll automatically at every branch.

A combatant has life and combat skill. The generic helper `resolveAttack` deals 2 damage and is not used by any scene. Every fight the reader plays, guard or boss, uses Kalian's encounter damage of 4. A round offers attack, item, or available ability. Special effects and whether an item replaces an attack must be specified. Escape only when the scene offers it with an explicit cost. Do not invent enemy stats or fights merely because a choice mentions an ambush. Edrian and Vael are the exception written under "Last two fights".

## Finale checks

The scenes after the kilns use the same d6. A listed check passes on 4 or more. Failure costs the life written on that scene. At zero life the scene's defeat ending applies. The broken edge on the old path is not a check and not a fight: stepping onto it sets life to zero at once, and the existing new game is the only way on. No new combat skills, corruption thresholds or hunger timers are added. The relic, the draught and the severed link are narrative outcomes, not new numbers. Consumable items are spent only when their choice is taken. Lockpicks and the steel mirror stay in the pack.

## Last two fights

Edrian and Vael use the existing round: each side rolls d6 + skill, the higher total deals that fighter's damage, and a tie deals none. Kalian stays at skill 6, damage 4, life 24. These two profiles are the only added enemy numbers. The one-die checks on the road stay one-die checks.

Edrian, while he guards the seam: life 14, skill 6, damage 4. The round after Kalian hits him, he lets go of the lid and cuts at skill 7, damage 5, then returns to the lid. At equal skill Kalian hits in 15 of 36 rounds and deals about 1.67. The fight runs about 8 rounds. Kalian takes about 14 and keeps about 10. A long run of bad dice kills him.

Vael without the spirit, only after Edrian is cut and the seal was delayed or Brenor refused: life 12, skill 6, damage 3. About 7 rounds. Kalian takes about 9 and keeps about 15. Killing him is the expected result. He can still be spared, and sparing him skips the fight.

Vael with the spirit, when that pair of conditions is missing: life 18, skill 7, damage 3. These percentages are isolated simulations, Kalian at 24 life, sword only, no ally. When the spirit had 12 life, Kalian won 67.3%. After the spirit was raised to 16 life, the same sword won 49%. At 18 life the spirit is won about 34% of the time and Kalian dies about 66%. Kalian hits in 10 of 36. A win with the sword is possible. Death is the common result. There is no spare. Retreat exists only when Alden or Deren pulls him out. A separate isolated case, Kalian at 12 life and no items, is not a route result.

A partial rite is the same spirit, not a third fighter. An on-time cut lowers skill to 6. A late cut does not. A delayed seal lowers life to 14. A scattered circle lowers damage to 2. Brenor's refusal lowers skill by 1 after the second round. Alden, if met on the river or the path, deals 4 before the first round. On land that 4 is Brenor's, if he is free. The two do not stack.

In a round Kalian attacks or uses one item. Herbs heal 6, are consumed, and he does not attack. Smoke is consumed and the boss does not hit. The fire mix deals 4 before the first round and is consumed. If it was already spent, the action is absent. The mirror, against Vael only, lowers his skill by 2 for one round and is not consumed. The order, against Vael without the spirit, stops his attack for one round. A seen seal, the sketch, or Alden's words let Kalian strike the seal against Edrian: Edrian does not attack while he covers the seam, and two such actions delay the seal even if Kalian then retreats. The second strike still counts on the warned round, before the lid opens. After `rite_open` the seal action stays visible and locked. A submitted strike does not add a hit and does not set `seal_delayed`, including when the first hit was before the lid and the second is after it.

On the rite, and only when the seal is not already delayed, the reader is warned for one whole round. That round is the last chance. If Edrian falls by then, the rite stops in full: Vael gains nothing and is fought as a man, with no other condition. If the second seal strike lands instead, the lid never opens fully, but with Edrian standing Vael still takes a part. If the round ends without either, `rite_open` is set and the lid is open. A later victory is a late victory: `edran_cut` together with `rite_open`. It does not lower the spirit's skill and it does not make Vael human. The warned round is the measured median sword-only victory, round 8. About half of those victories are late. The night fight has no clock.

Each preparation carried out at the rite costs Edrian 4 life before the first round, and the page shows how: the signalled troop draws off the two guards and Kalian strikes first; the fire mix thrown at the rite burns his arm; Brenor's refusal breaks his concentration. A night wound (`edrianHp`) adds to it. A fire mix used in the night duel is already in that wound and is not counted again. The knocked-over torch weakens nobody. Sword only, 24 life, the timely kill is about 20%; with one preparation about 40–45%; with a preparation and a night wound about 70–75%. A retreat from the rite passes through `rite_left`, which tells the wounds on both sides.

Four results are counted separately. Boss victory is his life at zero. A stopped rite is a kill before the lid, or a finished seal, including a seal finished by retreat. Survival is life above zero, including retreat, a late kill and a spared man. Death is zero life. Retreat before the lid, while Edrian is alive and the rite is not stopped, lets him finish it: survival with the rite continued. Retreat after the lid keeps that open rite. Retreat after a finished seal keeps the stopped rite.

Victory over Edrian cuts him. At night the cutting also stops, so the seal is delayed, and the rite does not offer a second duel. At the rite an on-time cut is the successful strike. Zero life is Kalian's death and an ending, and the existing new game, including the save replacement confirm, starts the next attempt. Retreat keeps the wounds. At night he reaches the rite without the cut.

Victory over Vael kills him and the book ends on that result. Zero life is Kalian's death. Retreat from the man is the same as sparing him. Retreat from the spirit, only with Alden or Deren, leaves Vael the power and Kalian alive.

## Current content boundary

A1a requires a smoke vial. A3b is the ford capture and does not spend the rope. A3a’s signal-wire continuation and A3b’s two replies after awakening stay pending. Legacy B3b grants the Orven order once. In the current B3, B3a and both B3b choices follow the cart to the kilns without taking the order.

## Кратки боеве в пролога (31 декември 2026)

`src/content/shortFights.ts`: боят свършва на втория удар, който и да го понесе. `prologue_spar` е с дървени мечове: новобранецът е с умение 4, животът не се променя. `prologue_apron_fight`: мъжът с ножа е с живот 8, умение 5, щета 3; след два негови удара следва `prologue_apron_lost`, където новобранецът се намесва. Животът не пада под 1 и лечителят го възстановява преди тръгването.

Трети кратък бой има при пещите (`kilns_guard_fight`, 1 януари 2027): Ивор, живот 8, умение 5, щети 3, два удара. Загубата не убива.

Четвъртият е на лодката (`boat_found_fight`): кормчията е със същите числа. Идва само след провален зар в `boat_last_night`, който сам не отнема живот.

От 2 януари 2027 има още три къси боя преди плена (същите числа) и два зара с 3 щети. Всички оставят поне 1 живот. С нож в ботуша провалът в `cell_fight_knife` струва 4 вместо 10.
