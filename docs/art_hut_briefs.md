# Ловната хижа — пилотна серия (7 картини)

Статус: първите три кадъра са одобрени, четвъртият е генериран за визуално одобрение; останалите три са задания за генериране. Следват [визуалната библия](visual_bible.md). Източник за момента и знанието: `scenes.json`, `state_contract.md`. Проверени с book-designer. Не са нови сюжетни или игрови решения.

## Последователност на работа

1. `a_arrival`: одобряваме общата визия на хижата и стила.
2. `a1`: одобряваме избата и образа на Дерен.
3. `a2`: одобряваме задната страна и двата пазача като визуални референции (не е необходим отделен портрет на всеки).
4. `a3`: независим пейзаж от същата гора.
5. `a1a`, `a1b`, `a1c`: генерираме с референции от първите три изображения, без да поставяме една и съща локация в несъвместима геометрия.

И седемте илюстрации са целостранични в десктоп разгъвката и се показват по логиката на големите избори; при мобилен режим са в потока непосредствено след модула за изборите. Предложените имена и plateId са вътрешни. Не се показват на играча.

### Визуална приемственост на хижата

Следващата схема е пространствена производствена опора, не установява план на сградата извън написаното в сцените. Не е отделна картина за читателя.

- Малка дървена хижа в падина под боров хълм. Главна врата със стъпало; счупени спици и коловози пред нея. Коминът не пуши в първия кадър.
- Задна врата и отделна тясна вратичка до избата, която се повдига над стъпалата. Дървена греда я залоства отвън; каменен праг, процеп наблизо и дръвник до стената. Паднал ствол и корени зад хижата дават укритие.
- Ниска изба с утъпкана пръст, празна бъчва, стъпала и греди; разместени дъски прикриват отвор към съседната работна стая.
- В работната стая: маса със стърготини и тежка желязна пила; нисък заден прозорец над купчина дърва, корито отвън. Врата към площадката над стъпалата на избата.
- Плитък ров край дървата. Тази част се показва при бягството, не като готов изход на първата картина.

Не показваме цялата схема в един кадър. При оценка на изображенията проверяваме дали видимите елементи остават на същите места при смяна на гледната точка.

### Повтарящи се хора

- Калиан: използваме `public/images/kalian-varden-map.png`. Предпочитаме частичен гръб/профил; без видими специфични инструменти, които зависят от стартовата раница.
- Дерен: един и същ човек, прости работни дрехи и ботуш с подут глезен над разкъсването. Лицето, възрастта и конкретната страна на глезена са за визуално одобрение, не сюжетен факт. След `a1` ръцете вече са свободни.
- Първият пазач: къс плащ, ризница, фенер. Вторият: без шлем, превързано ухо, арбалет. Не фиксираме страна на ухото преди одобрение на водещия кадър.

## 01 · `a_arrival` — Пред хижата

**Файл:** `hut-arrival.webp` · **plateId:** `a_arrival:hut-plate` · **Статус:** генериран, интегриран; чака визуално одобрение. Оригинал: `docs/art_originals/hut-arrival.png` без рамка.

**Момент:** след откриването на хижата и тясната вратичка; от пътеката над хижата вече се вижда фенер. Преди първия избор.

**Композиция:** общ 3/4 план от края на широк, открит, неограден двор, достатъчен за обръщане на каруца; ниска дървена хижа в падината под боровете. Счупени спици и мокри коловози в предния план, горският път се изкачва встрани от хижата. Главната врата е леко открехната, прозорецът не свети. Вратичката към избата е зад стената, извън този кадър. Светлата точка на фенера между клоните горе отклонява вниманието към склона. Късен следобед, меко приглушено небе. Без нужда да виждаме Калиан.

**Prompt (добави към общия):**

> A small weathered timber hunting cabin in a hollow below a pine-covered hillside, viewed across its broad, relatively level muddy yard large enough for a cart to turn. A forest track winds uphill away from the clearing. A quiet chimney without smoke, a slightly ajar simple wooden main door with a low step, a dark unlit window, broken wooden wheel spokes and old cart ruts in the damp earth. The separate cellar hatch is at the back, hidden behind the wall from this angle. Far uphill, a tiny warm lantern glimmers between pine branches, its bearer concealed. Late-afternoon light after rain, quiet tension, architecture clearly readable, grounded medieval rural setting.

**Не показвай:** пленник, разпознаваеми пазачи, коня на Калиан, каруцата, дим, вратичка на избата по фасадата, пристройки или огради, близък план на резките или плата. Не изобретявай значки и надписи.

**Alt:** Малката дървена хижа в падината и светлината на фенер сред боровете.

**Референции:** `kalian-varden-map.png` (материали, палитра), `northern-outpost-drain.png` (камък и дърво). Одобреният кадър става основна референция за всички следващи изображения с хижата.

## 02 · `a1` — Дерен в избата

**Файл:** `hut-cellar-deren.webp` · **plateId:** `a1:cellar-plate` · **Статус:** одобрен. Оригинал: `docs/art_originals/hut-cellar-deren.png` без рамка.

**Момент:** Дерен вече е разказал какво е видял; Калиан е срязал въжето. Погледът им е към отвора между гредите преди решението как да излязат.

**Композиция:** среден план, ниската тъмна изба, Дерен до празна бъчва. Ръцете са освободени; подут глезен над скъсан ботуш. Тесен лъч от притворената вратичка. В горната част разместени дъски между гредите; погледът води нагоре. Калиан може да остане частично извън кадъра. Одобряваме облика на Дерен тук.

**Prompt:**

> Inside the low earthen cellar of the same timber cabin, an injured medieval wheelwright sits beside an empty wooden barrel, in worn practical work clothes. His hands have just been freed, one ankle swollen above a torn boot. He looks up toward a narrow gap between ceiling beams concealed by displaced wooden boards. A thin shaft of daylight enters through a nearly closed cellar hatch, illuminating damp earth and aged wood. Intimate medium shot, restrained concern, no heroic posing.

**Не показвай:** вързани ръце, каруци или хора от разказа, мъжа с белите ръкавици, пазач, дим или започнало бягство. Без близък план на начертания в пръстта знак; не смесвай различните следи и символи.

**Alt:** Раненият мъж до бъчвата поглежда тесния отвор между гредите на избата.

**Референции:** `hut-arrival.webp` (след одобрение), `northern-outpost-drain.png` (ниски пространства, светлина).

**Визуална приемственост (предложение за одобрение):** мъж на средна възраст, тъмна разрошена коса, къса брада, груба светла ленена риза, кафяви работни панталони. Десен наранен глезен и разкъсан десен ботуш, малка повърхностна драскотина на бузата. При генерирането на следващите сцени използваме този образ, а не измисляме нов облик; белезите не добавят сюжетни факти.

## 03 · `a2` — Каруцата се приближава

**Файл:** `hut-cart-watch.webp` · **plateId:** `a2:watch-plate` · **Статус:** одобрен. Оригинал: `docs/art_originals/hut-cart-watch.png` без рамка.

**Момент:** арбалетчикът скача от дръвника и се обръща към звука; каруцата едва се мярва между клоните.

**Композиция:** частично скрит наблюдателен ракурс зад падналия ствол. Задната страна на същата хижа, дръвник и вратичка към избата. Арбалетчикът в среден план, вече се изправя и гледа нагоре по пътеката. В далечния план част от каруцата между клоните.

**Prompt:**

> Concealed viewpoint from behind the exposed roots of a fallen tree, looking toward the rear wall of the same reference timber cabin. Show the separate rear door, low cellar hatch and chopping block in a coherent layout. A medieval guard without a helmet, with a bandaged ear and crossbow, has just risen from the chopping block and turns uphill at the sound of wheels. Only a fragment of an approaching wooden cart is visible through pine branches on the higher path. Muted afternoon daylight, suspense through occlusion and distance.

**Не показвай:** пленник, ясно съдържание на каруцата, втория пазач навън, бой или следващото решение. Арбалетчикът още не знае, че Калиан го наблюдава.

**Alt:** Пазачът с арбалета се обръща към каруцата, която се мярва между дърветата.

**Референции:** `hut-arrival.webp`, `hut-cellar-deren.webp` (след одобрение).

**Визуална приемственост (за следващите кадри):** задната страна има отделна дървена врата, ниска наклонена вратичка на избата, малък процеп за вода над нея, дървена греда и каменен праг. Встрани под прозореца са дървата и дръвникът; горската пътека се изкачва зад хижата. Арбалетчикът е без шлем, с тъмна коса, ленена превръзка около ухото и сивокафяво работно облекло. Ползваме кадъра като визуална референция, след като авторът го одобри; детайлите не добавят сюжетни факти.

## 04 · `a3` — Разклонът

**Файл:** `hut-road-fork.webp` · **plateId:** `a3:fork-plate` · **Статус:** генериран за визуално одобрение. Оригинал: `docs/art_originals/hut-road-fork.png` без рамка.

**Момент:** каруцата вече е изчезнала. Калиан е стигнал разклон и не знае накъде е продължила.

**Композиция:** общ вертикален пейзаж, два достатъчно широки за каруца пътя. Единият се качва по скалистия склон и се губи зад завоя, другият се спуска по дълъг каменист наклон, извива се и се губи между дърветата към речната долина. В далечината може едва да се долавя вода зад върбите; бродът се разкрива едва след слизането в `a3b`. Половин час е пътят от хижата до разклона, не от разклона до брода. Нито една посока не е визуално маркирана като правилна.

**Prompt:**

> A lonely fork in a rocky forest cart road high above a wooded river valley, surrounded by pines and low shrubs. Both branches are wide enough for a cart. One climbs a stony hillside and disappears around a bend; the other winds down a long rocky slope and disappears behind trees toward distant willows. The ford and the near riverbank are not visible; at most a tiny distant glimpse of water through foliage. Bare stone gives away no wheel tracks. Diffuse late-day forest light, ambiguous but equally plausible routes, atmospheric medieval wilderness, no travelers present.

**Не показвай:** каруца, кон, пленник, пазачи, кървави следи, коловози по голия камък, указател или подсказка за верния път.

**Alt:** Каменният път се разделя към склона и плитчината на реката.

**Референции:** `hut-arrival.webp` (горски пейзаж и палитра).

## 05 · `a1a` — Димът зад хижата

**Файл:** `hut-smoke-escape.webp` · **plateId:** `a1a:smoke-plate` · **Статус:** генериран за визуално одобрение. Оригинал: `docs/art_originals/hut-smoke-escape.png` без рамка.

**Момент:** Калиан и Дерен са се спуснали от задния прозорец. Вече са в плиткия ров, но още не са решили как ще посрещнат пазачите.

**Композиция:** нисък среден план от задната стена. Калиан подкрепя Дерен в рова до дървата. Гъст дим от прозореца. Един пазач се приближава край дървата, вторият остава извън кадър. Същата купчина дърва и прозорец, които ще се виждат и в `a1c` без дим.

**Prompt:**

> The rear of the same reference timber cabin, thick smoke drifting from its low rear window above a pile of firewood. In a shallow ditch just beside the logs, the olive-cloaked warrior supports the same injured wheelwright, who struggles to put weight on his wounded ankle. One medieval guard is approaching near the firewood, partially obscured by smoke. Ground-level medium shot, tense but not yet a fight, believable human poses and damp muddy terrain.

**Не показвай:** втори пазач в кадър, победен/мъртъв човек, вдигнато за удар оръжие, капан или конкретен боен ход, пожар на сградата (димът не е доказателство за пожар), герба на Варден върху пазача.

**Alt:** Калиан подпира ранения Дерен в плиткия ров край задната стена на задимената хижа.

**Референции:** `hut-arrival.webp`, `hut-cellar-deren.webp`, `hut-cart-watch.webp`, `kalian-varden-map.png`.

## 06 · `a1b` — Пазачът по стъпалата

**Файл:** `hut-cellar-stairs.webp` · **plateId:** `a1b:stairs-plate` · **Статус:** генериран за визуално одобрение. Оригинал: `docs/art_originals/hut-cellar-stairs.png` без рамка.

**Момент:** вратичката е повдигната само на педя. Върхът на ботуш се подава над стъпалото. Дерен се е отдръпнал; Калиан се прикрива до стената.

**Композиция:** ниска гледна точка от тъмната изба към стъпалата. Светлата ивица и ботушът са фокус. Калиан е в периферен частичен силует встрани от стъпалата, без активен хват на оръжие; Дерен по-назад, с освободени ръце.

**Prompt:**

> Low viewpoint from the shadowy earthen cellar of the same cabin, looking up a cramped flight of worn steps. The small hatch has been lifted just a handspan; a narrow strip of daylight falls across the lowest visible step and only the toe of a guard's leather boot appears above it. At the side wall a partially silhouetted warrior presses himself out of sight, the injured wheelwright moved away from the stairs. Focus on the light, cramped space and uncertainty before confrontation.

**Не показвай:** поставен капан, изваден меч, паднал пазач, вече започнал бой, изход от избора. Без необосновано допълнителен изход от избата.

**Alt:** Светлина пада по тъмните стъпала на избата, откъдето се подава върхът на ботуш.

**Референции:** `hut-cellar-deren.webp`, `hut-cart-watch.webp`.

## 07 · `a1c` — През отвора

**Файл:** `hut-workroom.webp` · **plateId:** `a1c:workroom-plate` · **Статус:** генериран за визуално одобрение. Оригинал: `docs/art_originals/hut-workroom.png` без рамка.

**Момент:** Калиан е в съседната стая, Дерен остава долу. Прозорецът вече е открехнат, тежката пила е на масата. Калиан чува пазачите по стълбите и още обмисля действие.

**Композиция:** среден план на работната маса, стърготини и желязна пила. Ниският прозорец показва купчината дърва и празното корито; през открехнатата врата в дълбочина се долавя фенер на площадката. Важно е да не се вижда Дерен вече спасен. Опционално: частично скрит пазач на площадката, без акцент върху човека долу.

**Prompt:**

> Inside the neighboring workroom of the same timber hunting cabin, a rough wooden workbench with scattered wood shavings and a heavy iron file. Beside it a low rear window has just been opened, overlooking the familiar stack of firewood and an empty trough below. Through a partly open interior doorway deeper in the room, a lantern casts warm light onto the landing above the cellar steps. Quiet, shadowed interior, spatially coherent with the reference cellar and exterior, suspense before anyone acts.

**Не показвай:** дим (това е друг клон), Дерен до Калиан в стаята или навън, пилата в действие, бой, ранен пазач, готово бягство. Вратата излиза на равна площадка над спускащите се към избата стъпала; да не се вижда изкачващо се стълбище от стаята.

**Alt:** Работната маса с желязната пила до открехнатия прозорец на хижата.

**Референции:** `hut-arrival.webp`, `hut-cellar-deren.webp`, `hut-smoke-escape.webp` (само геометрията на прозореца и дървата, не димът).

## Критерии за приемане на пилота

- [ ] Всички кадри имат един разпознаваем художествен стил, включително в малък размер.
- [ ] Хижата и нейните пространства са последователни в трите гледни точки; прозорецът и дървата при `a1a` и `a1c` съвпадат.
- [ ] Дерен е един и същ човек, с една и съща страна на наранения глезен. След освобождаването не е с вързани ръце.
- [ ] Пазачите са разпознаваеми по допустимите белези; броят им и позицията не противоречат на избрания момент.
- [ ] Няма изход от избора, предмет от друга раница, непозволена улика или добавена магия.
- [ ] Важните детайли остават четими в крайния вертикален кадър и след рамкиране/компресиране.
- [ ] Авторът одобрява водещата картина на хижата, визуалния образ на Дерен и орнаментната рамка преди масовото генериране.
- [ ] След добавяне на реалните файлове: тестове, проверка на странирането и разгъвката на десктоп и мобилно.
