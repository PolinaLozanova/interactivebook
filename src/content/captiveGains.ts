import type { GameState } from "@/engine/types";

/**
 * 2 January 2027: on five roads Kalian is always taken. What he wins just before that stays with him:
 * a knife in his boot, the sight of Brenor alive, his own horse in the yard, or the seal on the coffin.
 */
const has = (state: GameState, flag: string) => state.flags.includes(flag);

const YARD = "ниски въглищарски пещи.";
const SAW = "Видя го с очите си.";

function swap(source: readonly string[], pairs: readonly (readonly [string, string])[]): string[] {
  return source.map((text) => pairs.reduce((told, [before, after]) => told.replace(before, after), text));
}

function insert(source: readonly string[], find: (text: string) => boolean, added: string, after = false): string[] {
  const at = source.findIndex(find);
  return at < 0 ? [...source] : [...source.slice(0, at + Number(after)), added, ...source.slice(at + Number(after))];
}

/** The lines that remember what was won before the cell. */
export function withCaptiveGains(sceneId: string, source: readonly string[], state: GameState): string[] {
  const knife = has(state, "boot_knife");
  const saw = has(state, "saw_brenor");
  const horse = has(state, "horse_at_kilns");
  const malekDead = has(state, "malek_dead");
  const question = (text: string) => text.startsWith("Как ще ");
  let told = [...source];
  switch (sceneId) {
    case "a3b_kilns":
      if (knife) told = insert(told, (text) => text.endsWith(YARD), "Размърдваш крака си. Ножът още е в ботуша.", true);
      break;
    case "b1a_cell":
      if (saw) told = swap(told, [["Свестяваш се на под от утъпкана пръст. Главата ти пулсира. Мечът и раницата ти ги няма.", "Развързват те, хвърлят те на под от утъпкана пръст и залостват вратата. Мечът и раницата ти останаха у тях."]]);
      break;
    case "b2b_cell":
    case "c2c_cell":
      if (horse) told = insert(told, (text) => text.endsWith(YARD), "Пред едно корито в двора е вързан твоят кон.", true);
      break;
    case "cell_yard":
      if (knife) told = swap(told, [["Отчупваш треска от разцепения ръб на дъската и я промушваш навън.", "Изваждаш ножа от ботуша и промушваш острието навън."]]);
      if (saw) told = insert(told, question, "Пътят, по който откараха {brenor}, започва от другия край на двора. Дотам ще те видят всички.");
      if (horse) told = insert(told, question, "Конят ти е при коритото, от другата страна на двора. Дотам ще те видят всички.");
      break;
    case "cell_question":
      if (saw) told = insert(told, (text) => text.startsWith("— {brenor} е жив"), "За това поне не лъже. Снощи го видя.", true);
      if (knife) told = insert(told, question, "Ножът е в ботуша ти. Но те са двама и са прави, а ти седиш на пода.");
      break;
    case "cell_murder":
      if (knife) told = swap(told, [["или да се хвърлиш към ножа.", "или да извадиш ножа от ботуша."]]);
      break;
    case "cell_leave":
      if (saw) told = swap(told, [["Ако {orven} е казал истината, по коловозите са откарали {brenor}.", `По коловозите откараха {brenor}. ${SAW}`]]);
      if (horse && !malekDead) {
        told = swap(told, [["— Пеша няма да ни изпревари.", "— Конят му е още тук. Пеша няма да ни изпревари."]]);
        told = insert(told, (text) => text.endsWith("препускат към гората."), "Значи те мислят за избягал. Конят ти още стои при коритото.", true);
      }
      break;
    case "cell_foot_choice":
      if (saw) told = swap(told, [["Ако {orven} е казал истината, по тях са откарали {brenor}.", `По тях откараха {brenor}. ${SAW}`]]);
      break;
    case "cell_death":
      if (saw) told = swap(told, [["Ако капитанът не те е излъгал, някъде по тях {brenor} още е жив.", "Някъде по тях {brenor} още е жив."]]);
      break;
    case "land_marten":
      if (horse && !malekDead) told = swap(told, [["Разказваш му как {malek} е убил {orven} и как в борбата с теб {malek} е паднал от собствения си нож.", "Разказваш му как {malek} уби {orven} и избяга на кон."]]);
      break;
    case "seat_entry":
      if (state.visited.includes("cell_land_ride")) told = swap(told, [["Мъж с два липсващи пръста минава покрай ковчега и бърше ножа си в ръкава. Спомняш си какво каза началникът за смъртта на {orven} и се заглеждаш в него, докато не изчезне от погледа ти.", "{malek} минава покрай ковчега и бърше ножа си в ръкава. Той уби {orven} пред очите ти. Гледаш го, докато не изчезне от погледа ти."]]);
      break;
  }
  return told;
}
