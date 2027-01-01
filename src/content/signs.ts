import { knowsEdran } from "./kilnsGuard";
import { applyCast } from "@/content/cast";
import { meetsOnScene } from "@/content/meets";
import { qtyOf } from "@/engine/inventory";
import type { GameState } from "@/engine/types";

type Note = { id: string; label: string; note: string };

function entry(id: string, label: string, note: string): Note {
  return { id, label: applyCast(label), note: applyCast(note) };
}

function pastPrologue(state: GameState) {
  return state.flags.includes("brenor_seen_bound") || state.decisions.length > 0 || state.visited.some((id) => id !== "prologue");
}

export function visibleSigns(state: GameState): Note[] {
  const has = (key: string) => state.flags.includes(key);
  const seen = (id: string) => state.visited.includes(id);
  const notes: Note[] = [];
  if (pastPrologue(state) || state.questItems.includes("brenor_clasp")) {
    notes.push(entry("clasp", "Закопчалката", `По ръба още личат трите резки, които остави като момче, докато поправяше плаща на Бренор.${has("clasp_scratched") ? " До тях вече има и четвърта. Изпусна я върху камъните при портата." : ""}`));
  }
  if (seen("path_pace") || seen("path_camp")) {
    notes.push(entry("three_cuts", "Камъните край реката", "На няколко камъка покрай пътеката е издълбан един и същ знак: две резки, пресечени с трета. Някои са съвсем пресни. На закопчалката твоите са една до друга."));
  }
  if (seen("kilns_path") && !seen("path_pace") && !seen("path_camp")) {
    notes.push(entry("three_cuts", "Камъкът край реката", "До пътеката видя камък с две резки, пресечени с трета."));
  }
  if (qtyOf(state.inventory, "cloak_ring") > 0) {
    notes.push(entry("cloak_ring", "Халката от плащ", "Намери я в топлата пепел. Единият ѝ ръб е сплескан."));
  }
  if (seen("kilns_watch")) {
    notes.push(entry("coffin", "Каменният ковчег", "Шестима души го пренесоха на лодката. Орвен ги наблюдаваше от навеса."));
  }
  if (has("saw_seal") || has("alden_seal") || state.questItems.includes("seal_sketch")) {
    notes.push(entry("seal", "Печатът", has("saw_seal")
      ? "Върху печата на ковчега различи кръг, пресичащ фугата, и черта, която води от него до малка кръгла вдлъбнатина."
      : has("alden_seal")
        ? "Алден ти начерта знака и предупреди, че разрезите трябва да следват определен ред. Според него на жреците им трябват два дни, за да прережат печата на ковчега."
        : "Запази въгленовата рисунка на печата от лечебницата: кръг през фугата и черта към точка."));
  }
  if (has("know_father")) {
    notes.push(entry("link", "Раната на лечителя", "Баща ти видял болен, който усетил болка в ръката си. На същото място по ръката на лечителя му имало прясна рана."));
  }
  if (has("know_draught") || has("brenor_reached")) {
    notes.push(entry("cup", "Чашата", has("brenor_refused")
      ? has("brenor_freed") ? "Видя как Бренор изля отварата върху плочите." : "Чу отказа на Бренор изпод решетката. После чашата се разби."
      : has("brenor_reached") ? "В килията Бренор ти каза, че ще донесат чашата първо на него, после на войниците му."
      : "Бренор ти разказа за сладката отвара. След нея чуждата воля лесно минава за твоя собствена."));
  }
  if (has("order_known")) {
    notes.push(entry("order", "Заповедта", "На листа е името на баща ти. За дете няма нито дума."));
  }
  return notes;
}

/** The ending decides his fate. Nothing here shows before the reader opens it. */
function brenorAtTheEnd(has: (key: string) => boolean): string | null {
  if (has("brenor_freed")) {
    return has("brenor_refused")
      ? "Човекът, който те отгледа. Отказа чашата пред всички и те дочака при портата."
      : "Човекът, който те отгледа. След обреда те дочака при портата.";
  }
  if (has("brenor_refused")) return "Човекът, който те отгледа. Отказа чашата и сам се изкачи по стълбите.";
  if (!has("brenor_inside")) return null;
  if (has("seal_delayed") || (has("edran_cut") && !has("rite_open"))) {
    return has("brenor_reached")
      ? "Човекът, който те отгледа. Жив е. Чашата така и не стигна до него."
      : "Човекът, който те отгледа. Жив е. Никой не стигна до него, преди да отвориш решетката.";
  }
  if (has("rite_open")) return "Човекът, който те отгледа. Насила му дадоха да пие. Помни само как се отмества капакът.";
  if (has("rite_failed")) return "Човекът, който те отгледа. Насила му дадоха да пие. Оттогава не е продумал.";
  return null;
}

// Being counted as an encounter does not mean Kalian heard the person's name.
export function visiblePeople(state: GameState): Note[] {
  const has = (key: string) => state.flags.includes(key);
  const seen = (id: string) => state.visited.includes(id);
  const people: Note[] = [];
  if (pastPrologue(state)) {
    const ending = seen("finale_end") ? brenorAtTheEnd(has) : null;
    people.push(entry("brenor", "Бренор", ending ? ending
      : has("brenor_freed")
      ? "Човекът, който те отгледа. Измъкнахте се заедно от конвоя."
      : has("brenor_reached") ? "Намери го под двора. Поиска да остане при войниците си."
      : seen("seat_entry") && has("brenor_inside") ? "Позна кашлицата му под решетките в двора."
      : "Отгледа те като свой син. Вестоносецът от Северния пост го е видял жив сред пленниците."));
    const kin = seen("b1a_capture") || seen("b1b_follow_cart") ? " Илина каза, че ѝ е брат." : "";
    const death = seen("cell_murder") ? " Малек го прободе пред очите ти на прага на килията."
      : seen("kilns_boat") || seen("kilns_path") ? " Мъжът без два пръста го прободе на рампата, преди лодката да отплава."
      : seen("land_marten") ? " Началникът го намери при пещите, убит с нож."
      : "";
    people.push(entry("orven", "Орвен", `Вестоносецът видял капитана при старата мелница с двама от нападателите в сиви плащове.${kin}${death}`));
  }
  if (seen("a1") || seen("a2_slit") || has("deren_with")) {
    const death = seen("a2_slit") && !has("deren_with") && (seen("land_marten") || seen("bank_after"))
      ? " По-късно го намерили мъртъв в каменната работилница при пещите."
      : "";
    people.push(entry("deren", "Дерен", (seen("a1") ? "Стопанинът на хижата. Когато го намери, беше вързан, с подут глезен." : "Стопанинът на хижата. Държаха го заключен в избата.") + death));
  }
  if (seen("b1_ilina")) people.push(entry("ilina", "Илина", "Срещнахте се край мелницата. Помогна ѝ да занесе кошницата до къщата."));
  if (seen("b2_sevar") || seen("b2") || seen("b3_accounts")) {
    people.push(entry("sevar", "Севар", "Води сметките за доставките от мелницата."));
  }
  if (seen("cell_question")) {
    const deed = seen("cell_murder") ? " След разпита уби Орвен." : "";
    const fate = has("malek_dead") ? " В борбата с теб падна от собствения си нож."
      : seen("cell_leave") ? " После препусна към гората."
      : "";
    people.push(entry("malek", "Малек", `Мъжът с двата липсващи пръста. Чу капитана да го вика по име при разпита.${deed}${fate}`));
  }
  else if (state.visited.some((id) => meetsOnScene(id, state).includes("malek"))) {
    // Met, but nobody has said his name in front of Kalian yet.
    const deed = seen("kilns_boat") || seen("kilns_path") ? " Прободе Орвен на рампата."
      : seen("b1a_capture") || seen("b1b_follow_cart") || seen("b2a_follow_cart") || seen("b2b_capture") || seen("b3_accounts")
        ? " Видя го да взема овес от мелницата."
      : seen("seat_entry") ? " Видя го в двора на седалището да бърше ножа си."
      : "";
    people.push(entry("malek", "Мъжът без два пръста", `На лявата му ръка липсват два пръста. Името му не знаеш.${deed}`));
  }
  if (seen("bank_after") || seen("c1b_armory") || seen("c2b_captive") || seen("c3b_armory")) {
    people.push(entry("alden", "Алден", seen("bank_after") ? "Сержантът, с когото излезе на брега след засадата на лодката."
      : seen("c1b_armory") ? "Сержантът от поста. Заедно прибрахте пазача зад вратата."
      : "Сержантът от поста. Измъкнахте се заедно от оръжейната."));
  } else if (seen("path_meet")) {
    people.push(entry("sergeant", "Сержантът", "Настигна отряда му край реката."));
  }
  const night = !seen("edrian_left") ? ""
    : has("edran_wounded") ? " Рани го в нощта преди обреда и се оттегли."
    : " Излезе срещу него в нощта преди обреда и се оттегли.";
  const priest = seen("edrian_down") ? " Повали го в нощта преди обреда."
    : night + (has("edran_cut") ? has("rite_open")
      ? " Повали го, но капакът вече се беше отворил."
      : " Повали го до ковчега."
    : seen("finale_stance") ? " Остана при ковчега, докато Ваел вземаше силата на светеца."
    : "");
  if (seen("rite") && !seen("edrian_down")) {
    people.push(entry("gloves", "Едран", `Жрецът с белите ръкавици. Щом сложи ръка върху ковчега, всички във външния кръг потръпнаха.${priest}`));
  } else if (has("witnessed_ramp") || seen("seat_entry")) {
    people.push(entry("gloves", knowsEdran(state) ? "Едран" : "Мъжът с белите ръкавици", (has("witnessed_ramp")
      ? "На рампата той спря Орвен, преди капитанът да се качи на лодката."
      : "Под неговия надзор двама души режеха печата на ковчега.") + priest));
  }
  if (seen("rite")) {
    const escape = seen("finale_end") ? ` След обреда се измъкна от двора. Остана само пръстенът му.${has("order_known") && has("vael_human") ? " Пратил го е Ваел." : ""}` : "";
    people.push(entry("radmir", "Радмир", `В нощта, когато убиха семейството ти, той нареди да не останат свидетели. Позна го по гласа и по пръстена с тъмния камък.${escape}`));
  }
  if (seen("finale_stance") || seen("vael")) {
    const fate = !seen("finale_end") && !seen("finale_coffin") ? ""
      : has("vael_killed") ? has("vael_human")
        ? " Уби го, преди да получи силата на светеца."
        : " Уби го. Силата, която беше взел, угасна с него."
      : has("vael_spared") ? " Остави го жив. Не получи силата, която чакаше."
      : has("spirit_kept") ? " Измъкна се със силата, която взе от светеца."
      : "";
    people.push(entry("vael", "Ваел", `Мъжът до ковчега, който обеща на хората край на войните.${fate}`));
  }
  return people;
}
