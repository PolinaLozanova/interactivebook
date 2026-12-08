# State and navigation contract

Keep reading position separate from committed game state. A page turn can change the visible spread; only an actual enabled story choice changes branch. Reading back must not reapply effects, reset equipment, restore spent resources, or reveal untaken routes. Do not introduce a player-facing undo system in this update.

Persist: content/save schema version, committed choices, current scene, visited scene history, reading offset/spread anchor, base stats, backpack quantities, equipment confirmation, quest items, and discovered facts. Migrate existing saves only if their scene/route can be mapped unambiguously. Otherwise present a restart choice; no silent reset.

Fresh playthroughs use the shared equipment checkpoint. After confirmation, the route choice leads directly to the chosen arrival and retains the confirmed equipment. Existing routes retain their equipment checkpoints. All use one catalogue and UI. Confirm once and retain the same selection after reload or backward reading. Never initialise the backpack again just because the equipment passage is re-rendered.

## Knowledge isolation

| Scene completed | What can be known from this passage | What is not granted |
|---|---|---|
| prologue | Orven opened the side gate and was seen with two attackers at the mill; from his hiding place under the bridge the messenger saw Brenor alive and bound and heard "Take them to the river"; damaged drain grate at the third arch; the poison wound and the commander's orders | Order affiliation, the priest's identity, Orven's motives, excavations, later mill shipment |
| a_briefing | The carts turned onto the forest road at the stone pillar; "Take them to the river" | Orven accusation and drain directions from untaken answers |
| a1 | Deren, kiln/upper-road lead, hut alarm about to break | Companion Deren, completed A1a fight |
| a1a | Hut alarm, Deren's ditch or woodpile fate, fight outcome | A1b/A1c fights; kiln travel after the shelter |
| a1b | Stairs fight; trapped witness only on the trap route; Deren gives directions and rides away on Kalian's horse | A1a smoke escape; A1c |
| a2 | Two returning guards have waited two days with the prisoner for a cart from the kilns; the cart arrives | Prisoner's name or story; what the carter says |
| a2_slit | Deren's name and account through the cellar slit; Brenor alive two days ago, wounded, untied by the man in white gloves and boarded alone; kilns up the road; Kalian promises to return and leaves him; Deren's old path to the left before the last climb; arrives behind the shed and sees the empty cart | Deren's location at the kilns; the cages; Kalian's mission or Varden; any fight |
| a2_listen | Carter came alone; carts are being fitted with cages for the soldiers; Deren must be brought alive today; "the old man" sits outside the building holding his men; Kalian sees the injured local prisoner, follows the cart and sees him taken into the old stone workshop by the bread oven | Deren's name; Brenor boarding alone; the gloves account; any fight |
| a3 | From the slope Kalian sees the two guards wait, the empty cart arrive and a limping prisoner loaded, face not visible; he loses the cart before the fork; tracks vanish on stone; cart may have used the upper road or the ford | Prisoner's name or face; what was said at the hut |
| a3a | Old stone cross on the upper road (unnamed); arrives at dusk; fresh tracks end beneath the nearer of the two carts, which is empty; the prisoner and guards are not in sight | Ford capture; who was transported; where the prisoner was taken |
| a3b / a3b_kilns | Ford capture: a man with a lame horse seems alone, a second man strikes from behind; they recognized the Varden crest; followed by the shared cell scene. Kalian sees the kilns without his gear and hears that Orven recognized him when he was brought to the kilns and that the captors found the commander's letter. | Shared kiln yard choices; the identity of other prisoners; Orven's current location |
| b_briefing | Messenger's accusation against Orven and mill meeting | Deren testimony or drain directions |
| c_briefing | Third arch/drain route; horse left in the hollow south of the bridge | Orven accusation or hut lead from untaken answers |
| c1 | Taren and Merik; Alden in the armory; Orven heard that morning; Brenor last at the infirmary before the bell | Mill papers; hut; Deren; kiln maps from Path B |
| c1a | Escape through the drain; optional leg trap; forest decoy; horse given to Taren and Merik; Orven seen commanding the search; trail to shared kilns; first gloves appearance | Mill documents; Deren; hut; Alden keys; guard order to the kilns; prior gloves recognition |
| c1b | Storehouse fight and cook's help; one captive helps and Kalian sees the old passage and wall only on the low tower roll; Alden's sabotage, Orven's opening of the gate and intervention against the execution, Brenor last seen alive in the yard; separation at the service gate; shared kilns on foot | Alden's cover, affiliation, warning or mission; fate of Alden or the kitchen fugitives; excavation detail on the direct route; mill papers; Deren; hut; prior gloves recognition |
| c1c / c1c_escape | After victory, the guard says he took prisoners to the kilns yesterday and gives the upper-road directions; Taren and Merik are killed at the grate; Orven learns one man escaped; Kalian reaches the shared kilns on foot and sees the white gloves for the first time | Identification of any of the people transported to the kilns; all prisoners taken offsite; Alden's rescue or covert identity; Orven identifying the fugitive; prior gloves recognition; the Order, Vael or the relic |
| c2 | An unnamed wounded man was brought out from beneath the tower. A supply cart is being loaded | His identity, the cause of the collapse, Alden and the cart destination |
| c2a / c2a_escape | A successor is due, the wounded man draws the seal, Orven awaits word at the kilns. Kalian takes the sketch and sees the guard wound the man | The man’s death, his affiliation and the eclipse |
| c2a_foot → kilns | Orven receives the report first. Kalian learns of the death from Orven | The written report as a quest item |
| c2a_horse → kilns | Kalian takes the courier’s horse and written report and learns of the death. Orven is still waiting for word | Orven learning of the intruder or the theft during this arrival |
| c2b | The healer learns the drain entry. Kalian recognizes sleep resin after the stab. | The healer’s affiliation, the wounded man’s fate and the supply cart’s destination |
| c2b_antidote → kilns | Kalian tracks the supply cart and recognizes the kilns on arrival. He sees Orven in the yard. | Alden’s testimony, the courier and the stolen-letter route |
| c2b_captive / c2b_escape → kilns | Alden recounts the fall of the post, the tower sabotage and the courier taking the cooperation letter to Orven. After the escape Kalian follows Alden’s directions, and sees Brenor board a prison cart with his men. | Alden’s covert identity, the wounded man’s affiliation, Orven’s actions after receiving the letter or later events |
| kilns (courtyard) | Kalian sees Brenor alive and boarding a prison cart with his men. A wounded soldier is in another cart according to one of the prisoners. Kalian hears that a heavy load is due tomorrow and the ramp needs reinforcement. | The destination of the convoy, its direction before departure, why Brenor was held apart, the identity of the load, and the fate of Orven. The cell entrances do not grant this knowledge. |
| c2c | Kalian sees the healer enforce the replacement's access to the wounded man. He waits until morning, witnesses the sealed stone coffin being taken from beneath the tower and follows the guarded cart. He blacks out after a blow from behind. | Alden's testimony, the seal drawing as a clue or item, the dead man's identity, the relic, who struck him, and where he is taken |
| c2c_cell | Kalian wakes without his sword or pack and sees the kilns. Orven recognized him while he was unconscious, and the captors found the commander's letter. | Who struck him, whether the coffin arrived there, and Orven's current location |
| c3 | Kalian hears Orven say he is going beneath the tower and order the change of guard at the excavation. | The seal, the coffin, and Alden's name and location |
| c3b / c3b_armory / c3b_escape | Kalian sees the traders killed, loses the letter to the guards, learns Alden's account, recovers his gear, escapes and follows Orven to the kilns. | The traders' affiliation, what lies under the tower, and Alden's fate after the gate |
| c3a | Kalian sees the seal on the closed entrance and Orven working with the gray cloaks. Orven finds his face familiar, then dispatches search parties after the escape. | Who is expected at dawn, what is behind the entrance, and Orven placing Kalian as one of Brenor's people |
| c3a_follow | Kalian follows Orven on foot, learns his destination on arrival, and hears Orven warn of a fugitive from the post. | The coffin's removal, the wounded priest, and recognition in the cell |
| c3a_wait | Kalian sees the coffin taken out from under the tower, follows it and wakes at the kilns. He hears that Orven placed him as one of Brenor's people after he was brought in. | What was behind the sealed entrance or inside the coffin, who opened the entrance, and who struck him |
| b_arrival | Woman by bridge; a man writing inside | Ilina's name, occupation, account book or testimony |
| b1_ilina | Ilina's identity and trade at the mill; Kalian has the survivor's testimony from the briefing | Orven's kinship, buyer identity and destination until learned in a branch |
| b1a_capture → b1a_cell | Ilina identifies a meeting attendee; the buyer learns that Varden has a witness; Kalian wakes without his gear | Road to the kilns; quiet courtyard scene; old mill papers |
| b1b_follow_cart → kilns | Ilina recognizes the buyer; Kalian follows the oats and sees the man in white gloves for the first time | The buyer has not heard about the survivor or seen Kalian questioning Ilina; no old mill papers or direction from Ilina |
| b1 (legacy) | Ilina's conversation, book/receipt dispute, heard kiln direction and hatch advice | Ownership of her book; clerk's private talk; Orven's proven guilt |
| b1b (legacy) | Hatch used as Ilina described; messenger already inside; wait 4–6 skips combat and the note, takes receipt, waybill and order, exits by the hatch; wait 1–3 fights at the stairs; strike fights in the room; smoke fights on the threshold; note only from searching the body after a fight win; load sheet and Orven order if wait 4–6, Sevar stayed, or the bag was taken with smoke; Sevar talk if he remained after strike 4–6 | B1a's credential confrontation; Orven's order to admit the messenger; B3's full overheard exchange without entering; Deren; hut; cart count; gloves-note recall at the kilns unless the note was found |
| b1c | Leaves Ilina with the book; horse from the mill tree; upper road past the hunting shelter; ties the horse in the woods; shared kiln courtyard, first gloves appearance | Mill interior; clerk and messenger; mill papers and gloves note; hatch; B3 overhear; Deren; hut; cart count; ford fork as a choice; A3a wire |
| b2_sevar | Sevar saw the buyer with Orven and took his payment; Kalian learns the buyer's distinctive hand and his expected return | Ilina's separate testimony; where the oats will go |
| b2a_follow_cart → kilns | Kalian recognizes the buyer and follows the oats to the shared courtyard | The buyer has not seen Kalian at the mill; no old mill papers |
| b2b_capture → b2b_cell | The buyer learns Kalian is from Varden and asked about Orven; Kalian wakes without his gear | The buyer does not know about the survivor; Kalian does not learn the road |
| b2 (legacy) | Sevar's name and account; transport order seen; flour/kiln direction; visitor identified on arrival | Eight/six discrepancy; order or load sheet acquired; Ilina's testimony |
| b2a | Open identity; fight; gloves note; Sevar remains with the mill bag | Load sheet and Orven order in the pocket; Ilina; hatch; Deren; eight/six as counted sacks |
| b2b | 4–6: overheard six-at-kilns / two-for-post from the envoy; enter → fight and note, or wait → no fight, bag taken and handed to the man in white gloves at the kilns | Ilina's book; hatch; load sheet in Kalian's pocket; Deren; gloves-note recall unless the note was found |
| b3_accounts | Hears Sevar named and overhears the oats arrangement. Sevar confirms the buyer was with Orven. Sees the signed receipt, gray cloak, and two missing fingers on the left hand. | Ilina’s kinship to Orven; knowledge from B1/B2; destination; ownership of any papers |
| b3a_follow_cart | Leaves unnoticed and follows the oats cart down the side road to the kiln yard | Capture, confiscation, Orven’s written order |
| b3b_rework | Sevar confirms the Healers’ Order, the two visitors with Orven, and the paid flour and oats order; suspects the oats are for more horses | Buyer’s name or destination |
| b3b_release_sevar | Sees Sevar and the buyer speak while checking the sacks | What was said or whether Kalian was exposed |
| b3b_bind_sevar | Hears that the buyer is in a hurry and leaves before Sevar checks the count | The reason for the buyer’s deadline |
| b3b_follow_cart | Reaches the shared kiln yard by following the oats cart | Capture, confiscation, Orven’s written order |
| b3 (legacy) | Name Sevar heard; private discrepancy talk and the envoy's report of six sacks left at the kilns; Orven order left on table; visitor heads to kilns | Ownership of papers; exact verified unloading count; proof that Orven personally signed that order |
| b3a | Hatch jam; named as Kalian of Varden; overheard document swap used in the confrontation; knocked out | Orven seen; gloves note; courtyard view of Orven/Brenor; exact cell location named |
| b3a_kilns | Shared cell scene. Kalian wakes without his sword or pack, sees the kilns and hears that the captors found the commander's letter and know the name he gave at the mill. | Orven's current location; Brenor; white gloves; recovery of gear |
| b3b (legacy) | Linear take of Orven order (`mill_orven_order` once); wait for envoy to leave and Sevar to return; exit by main door → kilns (first gloves appearance) | Gloves note; Ilina; Deren; mill bag; verified unloading count; hatch chase/capture |

These are authoring constraints, not permission to show a checklist of spoilers in the UI. A scene may refer only to what that route reveals. Do not populate all discovery flags from story_bible.

## Pending actions

All current last choices are intent, not completed outcomes. For draft/unwritten targets show an availability message and keep scene and resources unchanged. Leave actual effects empty. Do not set Deren as an active companion, grant the order, resolve an ambush, move to the kilns, consume smoke, or abandon the rope solely by clicking a pending choice.

When an outcome is later written, its effects must run once at a clear commit point and survive save/resume. Retrying a click, re-rendering or resizing must not duplicate them.

Choices that require an item are always visible and use the same action label in both states. The label describes the action and leaves uncertain outcomes open. If the inventory has fewer than the required quantity, disable the choice and show a lock icon and the item requirement below the label. The reader and pagination use the same presentation rules.
## Пещите: планирани разклонения

За текста и границите на вариантите виж [двата избора при пещите](scenes/Pri_peshtite_Dva_izbora.md).

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| kilns_low_building | Follows the convoy from above the road. | What arrives at the kilns, the trail marker, fate of Orven |
| kilns_watch | Sees a sealed stone coffin loaded onto the boat and a carved marker beside the riverside trail. Recognizes the mark only with a prior clue. | The contents, who opened the chamber, the relic, who Vael is |
| kilns_boat / kilns_path (shared ramp scene) | Sees Orven learn of the deception and die. Hears the name Vael without learning who he is. Sees the man with missing fingers board and depart. | Who ordered the killing, why, and what the cargo is for |
