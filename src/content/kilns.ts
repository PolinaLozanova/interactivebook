import type { GameState } from "@/engine/types";
import { derenAccompanies } from "./upper_road";
import { V2B_CAPTIVE_KILNS_PARAGRAPHS } from "./v2b";

export const KILNS_SCENE_ID = "kilns";

export const KILNS_TEXT = {
  river: "Зад навеса тече река. От двора до брега се спуска широка дървена рампа. Двама мъже пренасят фенери и въжета към привързаната товарна лодка.",
  opening: "Орвен говори с каруцаря край двора.",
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
  order: "— Провери лодката. Искам да е готова — казва мъжът с ръкавиците на Орвен.",
  nod: "Орвен кимва на каруцаря.",
  afterNod: [
    "В същия миг на прага се появява Бренор. Подпира се на бастуна си и сам слиза по двете стъпала.",
    "— Бренор, ела — казва мъжът с ръкавиците.",
    "Бренор спира.",
    "— Уговорката беше първо да видя хората си.",
    "Мъжът с ръкавиците го гледа за миг. После се обръща към Орвен.",
    "— Отвори му.",
    "Орвен изважда ключ и тръгва към ниската постройка до пещите. Бренор го следва.",
  ],
  courtyard: [
    "Орвен говори с каруцаря край двора.",
    "— Провери лодката. Искам да е готова — казва мъжът с ръкавиците на Орвен.",
    "Орвен кимва на каруцаря.",
    "В същия миг на прага се появява Бренор. Подпира се на бастуна си и сам слиза по двете стъпала.",
    "— Бренор, ела — казва мъжът с ръкавиците.",
    "Бренор спира.",
    "— Уговорката беше първо да видя хората си.",
    "Мъжът с ръкавиците го гледа за миг. После се обръща към Орвен.",
    "— Отвори му.",
    "Орвен изважда ключ и тръгва към ниската постройка до пещите. Бренор го следва.",
  ],
  derenCourtyard: [
    "Дерен се навежда към теб.",
    "— Тоя с ръкавиците ме разпитваше за баща ми. Ако тръгнеш след Бренор, ще остана тук да гледам двора. Ще ти кажа какво съм видял, като се върнеш.",
  ],
  letter: [
    "Спомняш си указанието за брашното. Задната врата на навеса е откъм склона, по който те доведе Дерен.",
  ],
  how: "Как ще постъпиш?",
  a1: [
    "Между дърветата се показва първата въглищарска пещ, ниска и почерняла около отвора. От другата ѝ страна има навес. Под стряхата са наредени дърва, а пред тях пътят се разширява в открит двор.",
    "До навеса стои каруца със задно колело, подпряно на камък. Спираш зад дървата. Оттам виждаш навеса и ниската постройка до пещите.",
  ],
  a1Deren: [
    "Дерен прикляква до теб и посочва задното колело.",
    "— Виж светлото дърво в средата. Аз го смених. С тази тръгна мъжът с дъбовите листа.",
  ],
  a2aRescue: [
    "Между дърветата се показва дворът на пещите. Дерен те спира с ръка и посочва каруцата до навеса.",
    "— Виж задното колело. Дървото в средата е по-светло. Аз го смених, преди да ме заключат.",
    "— С тази ли тръгна мъжът със скъсания маншет?",
    "— С тази. Видях го да се качва.",
    "Приклякате зад дървата в края на двора. Оттук виждаш и ниската постройка до пещите.",
  ],
  a2b: [
    "Спирате в края на гората. Оттук виждаш каруцата до навеса и камъка, подложен под задното ѝ колело.",
    "Дерен посочва ивицата дървета покрай склона.",
    "— Дръж се между дърветата. Ще излезеш точно зад навеса.",
    "— Ще се справиш ли сам по обратния път?",
    "— Ще вървя бавно. Като се прибера, ще си превържа крака.",
    "Благодариш му и го изчакваш да се скрие между дърветата. Прибираш листа под плаща си и тръгваш покрай склона. През пролуката между навеса и купчината дърва виждаш двора и ниската постройка до пещите. Спираш в прикритието на дърветата.",
  ],
  a2Track: [
    "Каруцата с пленника спира до другата, край навеса. Придружителят подхваща мъжа под мишницата и му помага да слезе.",
    "— Къде го водиш? — пита каруцарят.",
    "— При другите. Вземи фенера.",
    "Каруцарят подава фенера. Придружителят отвежда мъжа зад навеса, а каруцарят остава при конете. Приклякваш зад купчината дърва в края на двора. Оттук виждаш каруците и ниската постройка до пещите.",
  ],
} as const;

export const KILNS_CHOICE_LABELS = [
  "Приближаваш се до ниската постройка, за да потърсиш момент да заговориш Бренор насаме.",
  "Оставаш в укритието и наблюдаваш двора, за да чуеш какво ще нареди мъжът с белите ръкавици.",
] as const;

export function isA1KilnArrival(state: GameState): boolean {
  return ["a1a", "a1b", "a1c"].some((id) => state.visited.includes(id));
}

export function hasKilnLetterClue(state: GameState): boolean {
  return state.flags.includes("rear_door_hint");
}

export function hasHeardDerenGlovesStory(state: GameState): boolean {
  return ["a1", "a2a", "a2b"].some((id) => state.visited.includes(id));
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
    return [
      ...KILNS_TEXT.a1,
      ...(derenAccompanies(state) ? KILNS_TEXT.a1Deren : []),
    ];
  }
  if (state.visited.includes("a2b")) return [...KILNS_TEXT.a2b];
  if (state.visited.includes("a2_track")) return [...KILNS_TEXT.a2Track];
  if (state.visited.includes("a2a")) return [...KILNS_TEXT.a2aRescue];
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
  const infirmaryReportDelivered = state.visited.includes("c2a_foot");
  const orvenKnowsVardenWasWarned = state.visited.includes("c3b_escape");
  const orvenKnowsAboutEscape = ["c1a", "c1b_escape", "c1c_escape", "c3a_follow"]
    .some((id) => state.visited.includes(id));
  return [
    ...(["c1b_escape", "c3a_follow", "c3b_escape"].some((id) => state.visited.includes(id)) ? [] : [KILNS_TEXT.opening]),
    kilnsAppearance(state),
    ...(infirmaryReportDelivered
      ? [
          "— Раненият начертал печата за заместника си — казва Орвен. — Мъртъв е, а онзи, който влязъл в лечебницата, избягал с листа.",
          "— Ако стигне до Варден, ще доведе помощ. Трябва да побързаме.",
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
    KILNS_TEXT.river,
    ...kilnsCourtyard(state),
    ...(derenAccompanies(state) ? KILNS_TEXT.derenCourtyard : []),
    ...(hasKilnLetterClue(state) ? KILNS_TEXT.letter : []),
    KILNS_TEXT.how,
  ];
}

export function kilnsExtraParagraphs(state: GameState): string[] {
  return kilnsParagraphs(state);
}
