const illustrations: Record<string, { plateId: string; src: string; alt: string }> = {
  prologue_equipment: {
    plateId: "prologue_equipment:map-plate",
    src: "/images/kalian-varden-map.png",
    alt: "Калиан разглежда картата до коня си край портата на Варден.",
  },
  c_arrival: {
    plateId: "c_arrival:drain-plate",
    src: "/images/northern-outpost-drain.png",
    alt: "Оттокът под Северния пост с нисък отвор вляво и стъпала към затворена врата вдясно.",
  },
  c3: {
    plateId: "c3:orven-keys-plate",
    src: "/images/Golden%20ivy-framed%20timber%20landing.png",
    alt: "Орвен и пазач с връзка ключове стоят на дървената площадка над фугата.",
  },
};

export function decisionIllustration(sceneId: string) {
  return Object.hasOwn(illustrations, sceneId) ? illustrations[sceneId] : undefined;
}
