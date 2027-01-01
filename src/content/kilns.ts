import type { GameState } from "@/engine/types";
import { BRENOR_DEPARTURE_PARAGRAPHS, V2B_CAPTIVE_KILNS_PARAGRAPHS } from "./v2b";

export const KILNS_SCENE_ID = "kilns";
export const KILNS_CHOICE_SCENE_ID = "kilns_choice";

export const KILNS_TEXT = {
  river: "Зад навеса тече река. От двора до брега се спуска широка дървена рампа. Двама мъже пренасят фенери и въжета към привързаната товарна лодка.",
  opening: "Орвен говори с един от каруцарите край двора.",
  openingAfterCart: "Орвен говори с друг каруцар край двора.",
  firstOrvenFromHut: "Познатият глас те кара да застинеш. Знаеше какво е разказал вестоносецът за Орвен. И все пак не очакваше да завариш капитана тук, да говори с каруцаря така спокойно, сякаш това е поредната доставка.",
  appearFirst: "От навеса излиза мъж с бели ръкавици и се обръща към Орвен.",
  appearDeren:
    "От навеса излиза мъж с бели ръкавици. Спомняш си какво ти разказа Дерен за него. Мъжът се обръща към Орвен.",
  postEscapeWarning: [
    "— Готова ли е лодката?",
    "— Един човек се измъкна от поста — казва Орвен. — Ако стигне до Варден, ще доведе помощ. Трябва да побързаме.",
    "Мъжът с ръкавиците поглежда към брега.",
  ],
  order: "— Провери лодката. Искам да е готова.",
  nod: "Орвен кимва на каруцаря.",
  afterNod: BRENOR_DEPARTURE_PARAGRAPHS,
  courtyard: [
    "Орвен говори с един от каруцарите край двора.",
    "— Провери лодката. Искам да е готова.",
    "Орвен кимва на каруцаря.",
    ...BRENOR_DEPARTURE_PARAGRAPHS,
  ],
  decisionSetup: [
    "Мъжът с ръкавиците махва на двамата с фенерите.",
    "— Товарът идва утре. Тежък е. Укрепете рампата.",
    "Още можеш да настигнеш каруците. Само че и когато спрат, Бренор пак ще е зад решетките, а ти пак ще си сам.",
    "Мъжът с ръкавиците можеше да тръгне с пленниците. Вместо това остава да чака товар, за който трябва да укрепят рампата.",
  ],
  noMessenger: "Трябваше да пратиш вест до Варден, но няма по кого. Остава ти да се надяваш, че отрядът вече е тръгнал.",
  derenOnHorse: "Трябваше да пратиш вест до Варден. Дерен е на коня ти, но с този крак няма да стигне скоро. Остава ти да се надяваш, че отрядът вече е тръгнал.",
  tarenCarriesWord: "Поне Тарен носи вест към Варден.",
  derenPromise: "Обеща на Дерен да се върнеш за него. Още не знаеш къде го държат.",
  boundSevar: [
    "Малко преди пещите чуваш копита зад себе си и свиваш с коня между дърветата. По пътя препуска един от работниците от мелницата. Връзваш коня и продължаваш пеша. Когато стигаш до купчината дърва в края на двора, работникът вече говори с мъжа без два пръста.",
    "— Намерихме Севар вързан. Някакъв го разпитвал за теб.",
    "Мъжът без два пръста поглежда към пътя.",
    "— Двама да огледат край дърветата.",
    "Лягаш по корем. Пазачите минават толкова близо, че виждаш калта по ботушите им. Чакаш, докато фенерът им се отдалечи, и чак тогава се надигаш.",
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


export const KILNS_CHOICE_LABELS = [
  "Ще последваш конвоя, за да не изгубиш Бренор.",
  "Ще останеш при пещите, за да разбереш какъв е товарът.",
] as const;

export function isA1KilnArrival(state: GameState): boolean {
  return ["a1a", "a1b", "a1c"].some((id) => state.visited.includes(id));
}

export function hasHeardDerenGlovesStory(state: GameState): boolean {
  return ["a1", "a2_slit"].some((id) => state.visited.includes(id));
}

export function kilnsAppearance(state: GameState): string {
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
  if (state.visited.includes("b3b_bind_sevar")) return [...KILNS_TEXT.boundSevar];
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
  const glovesArrival = kilnsAppearance(state);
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

/** The yard, up to the order for the ramp. */
export function kilnsParagraphs(state: GameState): string[] {
  const order = KILNS_TEXT.decisionSetup.slice(0, 2);
  if (state.visited.includes("c2b_escape")) {
    return [...V2B_CAPTIVE_KILNS_PARAGRAPHS, ...order];
  }
  return [
    ...kilnApproach(state),
    KILNS_TEXT.river,
    ...kilnsCourtyard(state),
    ...order,
  ];
}

/** After the guard: the carts are about to leave and Kalian decides. */
export function kilnsChoiceParagraphs(state: GameState): string[] {
  return [
    ...KILNS_TEXT.decisionSetup.slice(2),
    state.visited.includes("c1a")
      ? KILNS_TEXT.tarenCarriesWord
      : isA1KilnArrival(state) && !state.flags.includes("deren_dead") ? KILNS_TEXT.derenOnHorse : KILNS_TEXT.noMessenger,
    ...(state.visited.includes("a2_slit") ? [KILNS_TEXT.derenPromise] : []),
    KILNS_TEXT.how,
  ];
}

export function kilnsExtraParagraphs(state: GameState): string[] {
  return kilnsParagraphs(state);
}
