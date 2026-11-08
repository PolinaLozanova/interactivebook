export const A1A = {
  guardHp: 8,
  guardSkill: 4,
  kalianDamage: 4,
  guardDamage: 3,
  herbalHeal: 6,
  foodHeal: 4,
} as const;

export type A1aBranch = "ditch" | "woodpile";
export type A1aGuardId = "g1" | "g2";
export type DerenStatus = "original" | "new_injury" | "dead";
export type EncounterPhase = "combat" | "victory" | "defeat";

export const A1A_TEXT = {
  ditchIntro:
    "Първият пазач скача след теб. Вторият тича по ръба, за да ви пресече. Дерен се притиска към калния бряг и изчаква ботушът му да се появи над него.",
  ditchHold:
    "Дерен дръпва пазача за глезена. Мъжът пада на дъното на рова, а Дерен го притиска към брега. Имаш време да се справиш с първия.",
  ditchHoldAfter:
    "Помагаш на Дерен да се измъкне, докато вторият още се опитва да се изправи.",
  ditchWound:
    "Пазачът се хлъзва, но се задържа на ръба. Замахва надолу и острието разсича ръкава на Дерен. Дерен се свива до брега. Пазачът прескача покрай него и се включва от втория рунд.",
  ditchWoundAfter: "Можеш да помогнеш на ранения.",
  ditchDeath:
    "Дерен събаря пазача. Докато пада, мъжът забива острието под ребрата му. Дерен отпуска хватката си и остава неподвижен. Вторият пазач се включва от втория рунд.",
  ditchDeathAfter: "Калиан проверява Дерен и установява, че е загинал.",
  woodpileIntro:
    "Притискаш Дерен към брега на рова. Той прибира ранения си крак под себе си и заляга.",
  woodpileFight:
    "Излизаш от прикритието. Първият пазач вижда меча ти и се хвърля към теб. Откъм другия ъгъл на хижата долитат стъпките на втория.",
  woodpileAfter: "Намираш Дерен жив в рова.",
  shelterLive:
    "Той те насочва към място, където склонът закрива хижата. Помагаш му да стигне дотам и спираш да провериш раните ви.",
  shelterCloth:
    "Помагаш му да стигне до укритието, където да притисне раната с плат. Той остава ранен и ще се движи с твоя помощ.",
  shelterTreated: "Превързваш новата рана на Дерен.",
  shelterDead:
    "Оставаш до него колкото да се увериш, че не диша. После се изтегляш от хижата. Помниш какво ти каза за каруцата и горния път. Можеш да продължиш към пещите сам. Губиш Дерен като водач и възможността той лично да ти разкаже за човека с белите ръкавици.",
  defeat: "Калиан пада. Опитът приключва.",
} as const;

export function a1aBranchFromChoice(choiceId: string): A1aBranch | null {
  if (choiceId === "a1a_ditch") return "ditch";
  if (choiceId === "a1a_woodpile") return "woodpile";
  return null;
}

export function classifyDerenRoll(roll: number): DerenStatus {
  if (roll <= 1) return "dead";
  if (roll <= 3) return "new_injury";
  return "original";
}
