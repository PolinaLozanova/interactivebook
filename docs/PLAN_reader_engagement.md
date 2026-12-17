# План: „Книгата помни избора“

Конкретен план по сцени, избори, ефекти и проверки. Първите три фази са само текст и логика в `scenes.json`; четвъртата е читателски интерфейс. Нищо не се комитва и не се деплойва без изрично искане.

## Принципи

- Книга, не меню: без stats екран, quest log, нива и random encounters.
- Всеки избор променя поне едно от: какво научава Калиан, какво носи, кой му помага, какво може по-късно.
- Знанието се показва само ако пътят го е спечелил. Споделените сцени пазят разделителя.
- Няма нови механики. Планът за засадата променя текст, позиция и последица, не въвежда модификатори на зара.
- Имената в игровия текст са с placeholders (`{brenor}`, `{deren}`, `{alden}`); в ръкописа са с имена.

---

## Фаза 0. Предварителни поправки

### 0.1. `bossEnraged` да не се нулира след рунд без удар

Файл: `src/engine/encounter.ts`, в `resolveBossRound`.

Сега:

```ts
bossEnraged: kind === "edrian" && hits.some((hit) => hit.from === "kalian" && hit.amount > 0),
```

Да стане:

```ts
bossEnraged:
  Boolean(ready.bossEnraged) ||
  (kind === "edrian" && hits.some((hit) => hit.from === "kalian" && hit.amount > 0)),
```

Причина: щом Калиан удари Едран, той изоставя фугата и сече. Рунд с билки, дим или печат не го успокоява.

Тест: след удар по Едран, следващ рунд с `herbal_kit`; `encounter.bossEnraged` остава `true`, а следващият `g1` skill е 7.

### 0.2. `check_book.py` да проверява предметите наистина

Файл: `docs/tools/check_book.py`.

- `requires = (choice.get("requires") or {}).get("itemId")` да стане `.get("item")`.
- `item_ids` да включва и `items["finds"]`, не само `items["items"]`.
- Да се добави в `unchecked`: „item stock at point of use“ — пълната симулация на наличността остава извън този батч.
- След поправката `python3 docs/tools/check_book.py` може да открие `cloak_ring`/`stern_wedge`; те трябва да са в `finds`.

### 0.3. Генераторът да пази placeholders

Файл: `docs/scenes/finale_data.mjs`.

Сега генераторът пише литерални имена в `scenes.json`, а там има `{varden}`, `{brenor}` и т.н. Ако се пусне без промяна, placeholders се губят.

- Да се добави `toGameText` (само за JSON, не за `Do_finala.md`):

```js
const GAME_NAMES = {
  "Варден": "{varden}",
  "Бренор": "{brenor}",
  "Дерен": "{deren}",
  "Алден": "{alden}",
  "Орвен": "{orven}",
  "Ваел": "{vael}",
  "Едран": "{edran}",
  "Малек": "{malek}",
  "Калиан": "{kalian}",
};

const toGameText = (text) =>
  Object.entries(GAME_NAMES).reduce((out, [name, key]) => out.replaceAll(name, key), text);

const toGameScene = (entry) => ({
  ...entry,
  paragraphs: entry.paragraphs.map(toGameText),
  variants: entry.variants?.map((variant) => ({
    ...variant,
    paragraphs: variant.paragraphs.map(toGameText),
  })),
  choices: entry.choices?.map((choice) => ({
    ...choice,
    label: toGameText(choice.label),
  })),
  title: entry.title ? toGameText(entry.title) : entry.title,
});
```

- `book.scenes.push(...scenes.map(toGameScene));`
- `Do_finala.md` продължава да се пише от `scenes` (с имена).
- Ако не искаш да пипаш генератора: редактирай `scenes.json` директно и огледай `Do_finala.md` ръчно; не пускай генератора.

---

## Фаза 1. Засадата да помни плана

### 1.1. `path_ambush`

Файл: `docs/scenes/finale_data.mjs`, `scene("path_ambush", ...)`.

Добави `variants` преди `choices`:

```js
variants: [
  {
    flags: ["ambush_narrow"],
    paragraphs: [
      "Лодката влиза под клоните. Бордът е близо, но камъните под него са остри. Един от хората на сержанта се хлъзга и тегли те със себе си.",
    ],
  },
  {
    flags: ["ambush_low"],
    paragraphs: [
      "Брегът е нисък и открит. Виждат ви по-рано, но ранените излизат от водата по-лесно.",
    ],
  },
],
```

`variantMode` не е нужен: базовите абзаци остават, вариантът се добавя преди последния въпрос.

### 1.2. `path_boarded` и `path_burned`

`path_boarded`:

```js
variants: [
  {
    flags: ["ambush_narrow"],
    paragraphs: [
      "Камъните под клоните не са меки. Рамото ти остава тежко, докато сержантът те тегли към брега.",
    ],
  },
  {
    flags: ["ambush_low"],
    paragraphs: [
      "Ранените на брега вече са излезли. Един от хората на сержанта те хваща за ръката, преди течението да те върне.",
    ],
  },
],
```

`path_burned`:

```js
variants: [
  {
    flags: ["ambush_narrow"],
    paragraphs: [
      "Водата, която те залива, е студена. Рамото ти пулсира от удара в клоните, докато сержантът те дърпа назад.",
    ],
  },
  {
    flags: ["ambush_low"],
    paragraphs: [
      "Ранените на брега вече са излезли. Един от тях те хваща за ръкава, докато гледаш как лодката се изравнява.",
    ],
  },
],
```

Последиците са текстови, не нови механики. Ковчегът пак се измъква; планът се усеща в началото и в края на засадата.

### 1.3. `boat_ambush` и `bank_after`

Промени базовия абзац в `boat_ambush`:

- Старо: „Сержантът скача на кърмата. Забелязва те до платнището и ти протяга ръка.“
- Ново: „Сержантът скача на кърмата и ти протяга ръка.“

Добави:

```js
variants: [
  {
    flags: ["stayed_hidden"],
    paragraphs: [
      "Излизаш изпод платнището, когато сержантът те намира. Дърпа те за ръкава и кима към брега.",
    ],
  },
  {
    flags: ["stern_ready"],
    paragraphs: [
      "Ти си на кърмата, до въжето, което си подготвил. Сержантът скача до теб и ти подава ръка.",
    ],
  },
],
```

`bank_after`:

```js
variants: [
  {
    flags: ["stayed_hidden"],
    paragraphs: ["Излизаш изпод платнището с мокри ръкави."],
  },
  {
    flags: ["stern_ready"],
    paragraphs: ["Въжето, което подготви, те издърпва към брега."],
  },
],
```

`boat_held` и `boat_open` вече задават същите флагове; не се променят. `boat_search` остава без флаг и вижда неутралния базов текст.

### 1.4. State contract

Нови редове:

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| path_plan / path_plan_early | The sergeant offers two ambush places: the narrow bend (easier boarding, worse fall) or the low bank (seen earlier, wounded get out). The choice is a plan, not a guarantee. The boat passes at dawn; the coffin is not promised. | The cargo; the seal; the priest's name |
| path_ambush / path_boarded / path_burned | The ambush at the chosen place. On the narrow bend the boarding is easier and the fall hurts; on the low bank the party is seen earlier and the wounded are pulled out. The coffin still leaves; the sergeant is Alden only after the water. | Vael's plan; the seal; the Keepers |
| boat_ambush | The shore party hits the boat. The sergeant reaches the stern; Kalian is under the canvas if he hid, or at the prepared stern rope if he prepared it. The coffin is on the lid; the man in white gloves stays on it. The jump, the coffin, Malek, or the wedge are the choices. | The seal's meaning; Vael's plan |

Обнови `boat_day`: позицията (`stayed_hidden`/`stern_ready`) определя къде е Калиан, когато сержантът стигне кърмата; клинът е отделно.

### 1.5. Тестове

- `path plan changes the ambush opening`: `plan_narrow`/`plan_low`; `textOf` contains the variant line; flags `ambush_narrow`/`ambush_low`.
- `boat position changes the ambush opening`: `boat_hide`/`boat_stern`; `textOf` contains the variant line.
- `path aftermath differs`: `path_boarded`/`path_burned` text contains the narrow/low aftermath.

---

## Фаза 2. Финалът като три нишки

### 2.1. `finale_end` базов абзац

Файл: `docs/scenes/finale_data.mjs`, `scene("finale_end", ...)`.

- Базов абзац: „Излизаш от двора. Зад теб остават плочите и хората, които се разминават.“
- „Радмир се отдръпва към коридора…“ става вариант, а не база:

```js
{
  absent: ["vael_killed"],
  paragraphs: [
    "Радмир се отдръпва към коридора. Сред хората, които се разместват в двора, проследяваш ръката с тъмния пръстен, докато изчезне зад арката.",
  ],
},
```

Постави варианта след изходите за Ваел и преди `order_known`. Така при убит Ваел читателят не вижда „отдръпва се“.

### 2.2. Заповедта: едни и същи думи навсякъде

`finale_stance`, вариант `order_known`:

- Старо: „Листът е в пазвата ти. Под печата е името на баща ти и думата „изпълни“. За дете няма ред.“
- Ново: „Листът е в пазвата ти. На него е името на баща ти и заповедта да убият човека, който е разбрал как се къса връзката. За дете няма ред.“

`finale_end`, вариант `order_known`:

```js
paragraphs: [
  "На листа пише името на баща ти и заповедта да убият човека, който е разбрал как се къса връзката. Печатът е непознат.",
  "Споменът от обреда се връща: пръстенът на Радмир и гласът зад вратата. Баща ти е бил целта. Ваел те видя за пръв път.",
],
```

Така текстът съвпада с `seat_record_scene`: заповед с непознат печат, име на бащата, заповед да убият човека, без име на издателя. „Пръстенът ти“ изчезва; пръстенът е на Радмир.

### 2.3. `deren_at_niche`

- `seat_side` получава `enterEffects: [flag("deren_at_niche")]`.
- `finale_stance`, вариант `deren_with`, става `flags: ["deren_with", "deren_at_niche"]`; `absent: ["vael_human", "met_alden"]` остава.
- `finale_end`, нишата: `flags: ["deren_with", "deren_at_niche"]`.
- Нов вариант за `deren_with` без ниша:

```js
{
  flags: ["deren_with"],
  absent: ["deren_at_niche"],
  paragraphs: [
    "Дерен те чака отвън. Не е влизал под стената, но е тук, когато излизаш.",
  ],
},
```

Така Дерен помага в кръга само ако играчът е избрал `seat_deren`; иначе е отвън. Пътят през лодката/пътеката с `deren_with` не получава „нишата“.

### 2.4. State contract

Обнови `finale_stance` и `finale_end`:

- `finale_stance`: листът дава името на бащата и заповедта да убият човека, не името на издателя; пръстенът е на Радмир.
- `finale_end`: страницата затваря наученото: Ваел (убит/пощаден/духът остава), Бренор (свободен/отказал/под решетката), бащата и заповедта (ако листът е у Калиан), Дерен (само ако е минал през нишата). „Радмир се отдръпва“ е само при пощаден Ваел или дух.

Нов ред `seat_side`:

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| seat_side | Deren leads Kalian through the niche and the passage under the yard. Deren stops at the niche and waits (`deren_at_niche`); he can pull Kalian back from the circle, but does not go to the coffin. | The rite's outcome; Vael's name before the rite |

### 2.5. Тестове

- `killed Vael does not retreat`: `finale_end` with `vael_killed` + `vael_human`; `textOf` contains „Ваел пада до ковчега“, not „Радмир се отдръпва“.
- `spared Vael retreats`: with `vael_spared`; contains „Радмир се отдръпва“.
- `order text matches the sheet`: contains „заповедта да убият“, not „кой е дал заповедта“, not „Пръстенът ти“.
- `deren niche gating`: `seat_side` sets `deren_at_niche`; `finale_end` with `deren_with` but without the flag contains „чака отвън“, not „при нишата“.

---

## Фаза 3. Знанието като ключ

### 3.1. `rite_refuse`

Файл: `docs/scenes/finale_data.mjs`, избор `rite_refuse`.

- Старо: `requiresAnyFlags: ["brenor_freed", "brenor_reached", "know_draught"]`
- Ново: `requiresAnyFlags: ["brenor_reached", "know_draught"]`

`brenor_freed` вече не е достатъчно. На сушата играчът трябва да е попитал `ask_draught`; в килията — да е стигнал до `brenor_cell` (`brenor_reached`). Иначе отказът не се показва.

По избор: заключен, но видим избор. Ако се прави, `Choice` получава `lockedNote`; `choiceVisible` връща true, а `choiceEnabled` — false; UI показва катинар и „Не знаеш за чашата.“ Това е отделна малка промяна и не е задължителна за първия батч.

Нов ред `rite_refuse_scene`:

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| rite_refuse_scene | Brenor refuses the cup. If Edrian is already cut, the refusal has no chest to hit; the circle breaks and the hour can pass. Kalian may try to pull Edrian off the lid only if Edrian is still there; otherwise he lets the hour pass. | Vael's plan; the origin of the voice |

### 3.2. `brenor_cell`

Файл: `docs/scenes/finale_data.mjs`, `scene("brenor_cell", ...)`.

Нови абзаци:

```js
[
  "Повдигаш резето с парче желязо от счупена панта. Бренор седи до стената. Когато те познава, опитва да се изправи, но краката му не го държат.",
  "— Горе ще има чаша — казва. — На мен ще я дадат пръв. Не пий, ако ти дадат.",
  "— Ще откажеш ли? — питаш.",
  "— Няма — отговаря. — Ако ме извикат, ще откажа. Ти гледай човека с ръкавиците. Връзката, ако я има, минава през него, не през всички наведнъж.",
]
```

`brenor_cell` вече се отключва от `seat_brenor`, който задава `brenor_reached`. Няма нужда от нов флаг. Сцената вече учи играча за чашата, вместо Калиан да я знае от нищото.

Нов ред `brenor_cell`:

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| brenor_cell | Brenor is below the yard. He tells Kalian that the cup will be offered, that he will refuse it, and that the chain goes through the man in white gloves (`brenor_reached`). | Vael's name; the sheet; the seal |

### 3.3. `land_marten`

Файл: `docs/scenes/finale_data.mjs`, `scene("land_marten", ...)`.

Базов абзац 3:

- Старо: „Казваш му, че Бренор е жив и е в средната каруца с пленниците. Предупреждаваш го и за ранения, който не успя да слезе при потока. Той те изслушва, без да те прекъсва.“
- Ново: „Казваш му, че Бренор е жив и е в каруцата с пленниците. Той те изслушва, без да те прекъсва.“

Добави варианти:

```js
{
  visited: ["land_high"],
  paragraphs: [
    "Споменаваш и ранения с превързаната длан, когото видя в каруцата. Командирът кимва, без да обещава нищо.",
  ],
},
{
  visited: ["cell_land_ride"],
  paragraphs: [
    "За каруците знаеш само това, което чу в килията. Не споменаваш ранен, защото не си видял никого.",
  ],
},
```

Така „средната каруца“ и „раненият при потока“ изчезват; на пътя през килията Калиан казва само това, което знае.

Обнови реда `land_marten`:

| Scene | Kalian knows after it | Not yet known |
|---|---|---|
| land_marten | The commander found Orven dead at the kilns. He reports the empty kilns, the split party, the heavy tracks to the ramp, and the boat already gone. On the land route Kalian can say Brenor is in the cart with the prisoners; if he saw the wounded man with the bandaged hand on the high slope, he can mention him. On the cell horse path he knows only that Brenor is alive and in the carts; he did not see the convoy at the stream. | Vael's name, the tomb, the Keepers, the saint, who held the knife |

### 3.4. Тестове

- `rite_refuse needs cup knowledge`: `brenor_freed` without `know_draught` does not show `rite_refuse`; with `know_draught` it does.
- `brenor_cell teaches the cup`: text contains „Горе ще има чаша“; `brenor_reached`.
- `land_marten cell horse is generic`: text contains „в каруцата с пленниците“, not „средната каруца“, not „ранения, който не успя да слезе“.

---

## Фаза 4. „Досега“ и „Дневник на знаците“

### 4.1. „Досега“

Файл: `src/engine/recap.ts`.

```ts
import type { GameState } from "@/engine/types";

export function buildRecap(state: GameState): string[] {
  const lines: string[] = [];
  if (state.visited.includes("kilns_watch")) lines.push("Стигна до пещите и видя как товарят ковчега.");
  if (state.flags.includes("brenor_freed")) lines.push("Бренор е свободен.");
  else if (state.flags.includes("brenor_inside")) lines.push("Бренор е зад решетките.");
  if (state.flags.includes("met_alden")) lines.push("Алден е с теб.");
  if (state.flags.includes("deren_with")) lines.push("Дерен е с теб.");
  if (state.flags.includes("order_known")) lines.push("Носиш заповедта.");
  if (state.flags.includes("know_draught") || state.flags.includes("brenor_reached")) lines.push("Знаеш за чашата.");
  if (state.flags.includes("saw_seal") || state.flags.includes("alden_seal") || state.flags.includes("seal_sketch")) lines.push("Печатът не е просто знак.");
  return lines.slice(-4);
}
```

- Рендира се като сгъваема лента „Досега“ в `src/components/Reader.tsx` (или в заглавната част на страницата).
- Показва се само при зареден запис/връщане, не на всяко обръщане.
- Без нови полета в save схемата; всичко се извежда от `visited`, `flags`, `inventory`.
- Без спойлери: всяка линия проверява спечелен флаг или посетена сцена.

Тест: `src/engine/recap.test.ts`; три състояния (суша, лодка, килия); очаквай само спечелените линии.

### 4.2. „Дневник на знаците“

Файл: `src/content/signs.ts`.

```ts
import type { GameState } from "@/engine/types";

export type Sign = {
  id: string;
  label: string;
  note: string;
  visible: (state: GameState) => boolean;
};

export const SIGNS: Sign[] = [
  {
    id: "three_cuts",
    label: "Трите резки",
    note: "На камъка до пътеката.",
    visible: (s) => s.visited.includes("kilns_watch") || s.visited.includes("path_meet"),
  },
  {
    id: "seal",
    label: "Печатът",
    note: "Кръг, черта, точка.",
    visible: (s) => ["saw_seal", "alden_seal", "seal_sketch"].some((f) => s.flags.includes(f)),
  },
  {
    id: "cloak_ring",
    label: "Халката",
    note: "Сплеснатата халка на Алден.",
    visible: (s) => (s.inventory.cloak_ring ?? 0) > 0,
  },
  {
    id: "order",
    label: "Заповедта",
    note: "Името на баща ти.",
    visible: (s) => s.flags.includes("order_known"),
  },
  {
    id: "cup",
    label: "Чашата",
    note: "Бренор ще откаже.",
    visible: (s) => s.flags.includes("know_draught") || s.flags.includes("brenor_reached"),
  },
  {
    id: "father",
    label: "Баща ти",
    note: "Водачът на Пазителите.",
    visible: (s) => s.flags.includes("know_father") || s.flags.includes("order_known"),
  },
  {
    id: "radmir",
    label: "Радмир",
    note: "Името под пръстена.",
    visible: (s) => s.visited.includes("rite") || s.flags.includes("heard_vael"),
  },
  {
    id: "brenor",
    label: "Бренор",
    note: "Жив е.",
    visible: (s) =>
      ["brenor_freed", "brenor_inside", "brenor_reached"].some((f) => s.flags.includes(f)),
  },
  {
    id: "deren",
    label: "Дерен",
    note: "Пътят под стената.",
    visible: (s) => s.flags.includes("deren_with") || s.flags.includes("met_marten"),
  },
  {
    id: "gloves",
    label: "Мъжът с ръкавиците",
    note: "Не сваля ръкавици.",
    visible: (s) => s.flags.includes("witnessed_ramp") || s.flags.includes("met_gloves"),
  },
];

export function visibleSigns(state: GameState): Sign[] {
  return SIGNS.filter((sign) => sign.visible(state));
}
```

- Рендира се като книжна лента/раздел „Знаци“ в заглавната част; на мобилно — bottom sheet.
- Без чекбоксове, без „следваща цел“, без stats. Само това, което Калиан е видял.
- Тест: `src/content/signs.test.ts`; провери, че невижданите знаци липсват.

### 4.3. FigCraft за reader aids

- Страница 01 (или 06): малка рамка „Reader aids“ с две ленти — „Досега“ и „Знаци“.
- Бележка: „само спечелено знание; не е stats екран“.
- Не се пипа binary файлът на ръка; обновява се през FigCraft редактора.

---

## Фаза 5. FigCraft, changelog, проверки

### 5.1. FigCraft

- Страница 05 „Пътеката и засадата“: два малки клона от `path_plan` към `path_ambush` — „тесен завой“ и „нисък бряг“; бележки към `path_boarded`/`path_burned` за последицата.
- Страница 04 „Лодката“: две позиции под `boat_day` — „под платнището“ и „на кърмата“; връзка към `boat_ambush`; бележки към `bank_after`.
- Страница 06 „Седалището и финалите“: `brenor_cell` (чашата), `seat_side` (нишата, `deren_at_niche`), финална рамка с трите нишки (Ваел / Бренор / бащата-заповед / Дерен), базовият абзац „Радмир се отдръпва“ само при пощаден Ваел или дух.
- Страница 03 „Конвой и килии“: вариантът на `land_marten` за пътя през килията.
- Страница 01/06: reader aids.

### 5.2. Changelog и версия

`docs/CHANGELOG.md`, най-отгоре:

```md
## 2026-12-17 - Засадата помни плана и финалът затваря нишките

- `path_plan`/`path_plan_early` и `boat_hide`/`boat_stern` вече променят началото и последиците на засадата.
- `finale_end` затваря Ваел, Бренор, бащата/заповедта и Дерен; базовият абзац „Радмир се отдръпва“ остава само при пощаден Ваел или дух.
- `brenor_cell` учи за чашата; `rite_refuse` иска `brenor_reached` или `know_draught`; `land_marten` пази знанието на пътя през килията.
- Добавени са „Досега“ и „Дневник на знаците“ — без stats екран.
- Версия `2026-12-17-reader-engagement`.
```

- `contentVersion` в `docs/scenes.json` и `docs/scenes/finale_data.mjs` → `2026-12-17-reader-engagement`.
- `docs/scene_map.md` — новите флагове/варианти.
- `docs/state_contract.md` — редовете от фази 1–3.

### 5.3. Проверки

1. `node docs/scenes/finale_data.mjs` (само след 0.3).
2. `python3 docs/tools/check_book.py` — поправи всяко реално падане; item stock остава „unchecked“.
3. `npm test` — 404-те съществуващи + новите.
4. `npm run build`.
5. Review pass с `book-continuity` и `docs/REVIEW_CHECKLIST.md`.
6. Доклад на български: какво е написано, какво са показали проверките, какво остава.
7. Без commit и deploy, освен ако не е поискано.

---

## Ред и оценка

| Фаза | Съдържание | Оценка |
|---|---|---|
| 0 | `bossEnraged`, `check_book.py`, placeholders | 0.5 ден |
| 1 | `path_ambush`/`path_boarded`/`path_burned`, `boat_ambush`/`bank_after` | 1 ден |
| 2 | `finale_end` база, заповед, `deren_at_niche` | 1 ден |
| 3 | `rite_refuse`, `brenor_cell`, `land_marten` | 0.5 ден |
| 4 | „Досега“ и „Знаци“ | 1–2 дена |
| 5 | FigCraft, changelog, проверки | 0.5 ден |

Препоръка: първи батч 0–3 (само текст и логика), после 4 (reader aids) като отделен батч. Така всяка промяна се преглежда и тества самостоятелно.

## Извън първия батч

- „Корица“ след финал (име на пътя, 2–3 реда, „Нова книга“).
- Заключени, но видими knowledge избори (`lockedNote`).
- Пълна симулация на наличността в `check_book.py`.
- FigCraft за всички 35 сцени, които още не са на схемата.
- Допълнителни тихи сцени с Бренор, Орвен, Алден и Дерен — отделен писателски батч.
