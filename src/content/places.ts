import type { PlaceId } from "@/audio/manifest";
import { isMemory } from "./film";
import { RAIN } from "./filmEffects";

/**
 * What is heard under the music, by painting. Only where the place itself is loud: water, rain, trees, fire,
 * a cellar. Rooms, yards, faces close by and tales told by others stay silent.
 */
const PLACES: readonly [RegExp, PlaceId][] = [
  [/^s1-(wet-|mill-tarp|b3b-yard|b3-(rain|empty|visitor|leaves))/, "rain"],

  [/^s1-(a3b-|ride-river)/, "river"],
  [/^s3-(arr-(grate|ledge|tunnel)|drain-carry|c1a-(defeat-water|grate|pier|two|willow)|c1c-(grate|two-come|reach|merik-dies|dead|pier|willows)|c2b-(through|run))/, "river"],
  [/^s4-(boat|bank)-/, "river"],
  [/^s6-(edge|fall|keep|tarp|caught|tied|bound|cof|seal|braced|water|malek|over|amb|shore|board|ashore|ditch|bank|death)-/, "river"],
  [/^s6-(willow-hide|bad-knife|rush-(wade|mist|beech)|meet-lantern|wait-(fog|rise)|pace-)|^pla-river/, "river"],

  [/^s3-c1a-kilns|^s4-kilns-(edge|first|wheel|ferns|twocarts|prisoner|carter)|^s4-watch-(emptying|boat|gust|ash|ember)|^s6-burn-|^s8-redr-fire/, "fire"],

  [/^s3-(c3a-(glimmer|hollow-night)|c2a-lantern)|^s4-convoy-|^s5-(high-lantern|talk-|alone-|partial-|rescue-|rear-)|^s6-(camp-|talk-|rest-deren|rush-strap|plan-(dark|bread|warn))|^s7-road-(fold-(alone|dusk)|dawn-hand|wall-night)/, "night"],

  [/^s1-(hut-(lantern|ruts)|a1-(slope|horse|guide|mount)|a1a-(bend|hidden|attack|cloth|bandage)|a1b-root|a2s-(roots|path|oldpath)|a2l-(loaded|fork|dusk)|a3-(two|leave|follow|fork|valley)|ride-(steep|turn))/, "forest"],
  [/^(road-|out-cross|esc-stumps|con-mud|up-cart)|^s3-(road-|cross-dusk|c1a-(ask|decoy|log|defeat-log|fallen|horse|leave|riders)|c1c-(hollow|fork)|esc-(thicket|cloak|search|orven)|c3b-(thicket|rider)|c2a-(intercept|paper|tied|mounted)|c2b-(tree|vial|cart-road)|coffin-(follow|hit))/, "forest"],
  [/^s4-(road-|ride-|late-|leave-fork)|^s5-(high-(cup|roots|bread|stream|halt)|low-|rest-|marten-|assault|eve-|fork-)|^s6-(plan-(point|ridge|scouts)|rush-(steep|bush))|^s7-road-(riders|marten-rocks|fern|post|sentries-road|gate-forest|bend)/, "forest"],

  [/^s3-(c1-(listen|gap|cellar|merik|taren|ladder|boards)|arr-(boots|shadow)|c3-|dig-|cell-|c3a-(down|prop|slab|seam))|^s5-cell-|^s7-(side-corridor|record-(chest|order|fist|knee|back)|seal-passage)|^s8-(end-brenor-cell)/, "cellar"],
];

export function placeOf(picture: string | undefined): PlaceId | null {
  if (!picture || isMemory(picture)) return null;
  if (RAIN.has(picture)) return "rain";
  return PLACES.find(([names]) => names.test(picture))?.[1] ?? null;
}
