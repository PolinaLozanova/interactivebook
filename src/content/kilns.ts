import type { GameState } from "@/engine/types";
import { V2B_CAPTIVE_KILNS_PARAGRAPHS } from "./v2b";

export const KILNS_SCENE_ID = "kilns";

export const KILNS_TEXT = {
  river: "Зад навеса тече река. От двора до брега се спуска широка дървена рампа. Двама мъже пренасят фенери и въжета към привързаната товарна лодка.",
  millArrivalAtNight: "Фенерът под стряхата осветява прага на навеса. Отвъд светлината му дворът потъва в тъмнина.",
  millBagHandoff: "Пратеникът от мелницата подава кожената чанта на мъжа с ръкавиците. Той я оставя на пейката до вратата.",
  opening: "Орвен говори с един от каруцарите край двора.",
  openingAfterCart: "Орвен говори с друг каруцар край двора.",
  firstOrvenFromHut: "Познатият глас те кара да застинеш. Знаеше какво е разказал вестоносецът за Орвен. И все пак не очакваше да завариш капитана тук, да говори с каруцаря така спокойно, сякаш това е поредната доставка.",
  appearFirst: "От навеса излиза мъж с бели ръкавици и се обръща към Орвен.",
  appearNote:
    "От навеса излиза мъж с бели ръкавици. Спомняш си бележката, която намери у пратеника. Мъжът се обръща към Орвен.",
  appearDeren:
    "От навеса излиза мъж с бели ръкавици. Спомняш си какво ти разказа Дерен за него. Мъжът се обръща към Орвен.",
  postEscapeWarning: [
    "— Готова ли е лодката?",
    "— Един човек се измъкна от поста — казва Орвен. — Ако стигне до Варден, ще доведе помощ. Трябва да побързаме.",
    "Мъжът с ръкавиците поглежда към брега.",
  ],
  order: "— Провери лодката. Искам да е готова.",
  nod: "Орвен кимва на каруцаря.",
  afterNod: [
    "В същия миг на прага се появява Бренор. Слиза по двете стъпала.",
    "— Бренор, ела — казва мъжът с ръкавиците.",
    "Бренор спира.",
    "— Уговорката беше първо да видя хората си.",
    "Мъжът с ръкавиците го гледа за миг. После се обръща към Орвен.",
    "— Отвори му.",
    "Орвен изважда ключ и тръгва към ниската постройка до пещите. Бренор го следва.",
  ],
  courtyard: [
    "Орвен говори с един от каруцарите край двора.",
    "— Провери лодката. Искам да е готова.",
    "Орвен кимва на каруцаря.",
    "В същия миг на прага се появява Бренор. Слиза по двете стъпала.",
    "— Бренор, ела — казва мъжът с ръкавиците.",
    "Бренор спира.",
    "— Уговорката беше първо да видя хората си.",
    "Мъжът с ръкавиците го гледа за миг. После се обръща към Орвен.",
    "— Отвори му.",
    "Орвен изважда ключ и тръгва към ниската постройка до пещите. Бренор го следва.",
  ],
  how: "Как ще постъпиш?",
  a1: [
    "Между дърветата се показва първата въглищарска пещ, ниска и почерняла около отвора. От другата ѝ страна има навес. Под стряхата са наредени дърва, а пред тях пътят се разширява в открит двор.",
    "До навеса стои каруца със задно колело, подпряно на камък. Спираш зад дървата. Оттам виждаш навеса и една ниска постройка до пещите.",
  ],
  a2Slit: [
    "Пътеката е обрасла и на места изчезва под папратта, но склонът води натам, накъдето ти каза Дерен. Усещаш мириса на въглища, преди да видиш пещите. Пътеката свършва на склона над дълъг навес, а под теб се отваря дворът.",
    "До навеса стоят две каруци. По-близката е разпрегната, а отзад е празна. Дерен не се вижда никъде. Оставаш между дърветата над навеса. Оттук виждаш двора и една ниска постройка до пещите.",
  ],
  a2Listen: [
    "Каруцата спира в двор между почернели пещи, до друга каруца край навеса. Пазачите свалят пленника и го повеждат, хванат под мишниците, покрай навеса към стара каменна работилница. До нея се издига ниска фурна, от която излиза дим. Вратата се затваря след тях.",
    "Каруцарят остава при конете. Приклякваш зад купчина дърва в края на двора. Оттук виждаш каруците и една ниска постройка до пещите.",
  ],
} as const;

export const KILNS_MILL_OPENING = `${KILNS_TEXT.river} ${KILNS_TEXT.millArrivalAtNight}`;

export const KILNS_CHOICE_LABELS = [
  "Приближаваш се до ниската постройка, за да потърсиш момент да заговориш Бренор насаме.",
  "Оставаш в укритието и наблюдаваш двора, за да чуеш какво ще нареди мъжът с белите ръкавици.",
] as const;

export function isA1KilnArrival(state: GameState): boolean {
  return ["a1a", "a1b", "a1c"].some((id) => state.visited.includes(id));
}

export function hasHeardDerenGlovesStory(state: GameState): boolean {
  return ["a1", "a2_slit"].some((id) => state.visited.includes(id));
}

export function kilnsAppearance(state: GameState): string {
  if (state.questItems.includes("mill_envoy_note")) {
    return KILNS_TEXT.appearNote;
  }
  if (hasHeardDerenGlovesStory(state)) {
    return KILNS_TEXT.appearDeren;
  }
  return KILNS_TEXT.appearFirst;
}

function kilnApproach(state: GameState): string[] {
  if (isA1KilnArrival(state)) {
    return [...KILNS_TEXT.a1];
  }
  if (state.visited.includes("a2_slit")) return [...KILNS_TEXT.a2Slit];
  if (state.visited.includes("a2_listen")) return [...KILNS_TEXT.a2Listen];
  return [];
}

function kilnsCourtyard(state: GameState): string[] {
  if (state.visited.includes("c2a_horse")) {
    return [
      "Орвен говори с каруцаря край двора. Когато от навеса излиза мъж с бели ръкавици, капитанът млъква и поглежда към пътя.",
      "— Още няма вест от поста.",
      "— Провери лодката. Искам да е готова — отвръща мъжът с ръкавиците.",
      "Капитанът кимва на каруцаря.",
      ...KILNS_TEXT.afterNod,
    ];
  }
  const glovesAppearance = kilnsAppearance(state);
  const waitedAtMill = state.decisions.some(({ sceneId, choiceId }) =>
    sceneId === "b2b" && choiceId === "b2b_wait");
  const glovesArrival = waitedAtMill
    ? `${glovesAppearance} ${KILNS_TEXT.millBagHandoff}`
    : glovesAppearance;
  const infirmaryReportDelivered = state.visited.includes("c2a_foot");
  const orvenKnowsVardenWasWarned = state.visited.includes("c3b_escape");
  const orvenKnowsAboutEscape = ["c1a", "c1b_escape", "c1c_escape", "c3a_follow"]
    .some((id) => state.visited.includes(id));
  return [
    ...(["c1b_escape", "c3a_follow", "c3b_escape"].some((id) => state.visited.includes(id))
      ? []
      : [state.visited.includes("a2_listen") ? KILNS_TEXT.openingAfterCart : KILNS_TEXT.opening]),
    ...(["a1", "a2", "a3"].some((id) => state.visited.includes(id))
      ? [KILNS_TEXT.firstOrvenFromHut]
      : []),
    glovesArrival,
    ...(infirmaryReportDelivered
      ? [
          "— Раненият начертал печата за заместника си — казва Орвен. — Мъртъв е, а онзи, който влязъл в лечебницата, избягал с листа. Ако стигне до Варден, ще доведе помощ. Трябва да побързаме.",
        ]
      : []),
    ...(orvenKnowsVardenWasWarned
      ? [
          "— Варден вече знае за нападението — казва Орвен. — Пратиха човек да провери поста. Измъкна се. Трябва да побързаме.",
        ]
      : orvenKnowsAboutEscape ? KILNS_TEXT.postEscapeWarning : []),
    KILNS_TEXT.order,
    KILNS_TEXT.nod,
    ...KILNS_TEXT.afterNod,
  ];
}

export function kilnsParagraphs(state: GameState): string[] {
  if (state.visited.includes("c2b_escape")) {
    return [...V2B_CAPTIVE_KILNS_PARAGRAPHS, KILNS_TEXT.how];
  }
  return [
    ...kilnApproach(state),
    state.visited.includes("b_arrival") &&
        !["b1b_follow_cart", "b2a_follow_cart", "b3a_follow_cart", "b3b_follow_cart"].some((id) => state.visited.includes(id))
      ? KILNS_MILL_OPENING
      : KILNS_TEXT.river,
    ...kilnsCourtyard(state),
    KILNS_TEXT.how,
  ];
}

export function kilnsExtraParagraphs(state: GameState): string[] {
  return kilnsParagraphs(state);
}
