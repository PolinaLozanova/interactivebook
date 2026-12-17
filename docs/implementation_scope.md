# Implementation scope

## Ready for this batch

- Преходи към бой при хижата, мелницата, поста, конвоя, лодката и Ваел. Съществуващите бойни правила се запазват.

- `edrian` и `rite_edrian` — отделни преходи към нощния бой и шестте подхода при обреда.

- `seat_entry → seat_record_scene → rite` — № 25, BRE-RITE-01.

- `brenor_cell → rite → finale_end` — BRE-RITE-01, присъствие и отказ според маршрута.

- `land_fork → seat_road → seat_entry` — LAND-02, двата подхода с освободения Бренор.

- The common prologue in Varden presents the messenger's full testimony and leads to shared equipment selection.
- After shared equipment is confirmed, a fresh playthrough chooses the hunting hut, the old mill or the northern post. These three choices lead directly to the existing A, B and C arrivals after one overnight journey.
- The old route briefings, equipment checkpoints and arrivals remain available to saves already on those routes.
- A1, A2, A3: hunting hut alternatives, including Deren's revised history.
- A1a: smoke escape, Deren ditch/woodpile fight, shelter care.
- A1b: cellar stairs, trap or sword, then the shared upper road.
- A1c: cellar rasp or sword, then the shared upper road.
- Upper road: hut to kilns; A1 uses the shared kiln courtyard.
- A2: the cart from the kilns arrives for Deren. A2a talks with him through the cellar slit and leaves him with a promise; A2b overhears the carter and follows the cart. No fights, no dice and no sealed note.
- Shared kiln courtyard for A1, A2 and A3a. The convoy and the watch are playable through Day 11.
- A3 fork: A3a follows tracks to the kiln courtyard; A3b is captured at the ford and ends in the cell scene shared with B3a and C2c, with identification specific to each capture.
- B1 leads to the cell in B1a or the shared kiln courtyard in B1b. B2 leads to the shared kiln courtyard in B2a or the cell in B2b. In B3a Kalian slips out and follows the oats cart. In B3b he questions Sevar, then follows the cart to the shared kiln courtyard. The Day 4 geography and timing are in `docs/story/B_Obshta_ramka.md`.
- In B1, Ilina explains that the soldiers took over transport the previous day and Sevar was sent to write receipts at the mill.
- The previous B1a clerk encounter, B1b hatch and B1c upper road remain available to saves already in the old B1 scenes.
- Saves that reached the previous B2 story reopen at the new Sevar conversation.
- B2a: stay with Sevar, open identity, fight the envoy without a pre-combat die, gloves note on search, Sevar keeps the mill bag, optional question then shared kiln courtyard via the upper road. B1 and B3 unchanged.
- B2b: hide; die 4–6 overhear six/two then enter (fight and note) or wait (no fight, bag given away, first gloves appearance and handoff at the kilns); die 1–3 betrayal fight and note. B2 has only these two forks; leaving for the kilns without checking the mill is B1c. B1 and B3 unchanged.
- B3a: hatch jam and capture; wake as prisoner (`b3a_kilns`) with confiscated gear; does not reach the courtyard. B3b: linear take of Orven order, main-door exit after envoy leaves, merge at kilns with first gloves appearance. B3c removed.

- C1, C2, C3: approved approaches at the northern post. C2a is playable through both courier outcomes to the shared kilns. C2c is playable from the storehouse through the cell, then the interrogation or an early escape.
- C3a: Kalian sees the seal, briefly meets Orven and escapes. He can follow Orven to the shared kiln courtyard or wait until dawn and follow the coffin to a shared cell with a route-specific recognition line.
- C3b: The delivery draws Kalian to the storehouse, where he is captured. Alden helps him escape; Kalian follows Orven to the shared kiln courtyard. C3c is retired.
- C2b: the healer exposes the drain and stabs Kalian. One antidote dose lets him follow the supply cart to the shared kilns with Orven present. The other choice leads to capture, temporary loss of gear and the courier taking the cooperation letter. A linear escape with Alden restores the gear and leads to the shared kilns, where the guard unlocks the door for Brenor.
- C1a: drain escape with optional leg trap, sequential/narrow combat, forest decoy fight, horse given to Taren and Merik, Orven sighted on the road, merge at the shared kiln courtyard with first gloves appearance.
- C1b: storehouse escape, two checks, optional excavation detour, rescue of Alden and separation at the service gate, then the shared kiln courtyard on foot.
- C1c: cellar ambush, one fight with a wounded guard, interrogation after victory, Taren and Merik killed at the grate, overheard report to Orven, then the shared kiln courtyard on foot.

The future transition from shared preparation to route selection and arrival should flow without artificial empty pages.

## Not ready

- Branches that were already unwritten before the kilns stay unwritten. The kiln courtyard, the cells, the three routes and the Day 11 rite are playable.

Display a choice that still has no approved target as unavailable. Do not execute a cost for that target. A1a, A1b and A1c continue to the shared upper road and the kiln courtyard. From the courtyard the reader follows the convoy or stays for the coffin. A3b confiscates the pack once; the cell can give it back. B1b uses the shared kiln courtyard and does not use the hut upper road. B1a, B1c, B2a, B2b and B3a do not use the hut upper road.

## Canon and boundaries

Varden is the protagonist's military fortress. It is not the northern post. Brenor is the missing adoptive father/commander. Orven is the captain being investigated. The unnamed fortress commander is a separate person.

Vael is human and leads the Order. The Order binds humans to a higher spirit. Do not present Vael, Order priests, or Order agents as elves. Older wording that does so is listed for review in `docs/story_bible.md`.

The attack was two days before arrival at the mill; the messenger arrived at Varden yesterday; Kalian reaches the mill today at dusk. The military transport order and Sevar's arrival were yesterday. The northern post is approximately three hours on foot from the mill; Varden is farther away in another direction.

The mill still operates. Civilian carters are temporarily kept off the road to the attacked post. Soldiers take over that delivery route under the safety pretext. Workers and Ilina retain access to the main workroom; the accounts room is controlled by Sevar. Do not restore the old seized-mill/external-padlock setup.

Kalian chooses B1/B2/B3 BEFORE talking to Ilina. B2 does not know her private testimony, eight sacks, six diverted sacks, or a refused receipt on entry. B3 learns Sevar's name by hearing the visitor call it. The order attributed to Orven stays on the desk for the next day's shipment; B3's document option is motivated by finding Orven.

Brenor was not at the mill meeting. Orven agreed to open the side gate so the Order could take soldiers alive; Brenor's presence at the post that day was not yet known. His voluntary boarding observed by Deren is an unsettling clue. Keep Brenor's condition unresolved in player-facing story: he was alive when taken; do not confirm possession, binding, or consent. That clue is not proof the player already knows about spirit binding. Do not expose Vael's plan, Orven's full motive, or Deren's heritage before the chosen scene reveals a fact.

Keep the carts distinct. The repaired cart carries Brenor to the kilns and stays there. On Day 4 a carter comes alone from the kilns with a freed cart; both hut guards and Deren ride back with him. A1 sees the empty cart pass on the upper road. A2 sees it arrive at the hut. A3 follows wheel tracks without witnessing the loading.

## Migration and finish

Keep the present book design and framework. Retire old scene data/links without destroying unrelated app work. Stable ASCII IDs in the package map А→a, Б→b, В→c. Narrative scene IDs are not viewport page numbers.

Stop at the documented boundaries; this is a content update, not completion of the whole book. No automatic deployment.
