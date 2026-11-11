import type { GameState } from "@/engine/types";

export const UPPER_ROAD_TEXT = {
  opening: [
    "Пътеката от хижата се вие между дърветата. В ниското калта още пази коловозите, но щом започва изкачването, пръстта отстъпва пред камъка. За известно време единствената следа е светла драскотина по ръба на една плоча, където желязото на колелото е закачило скалата.",
    "След близо половин час стигаш до разклон. Широкият път се спуска към реката. Другият се губи зад завой по склона.",
  ],
  withDeren: [
    "Дерен сяда на един камък и отпуска ранения си крак.",
    "— Дай ми миг.",
    "Изчакваш до него. Отдолу се чува реката.",
    "— Широкият води до брода — казва той, когато се изправя. — За пещите се държим високо. След завоя ще видиш къде са секли дървата.",
  ],
  alone: [
    "Спускаш се няколко крачки по широкия път. Между дърветата виждаш реката и плитчината, където минава бродът. По пътя надолу не виждаш пресни коловози. Връщаш се до разклона. Край тесния път един корен е ожулен до бяло. Малко по-нагоре коловозите отново се появяват.",
  ],
  arrival: [
    "Отвъд завоя гората оредява. Между пъновете са натрупани клони, а пътят е достатъчно широк за каруца. Изкачването продължава още дълго. Когато склонът най-сетне полягва, усещаш мириса на въглища.",
  ],
} as const;

export const UPPER_ROAD_SCENE_ID = "upper_road";

export function derenAccompanies(state: GameState): boolean {
  if (state.flags.includes("deren_dead")) return false;
  if (state.encounter?.derenStatus === "dead") return false;
  if (state.flags.includes("deren_departed")) return false;
  if (state.flags.includes("deren_prisoner")) return false;
  if (state.flags.includes("deren_rescued")) return true;
  return (
    state.visited.includes("a1a") ||
    state.visited.includes("a1b") ||
    state.visited.includes("a1c")
  );
}

export function upperRoadExtraParagraphs(state: GameState): string[] {
  const fork = derenAccompanies(state)
    ? [...UPPER_ROAD_TEXT.withDeren]
    : [...UPPER_ROAD_TEXT.alone];
  return [...fork, ...UPPER_ROAD_TEXT.arrival];
}
