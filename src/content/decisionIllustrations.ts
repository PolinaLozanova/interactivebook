export type DecisionIllustration = {
  plateId: string;
  src: string;
  alt: string;
  /** Fraction cropped from each edge to remove a legacy, baked-in frame. */
  legacyFrameInset?: number;
  /** Alternate art, only for a delayed plate after the recorded decision. */
  delayedChoices?: Record<string, Omit<DecisionIllustration, "plateId" | "delayedChoices">>;
};

const illustrations: Record<string, DecisionIllustration> = {
  prologue_equipment: {
    plateId: "prologue_equipment:map-plate",
    src: "/images/kalian-varden-map.png",
    legacyFrameInset: 0.063,
    alt: "Калиан разглежда картата до коня си край портата на Варден.",
  },
  a_arrival: {
    plateId: "a_arrival:hut-plate",
    src: "/images/hut-arrival.webp",
    alt: "Малката дървена хижа в падината и светлината на фенер сред боровете.",
  },
  a1: {
    plateId: "a1:cellar-plate",
    src: "/images/hut-cellar-deren.webp",
    alt: "Раненият мъж до бъчвата поглежда тесния отвор между гредите на избата.",
  },
  a1a: {
    plateId: "a1a:smoke-plate",
    src: "/images/hut-smoke-escape.webp",
    alt: "Калиан подпира ранения Дерен в плиткия ров край задната стена на задимената хижа.",
  },
  a1b: {
    plateId: "a1b:stairs-plate",
    src: "/images/hut-cellar-stairs.webp",
    alt: "Светлина пада по тъмните стъпала на избата, откъдето се подава върхът на ботуш.",
  },
  a1c: {
    plateId: "a1c:workroom-plate",
    src: "/images/hut-workroom.webp",
    alt: "Работната маса с желязната пила до открехнатия прозорец на хижата.",
  },
  a2: {
    plateId: "a2:watch-plate",
    src: "/images/hut-cart-watch.webp",
    alt: "Пазачът с арбалета се обръща към каруцата, която се мярва между дърветата.",
  },
  a3: {
    plateId: "a3:fork-plate",
    src: "/images/hut-road-fork.webp",
    alt: "Каменният път се разделя към склона и плитчината на реката.",
  },
  b_arrival: {
    plateId: "b_arrival:mill-plate",
    src: "/images/mill-arrival.webp",
    alt: "Старата воденица, двама работници край склада и жена с кошница дърва до мостчето.",
  },
  b1_ilina: {
    plateId: "b1_ilina:conversation-plate",
    src: "/images/mill-ilina.webp",
    alt: "Илина седи до масата в къщата, а кошницата с дърва е до вратата.",
  },
  b2_sevar: {
    plateId: "b2_sevar:conversation-plate",
    src: "/images/mill-sevar.webp",
    alt: "Севар в стаята за сметките със сгънат лист и отворена книга.",
  },
  b3_accounts: {
    plateId: "b3_accounts:visitor-plate",
    src: "/images/mill-hidden-visitor.webp",
    alt: "През пролуката до шкафа Калиан вижда Севар и посетителя с мокрия сив плащ.",
  },
  b3b_rework: {
    plateId: "b3b_rework:confrontation-plate",
    src: "/images/mill-sevar-confrontation.webp",
    alt: "Калиан е до масата с ножа за хартия, а Севар тревожно поглежда към вратата.",
  },
  c_arrival: {
    plateId: "c_arrival:drain-plate",
    src: "/images/northern-outpost-drain.png",
    legacyFrameInset: 0.05,
    alt: "Оттокът под Северния пост с нисък отвор вляво и стъпала към затворена врата вдясно.",
  },
  c1: {
    plateId: "c1:survivors-plate",
    src: "/images/outpost-cellar-survivors.webp",
    alt: "Тарен и раненият Мерик се укриват в долната изба под затворения капак.",
  },
  c1a: {
    plateId: "c1a:escape-plate",
    src: "/images/outpost-drain-escape.webp",
    alt: "Тарен подпира Мерик на каменната площадка, докато Калиан притваря вратата към избата.",
  },
  c2: {
    plateId: "c2:courtyard-plate",
    src: "/images/outpost-storehouse-yard.webp",
    alt: "От прага на склада се виждат каруцата, навесът с цепеници и жената с леген пред лечебницата.",
  },
  c2a_escape: {
    plateId: "c2a_escape:messenger-plate",
    src: "/images/outpost-bridge-messenger.webp",
    alt: "Пратеникът на коня си край каменния мост пред Северния пост.",
  },
  c2b: {
    plateId: "c2b:healer-plate",
    src: "/images/outpost-healer-trough.webp",
    alt: "Лечителката при коритото зад цепениците, а в далечината пазачът е обърнат с гръб.",
  },
  c3: {
    plateId: "c3:orven-keys-plate",
    src: "/images/Golden%20ivy-framed%20timber%20landing.png",
    legacyFrameInset: 0.06,
    alt: "Орвен и пазач с връзка ключове стоят на дървената площадка над фугата.",
  },
  c3a: {
    plateId: "c3a:orven-horse-plate",
    src: "/images/outpost-orven-horse.webp",
    alt: "Орвен е на коня си край портата, докато пазачите се разпръсват към гората.",
  },
  a3b_kilns: {
    plateId: "a3b_kilns:cell-plate",
    src: "/images/kilns-cell.webp",
    alt: "През процепите на дървената врата се вижда краят на двора и ниските въглищарски пещи.",
  },
  b1a_cell: {
    plateId: "b1a_cell:cell-plate",
    src: "/images/kilns-cell.webp",
    alt: "През процепите на дървената врата се вижда краят на двора и ниските въглищарски пещи.",
  },
  b2b_cell: {
    plateId: "b2b_cell:cell-plate",
    src: "/images/kilns-cell.webp",
    alt: "През процепите на дървената врата се вижда краят на двора и ниските въглищарски пещи.",
  },
  c2c_cell: {
    plateId: "c2c_cell:cell-plate",
    src: "/images/kilns-cell.webp",
    alt: "През процепите на дървената врата се вижда краят на двора и ниските въглищарски пещи.",
  },
  kilns: {
    plateId: "kilns:brenor-departure-plate",
    src: "/images/kilns-brenor-departure.webp",
    alt: "Бренор край решетъчните каруци, а до дървената рампа чака товарната лодка.",
  },
  kilns_low_building: {
    plateId: "kilns_low_building:night-convoy-plate",
    src: "/images/land-night-convoy.webp",
    alt: "Пазачът осветява с фенера лицето на Бренор зад решетките на първата каруца в нощния коловоз.",
  },
  land_kit: {
    plateId: "land_kit:herbal-bundle-plate",
    src: "/images/land-herbal-bundle.webp",
    alt: "Лененото вързопче лежи в калта до каруцата със счупена спица, докато пазачите гледат колелото.",
  },
  land_care: {
    plateId: "land_care:scraped-knuckle-plate",
    src: "/images/land-scraped-knuckle.webp",
    alt: "Калиан седи зад камъка и оглежда ожуленото кокалче на ръката си.",
  },
  land_marten: {
    plateId: "land_marten:commander-plate",
    src: "/images/land-marten-arrival.webp",
    alt: "Началникът е слязъл от коня си, а конниците от Варден са на билото над отдалечаващите се каруци.",
  },
  land_assault: {
    plateId: "land_assault:last-stop-plate",
    src: "/images/land-last-stop.webp",
    alt: "Двете решетъчни каруци са край плитката вада, а двама пазачи дремят на предната седалка.",
  },
  brenor_talk: {
    plateId: "brenor_talk:conversation-plate",
    src: "/images/land-brenor-talk.webp",
    alt: "Бренор е облегнат на дървото в долчинката, а Калиан седи до него.",
  },
  land_fork: {
    plateId: "land_fork:route-plate",
    src: "/images/land-seat-fork.webp",
    alt: "Началникът показва пътя в долината, а Бренор проверява превръзката на ръката си.",
  },
  path_edge: {
    plateId: "path_edge:ledge-plate",
    src: "/images/river-rock-ledge.webp",
    alt: "Под пътеката над реката се вижда тесният каменен ръб с прясно отчупено място.",
  },
  boat_day: {
    plateId: "boat_day:concealment-plate",
    src: "/images/river-boat-concealment.webp",
    alt: "През пролуката под платнището се виждат дъските на кърмата и ботушът на гребеца до въжето.",
  },
  boat_held: {
    plateId: "boat_held:stern-plate",
    src: "/images/river-boat-rope-bag.webp",
    alt: "Навитото кърмово въже и затворената кожена торба до перилото на лодката.",
  },
  boat_open: {
    plateId: "boat_open:stern-plate",
    src: "/images/river-boat-rope-bag.webp",
    alt: "Навитото кърмово въже и затворената кожена торба до перилото на лодката.",
  },
  boat_ambush: {
    plateId: "boat_ambush:assault-plate",
    src: "/images/river-boat-ambush.webp",
    alt: "Сержантът се качва на лодката, а хората около затворения ковчег се готвят да го защитят.",
  },
  path_pace: {
    plateId: "path_pace:river-path-plate",
    src: "/images/river-bank-trail.webp",
    alt: "Пътеката с камъните с три резки следва реката, по която се отдалечава товарната лодка.",
  },
  path_ring: {
    plateId: "path_ring:ash-ring-plate",
    src: "/images/river-ring-ashes.webp",
    alt: "Малка метална халка със сплескан ръб лежи в пепелта на заритото огнище.",
  },
  path_meet: {
    plateId: "path_meet:patrol-plate",
    src: "/images/river-path-patrol.webp",
    alt: "Шестима души излизат от храстите покрай реката, а сержантът поглежда към отдалечаващата се лодка.",
  },
  path_meet_ring: {
    plateId: "path_meet_ring:ring-return-plate",
    src: "/images/river-ring-return.webp",
    alt: "Войникът държи намерената халка до скъсаната закопчалка на плаща си.",
  },
  path_plan: {
    plateId: "path_plan:plan-plate",
    src: "/images/river-ambush-map.webp",
    alt: "Сержантът чертае завоя на реката и отбелязва двете места в пръстта.",
  },
  path_plan_early: {
    plateId: "path_plan_early:plan-plate",
    src: "/images/river-ambush-map.webp",
    alt: "Сержантът чертае завоя на реката и отбелязва двете места в пръстта.",
  },
  path_ambush: {
    plateId: "path_ambush:bank-ambush-plate",
    src: "/images/river-bank-ambush.webp",
    alt: "Хората на сержанта задържат товарната лодка с въжетата в утринната мъгла.",
  },
  path_water: {
    plateId: "path_water:water-plate",
    src: "/images/river-water-choice.webp",
    alt: "От водата се виждат лодката и протегнатата ръка на сержанта откъм брега.",
  },
  kilns_watch: {
    plateId: "kilns_watch:coffin-loading-plate",
    src: "/images/kilns-coffin-loading.webp",
    alt: "Шестима мъже пренасят каменния ковчег по дървената рампа към товарната лодка.",
  },
  kilns_deren: {
    plateId: "kilns_deren:workshop-lock-plate",
    src: "/images/kilns-workshop-lock.webp",
    alt: "Катинарът на вратата на каменната работилница и ключовете на пирона до нея.",
  },
  deren_quiet: {
    plateId: "deren_quiet:marked-stone-plate",
    src: "/images/kilns-deren-marked-stone.webp",
    alt: "Дерен прокарва палец по двете черти и третата, която ги пресича, върху камъка до пътеката.",
  },
  cell_yard: {
    plateId: "cell_yard:boat-stern-plate",
    src: "/images/kilns-boat-stern.webp",
    alt: "Голямата товарна лодка с чували на кърмата до пътеката край реката.",
  },
  cell_question: {
    plateId: "cell_question:interrogation-plate",
    src: "/images/kilns-interrogation.webp",
    alt: "Орвен разпитва Калиан, а Малек стои до вратата на килията.",
  },
  cell_murder: {
    plateId: "cell_murder:orven-fall-plate",
    src: "/images/kilns-orven-fall.webp",
    alt: "Орвен е паднал до открехнатата врата, а Малек се навежда над него.",
  },
  cell_gear: {
    plateId: "cell_gear:recovered-gear-plate",
    src: "/images/kilns-recovered-gear.webp",
    alt: "Мечът и раницата на Калиан върху сандъка в страничната стая.",
  },
  cell_leave: {
    plateId: "cell_leave:empty-yard-plate",
    src: "/images/kilns-empty-yard.webp",
    alt: "Пустият двор при пещите, останалата без лодка рампа и коловозите към гората.",
  },
  cell_foot_choice: {
    plateId: "cell_foot_choice:tracks-plate",
    src: "/images/kilns-two-trails.webp",
    alt: "Коловозите на конвоя поемат към гората, а тясната пътека следва реката.",
  },
  seat_entry: {
    plateId: "seat_entry:seal-work-plate",
    src: "/images/seat-seal-work.webp",
    alt: "Двама мъже режат запечатката по фугата на ковчега, а мъжът с белите ръкавици следи работата им.",
  },
  rite: {
    plateId: "rite:ritual-plate",
    src: "/images/seat-ritual.webp",
    alt: "Мъжът, който води обреда, стои до каменния ковчег в осветения от факли двор.",
    delayedChoices: {
      rite_brazier: {
        src: "/images/seat-fallen-torch.webp",
        alt: "Паднала горяща факла върху каменните плочи, а хората от външния кръг отскачат назад.",
      },
      rite_fire: {
        src: "/images/seat-ritual-released-hands.webp",
        alt: "Хората във външния кръг пускат ръцете си.",
      },
    },
  },
  rite_refuse_scene: {
    plateId: "rite_refuse_scene:released-hands-plate",
    src: "/images/seat-ritual-released-hands.webp",
    alt: "Хората във външния кръг пускат ръцете си.",
  },
  finale_stance: {
    plateId: "finale_stance:confrontation-plate",
    src: "/images/seat-final-confrontation.webp",
    alt: "Калиан и Ваел застават един срещу друг, докато светлината се връща в двора.",
  },
};

const equipmentIllustrations: Record<string, DecisionIllustration> = {
  prologue_equipment: {
    plateId: "prologue_equipment:store-plate",
    src: "/images/varden-equipment-store.webp",
    alt: "Празна кожена раница и снаряжение върху тезгяха в склада.",
  },
};

/** Optional facing leaf before the packing spread, not the equipment art. */
export const authorizationIllustration: DecisionIllustration = {
  plateId: "prologue_equipment:authorization-plate",
  src: "/images/varden-authorization.webp",
  alt: "Началникът подпечатва пълномощното с червен восък.",
};

export function decisionIllustration(sceneId: string) {
  return Object.hasOwn(illustrations, sceneId) ? illustrations[sceneId] : undefined;
}

export function equipmentIllustration(sceneId: string) {
  return Object.hasOwn(equipmentIllustrations, sceneId) ? equipmentIllustrations[sceneId] : undefined;
}

export function illustrationForPlate(sceneId: string, plateId: string, delayedChoiceId?: string | null) {
  if (sceneId === "prologue_equipment" && plateId === authorizationIllustration.plateId) {
    return authorizationIllustration;
  }
  const decision = decisionIllustration(sceneId);
  if (decision?.plateId === plateId) {
    const variants = decision.delayedChoices;
    if (delayedChoiceId && variants && Object.hasOwn(variants, delayedChoiceId)) {
      return { plateId, ...variants[delayedChoiceId]! };
    }
    return decision;
  }
  const equipment = equipmentIllustration(sceneId);
  return equipment?.plateId === plateId ? equipment : undefined;
}
