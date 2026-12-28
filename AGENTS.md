# InteractiveBook

Българска интерактивна книга игра. Сюжетът се пише като книга, не като меню на игра.

## Писател

За нови сцени, разклонения и избори използвай агента **book-writer** (`.cursor/agents/book-writer.md`) и умението `.cursor/skills/book-writer/`.

## Коректор

След като текстът е в книгата, използвай агента **book-continuity** (`.cursor/agents/book-continuity.md`) и умението `.cursor/skills/book-continuity/`. Той не пише и не редактира: чете пътя като играч и търси спойлери, пропуснати улики и лошо течение по страници.

## Дизайнер

За илюстрации, мястото им в разгъвката и декоративни елементи използвай агента **book-designer** (`.cursor/agents/book-designer.md`) и умението `.cursor/skills/book-designer/`. Той не пише сюжет: слага картини, placeholder-и и орнаменти и проверява страниците.

Каноничната схема е FigCraft файлът `D:\InteractiveBook\interactivebook\docs\InteractiveBook.figcraft`. FigJam не се ползва.

## Мобилен UI/UX

За всичко, което се вижда и докосва на телефон (четене, избори, бой, раница, дневник, менюта, жестове), използвай агента **book-mobile-ux** (`.cursor/agents/book-mobile-ux.md`). Решение на автора от 28.12.2026: книгата става мобилно приложение за Android и телефонът е основният екран. Компютърният изглед остава работещ, но не се доразвива.

## Твърди правила

- Илюстрации при големи избори: не мести изборите заради картината и не поставяй празна страница или орнамент преди тях. При избори вляво картината е вдясно; при избори вдясно след направения избор картината е вляво на следващата разгъвка, а продължението е вдясно. Не премахвай картината заради липса на място. Виж `.cursor/skills/book-designer/layout.md`.
- Визуалният стандарт е новият пергамент от `src/parchment.css` (`--paper-fill`, `--paper`, `--paper-edge`, `--frame`). Във всички нови и редактирани диалози, секции и бутони използвай този стандарт; вътрешните обвивки на бутоните и footer-и са прозрачни, за да се вижда общият фон без светли правоъгълници от старата палитра. Проверявай и реално отворения диалог, включително фона около бутоните, на десктоп и мобилно.
- Одобреният български текст се пази дословно.
- Един говорител има една непрекъсната реплика в един абзац. Не започвай нов абзац с тире за следващото му изречение, ако междувременно няма друг говорител или смислово авторско прекъсване. След редакция или отпадане на реплика провери и съседните абзаци в ръкописа и игровия текст.
- Името на лице се казва, когато то влиза, след чужда реплика, или когато на сцената има две лица и „той“ би се объркало. Дотогава следващите действия са с „той/тя“ или с глагол без подлог. Глагол без подлог само ако подлогът не е току-що станал „ти“: след „излизаш“ или „оставаш“ продължението е „той“, не голо „заключва“. Обръщение в реплика не се повтаря в следващото изречение. Пряко казано действие не се преразказва в следващото изречение с други думи. Правилото важи за нов текст и за поискана шлифовка.
- Авторски бележки и кодове на маршрути не се показват на играча.
- Поставяй съществуващия декоративен разделител непосредствено пред първия абзац на сцена, преизползвана в няколко разклонения. Правилото важи и когато отделни реплики или детайли се различават според пътя. При страниране разделителят остава с началото на сцената.
- Ненаписаните продължения са видими избори без ефект.
- Всеки избор с предмет е винаги видим и има един и същ текст на действието в активно и заключено състояние. Формулирай действието във второ лице, в бъдеще време („Ще използваш…“). Когато резултатът е несигурен, опиши опита или възможния ефект. При недостатъчна наличност заключи избора и покажи катинар и пояснение за нужния предмет и количество (например „Необходим е капан за крака.“). Използвай общата логика за изборите и при страниране.
- Изолация на знанието: `docs/state_contract.md`.
- Авторско решение (2026-12-19): книгата е в частно тестване само от автора; приемай, че няма текущи прочити от стари версии, които трябва да се запазват. При сюжетни промени не поддържай отпаднали разклонения, предмети, флагове и специални миграции само за съвместимост със стари записи; при несъвместим запис е допустимо започване на нов прочит. За актуален канон и предложения използвай само достижимите от нов прочит сцени и предмети, не legacy съдържание. Пази нормалното записване и продължаване в актуалната версия.
- Незадължителни разговори с ограничен брой въпроси: въвеждай ги само в естествена пауза и само когато събеседникът действително присъства. Всички задължителни сюжетни сведения остават в основния разговор. Допълнителните въпроси разкриват характера, миналото или мотивите в рамките на потвърдения канон и допустимото знание, без нови сюжетни флагове, предмети, отключени действия, промени в отношенията като механика или времевата линия. Следващите общи сцени не зависят и не се позовават на избраните отговори; всички варианти се връщат към същото продължение. Помни зададените въпроси само за конкретния разговор, не допускай повторение или превишаване на лимита; позволи приключване и без изчерпване на въпросите. Не разширявай съществуващ ограничен сюжетен разпит, чиито отговори имат ефекти, без отделно авторско решение.
- Авторско решение (2026-12-19): засега единственият нов личностен разговор с ограничени въпроси е при нощувката с Дерен. Не добавяй други подобни експерименти без ново изрично искане.
- Не деплойвай и не комитни, освен ако е поискано.
- След сюжетна промяна обнови FigCraft схемата, `docs/scene_map.md` и changelog.

## Работен процес за довършване

Следваме указанията по-долу за новите сцени и избори. Прилагат се и твърдите правила по-горе. Работим с автора на български.

## Авторски мандат за довършване

Авторът възлага на Codex да довърши книгата и самостоятелно да решава отворените сюжетни и игрови въпроси въз основа на потвърдените събития, досиетата и действащите правила. За тази задача настоящият мандат има предимство пред по-долните указания за изчакване на авторско решение. При избор на вариант запиши решението в каноничния документ, свържи го с номера в регистъра и синхронизирай засегнатите сцени. Пази изрично потвърдените факти. При разминаване използвай последното потвърдено решение, а ако източниците са равностойни, запиши допускането и продължи с решение, което запазва повече от установения сюжет.

## One source per fact

For new worldbuilding, record decisions and proposals by WRL ID in `docs/WORLD.md`. Record when and where events occur in the timeline.

Each fact has one authoritative source. Other working documents reference it by ID. Player-facing prose may express it when the route permits. Before writing a fact down, ask who owns it.

| Kind of fact | Owner |
|---|---|
| When and where something happens, who is where | `docs/timeline.md` (event IDs such as `KIL-01`) |
| What a character knows, wants, fears, how they speak | `docs/characters/<name>.md` (fact IDs such as `ORV-01`) |
| What the reader / Kalian may know on each route | `docs/state_contract.md` |
| World truth, author truth, unresolved items | `docs/story_bible.md`, `docs/Svetetsat_relikvata_i_predatelstvoto_na_Orven.md` |
| Mechanics and items | `docs/game_rules.md`, `docs/items.json` |
| Scene text, status, choices, transitions | `docs/scenes.json` (authoritative). `docs/scene_map.md` and `docs/story_approved.md` are review views |
| Which facts a scene shows | The `Факти:` line of the scene source in `docs/scenes/` |
| Open author decisions | `docs/PENDING_DECISIONS.md` |

Dossiers refer to timeline events by ID; they never write hours or places. Scenes may mention time in prose ("вечерта"), and the review pass compares it to the timeline. When the author decides an open item, write the fact in its owner file and leave only `→ see <file/ID>` in `PENDING_DECISIONS.md`. If two sources disagree, **do not pick one**: log it in `PENDING_DECISIONS.md` and stop only the affected work at a pending boundary.

## Never do

1. Do not resolve canon or mechanics marked unresolved ("Нерешено", "не се попълва самоволно") or listed in `PENDING_DECISIONS.md`. Write a pending boundary instead: a visible unfinished choice with no effects, as the existing pending branches do.
2. Do not invent mechanics: enemy stats, fights, acquisition outcomes, poison or relic effects, new stats, hunger timers, regeneration. If a scene needs one, add a proposal to `PENDING_DECISIONS.md` and stop only the affected work at a pending boundary.
3. Do not break knowledge isolation. A scene may reveal only what its route has earned. Read the relevant rows of `state_contract.md` before writing and add a row for every new scene.
4. Do not contradict canon, the timeline or a character document. Vael is human and leads the Order; never present Vael, priests or agents as elves.
5. No author notes, drafts, editorial marks or fact IDs in `scenes.json` or the player bundle.
6. Never rename or delete existing scene IDs. Package IDs are ASCII (А→a, Б→b, В→c). Do not touch unrelated app work. Do not change the save schema without the migration rules in `state_contract.md`.
7. No deployment.

## Writing rules

- Write in Bulgarian. Read two approved scenes before writing and match their voice. Observed conventions (verify against the files): second person, present tense; short paragraphs; dialogue lines start with `— `; choice labels are second person future (`Ще …`); avoid repeating a character's name when a pronoun is clear.
- Name things only as the protagonist may know them on this route. Do not call an object by its revealed name before the route reveals it.
- A choice must change at least one thing the reader can feel: **what Kalian learns, what he keeps, who helps him, or what he can do later**. No cosmetic choices.
- An option unlocked by an item always has a path without the item. No dead ends.
- Items: only those in `items.json` or quest items from `game_rules.md`. Consumables are removed only by a committed, approved action. Tools stay. Taking an item at full capacity requires choosing what to leave.
- Chance: d6 as in `game_rules.md`. Never roll automatically; the scene defines conditions and consequences.
- Every scene source in `docs/scenes/*.md` ends with an editorial line `Факти: <IDs>`, and each new choice gets a line `Променя: научава | запазва | помага | по-късно — <what>`. These lines stay out of `scenes.json`.

## Work cycle (one batch = one route or one character thread)

1. **Read** the character documents of everyone on stage, the timeline events involved, the relevant `state_contract.md` rows, `scene_map.md`, `game_rules.md`, `PENDING_DECISIONS.md`.
2. **Write** the scene in `docs/scenes/` and sync `docs/scenes.json` (same text, same IDs; copy the schema of existing entries).
3. **Update** the canonical FigCraft file as required above, `scene_map.md`, `state_contract.md`, the character documents, the timeline if a new event appears, `CHANGELOG.md`, `contentVersion`. Keep `manifest.json` consistent if the current process still uses it; ask if unsure.
4. **Run the script checks.** Fix every failure; never silence one.
5. **Review pass** with `book-continuity` and `docs/REVIEW_CHECKLIST.md` in a fresh context.
6. **Log** unresolved author decisions about canon or mechanics in `PENDING_DECISIONS.md`. Continue work that does not depend on them.
7. **Report** to the author in Bulgarian what was written, script results, review findings and pending decisions. Commit only when explicitly requested.

## Script checks (`docs/tools/check_book.py`; create it first if missing)

The script checks what is mechanical. Build only what the pilot needs, then extend.

- All choice targets and `next` values exist; JSON is valid; every scene is reachable from the start (list legacy scenes as exceptions).
- Every executable item action is guarded by sufficient inventory at the point of use. Track starting stock, acquisition, removal, return and consumption. An item choice stays visible and locked when stock is insufficient.
- Every flag or knowledge item read was set on every path to that scene.
- Fact IDs are unique across `docs/characters/`; every fact ID cited in a `Факти:` line exists; a fact with level **Никога** is not cited; a fact with level **Скрито до …** is not cited before its scene or day.
- Dossiers contain no hours or places that belong to `docs/timeline.md` (every day row points to a timeline ID).
- Each new choice has a `Променя:` line. A claim of **запазва**, **помага** or **по-късно** needs a matching effect on the choice or its consequence path in `scenes.json`; **научава** needs a cited fact on that choice's consequence path.
- No `TODO`, `Факти:`, `Променя:` or other editorial marks in `scenes.json` text.
- Report (informational): number of new implemented choices. A scene shared by several routes counts once. The approved minimum is **35 new implemented player actions** beyond the first stage. Count a shared action once and exclude placeholders.
- Report anything you could not check as **unchecked**, not as passed.

## Pilot: the kilns first

Do not build the whole system at once. The first batch covers the kilns only: the captive-awakening scenes (Day 4 evening and Day 5), the Day 5 aftermath scene, Orven's interrogation and the kilns hub, plus the Orven dossier and the timeline rows they need. At the end, report which data the writing and the checks actually needed and what was never used. Change the template and the checks from that report, and only then extend the model toward Day 11.

## Commands

Install with `npm ci`, run locally with `npm run dev`, test with `npm test`, and build with `npm run build`. The pilot adds `docs/tools/check_book.py`.

## Done means

Script checks pass, review findings are handled or logged, pending items are logged, changelog updated, and the canonical FigCraft scheme updated for story changes. Commit or deploy only when explicitly requested.
