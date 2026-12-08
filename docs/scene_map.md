# Карта на сцените

Схемата е `D:\InteractiveBook\interactivebook\docs\InteractiveBook.figcraft`.

В общия пролог вестоносецът разказва за хижата, срещата на Орвен при мелницата, страничната порта и оттока. Пътят до Варден продължава повече от денонощие заради отровната рана. След общата подготовка играчът избира посоката. Старите встъпления и техните складове остават входове за предишни запазени игри.

ASCII IDs: А→a, Б→b, В→c; а→a, б→b, в→c. В1 е c1, а не b1.

| ID | Статус | Преходи |
|---|---|---|
| prologue | approved | prologue_equipment |
| prologue_equipment | approved | след потвърждаване на снаряжението: choose_a → a_arrival, choose_b → b_arrival, choose_c → c_arrival. Избраното пристигане започва с общия път и нощувката. |
| a_briefing | approved | a_equipment |
| a_equipment | approved | a_arrival |
| a_arrival | approved | От каменния стълб по горския път; хижата е открита по следите. a1 → a1, a2 → a2, a3 → a3 |
| b_briefing | approved | b_equipment (вестоносецът е видял Орвен в двора на мелницата, докато е товарел брашно за поста) |
| b_equipment | approved | b_arrival |
| b_arrival | approved | Ранен следобед при мелницата; b1 → b1_ilina, b2 → b2_sevar, b3 → b3_accounts |
| c_briefing | approved | c_equipment |
| c_equipment | approved | c_arrival |
| c_arrival | approved | конят остава южно от моста; стражите споменават неназован пленник в кулата; c1 → c1, c2 → c2, c3 → c3 |
| a1 | approved | a1a → a1a, a1b → a1b, a1c → a1c |
| a2 | approved | Двамата пазачи чакат каруцата от пещите; тя пристига. a2_slit → a2_slit, a2_listen → a2_listen |
| a3 | approved | От склона над хижата: двамата пазачи, каруцата от пещите и изведеният пленник; Калиан я следва пеша и губи следата на камъка. a3a → a3a, a3b → a3b |
| b1_ilina | approved | b1a_capture → b1a_capture; b1b_follow_cart → b1b_follow_cart |
| b1a_capture | approved | Пленяване след мелницата → b1a_cell |
| b1a_cell | approved | Килия при пещите; конфискуване при вход |
| b1b_follow_cart | approved | Проследяване на каруцата с овеса → kilns; първа поява на Белите ръкавици |
| b1 | legacy | Само за започнати прочити: b1a → b1a, b1b → b1b, b1c → b1c |
| b2_sevar | approved | b2a_follow_cart → b2a_follow_cart; b2b_capture → b2b_capture |
| b2a_follow_cart | approved | Проследяване на каруцата с овеса → kilns |
| b2b_capture | approved | Пленяване след мелницата → b2b_cell |
| b2b_cell | approved | Килия при пещите; конфискуване при вход |
| b2 | retired | Записите със старата сцена се връщат към b2_sevar |
| b3_accounts | approved | b3a → b3a_follow_cart; b3b → b3b_rework |
| b3a_follow_cart | approved | Измъкване и проследяване по общия коларски път → kilns |
| b3b_rework | approved | Разпит на Севар → b3b_release_sevar или b3b_bind_sevar |
| b3b_release_sevar / b3b_bind_sevar | approved | Два изхода → b3b_follow_cart → kilns, без плен и без зар |
| b3 | legacy | Само за започнати прочити: старите b3a и b3b |
| c1 | approved | c1a → отток, c1b → освобождаване на Алден от старата оръжейна, c1c → засада |
| c2 | approved | От склада Калиан вижда каруцата с припаси и жената от лечебницата. Чува за ранения изпод кулата. c2a → лечебницата, c2b → разговор с жената, c2c → наблюдение от цепениците |
| c3 | approved | Под фугата Калиан чува Орвен да нарежда смяната при копачите. c3a → към кулата, c3b → към склада, където пристига каруцата. |
| a1a | approved | ditch/woodpile fight, then upper_road |
| a1b | approved | trap or sword fight, then upper_road |
| a1c | approved | rasp/sword fight, then upper_road |
| upper_road | approved | Празната каруца от пещите слиза покрай Калиан към хижата → kilns |
| kilns | approved | Товарната лодка се подготвя. Бренор се качва при пленниците. Калиан чува за тежкия товар и избира да последва конвоя или да остане → kilns_low_building → unwritten, kilns_watch → unwritten |
| kilns_low_building | unwritten | Чернова: Калиан следва сухопътния конвой. |
| kilns_watch | unwritten | Чернова: нощта при пещите, товаренето на ковчега → kilns_boat / kilns_path. |
| kilns_boat | unwritten | Планиран вход от лодката към общата сцена на рампата. |
| kilns_path | unwritten | Планиран вход от пътеката към общата сцена на рампата. |
| a2_slit | approved | Разговор с Дерен през процепа; Калиан го оставя с обещание и стига по старата му пътека → kilns (без бой и зар) |
| a2_listen | approved | Подслушване на каруцаря; проследяване на каруцата до работилницата при пещите → kilns (без бой и зар) |
| a3a | approved | Коловозите отново по горния път, покрай каменния кръст; по здрач до пещите, каруцата е празна → kilns |
| a3b | approved | Бродът без пресни следи; човекът от пещите с куция кон, удар в тила → a3b_kilns |
| a3b_kilns | approved | Събуждане с конфискувани вещи. Пленителите намират писмото, а Орвен разпознава Калиан при довеждането му при пещите. |
| a3c | unused | Отпада; изборът към хижата вече не е на разклона |
| b1a | approved | 4–6 → избор Севар/пещи; 1–3 → пещите; kilns |
| b1b | approved | люк → b1b_strike / b1b_wait / b1b_smoke |
| b1b_strike | approved | 4–6 → избор Севар/пещи; 1–3 → kilns |
| b1b_wait | approved | 4–6 тих изход през люка → kilns, първа поява; 1–3 бой при стълбата → kilns |
| b1b_smoke | approved | бой на прага, чантата взета → kilns |
| b1c | approved | kilns (горен път от мелницата; без бой и без документи) |
| b2a | approved | открит разговор → бой без зар → kilns |
| b2b | approved | зар: мълчание (влез / изчакай) или издаване → kilns. Само при изчакването Калиан вижда как пратеникът предава чантата. |
| b2c | dropped | Няма трето разклонение на Б2; тихият път е Б1в. Във FigCraft схемата няма възел Б2в. |
| b3a | legacy | заклещване при люка; разпит; загуба на съзнание → b3a_kilns |
| b3a_kilns | legacy | Събуждане с конфискувани вещи. Пазачите знаят за писмото и че Калиан се е представил в мелницата. |
| b3b | legacy | тихо вземане на нареждането (`mill_orven_order`); изход през главната врата → kilns (първа поява на ръкавиците) |
| b3c | dropped | Няма трето разклонение на Б3; остават Б3а и Б3б. |
| c1a | approved | next → kilns (капан/бой в оттока → примамка → раздяла → Орвен → пещи) |
| c1b | approved | Склад: 4–6 → c1b_store_high; 1–3 → −3 живот и c1b_store_low, при ≤0 → c1b_store_defeat. |
| c1b_reunion / c1b_work_clothes | approved | Живите изходи се събират при готвача → извеждане на Мерик, работна дреха и кухненски нож → c1b_tower. |
| c1b_tower | approved | 4–6 → c1b_tower_high, страничен проход; 1–3 → c1b_tower_low, изкоп и връщане с празен кош. Двата пътя → c1b_guard. |
| c1b_guard / c1b_armory / c1b_escape | approved | Пазач без зар → Алден → изблъскване отвъд прага на служебната порта, раздяла и проследяване пеша → kilns. |
| c1c | approved | Бой с ранения пазач; при победа → c1c_escape, при поражение → край в избата |
| c1c_escape | approved | Разпит, бягство, гибел на Тарен и Мерик при решетката, доклад до Орвен → пеша към kilns |
| c2a | approved | Лечебница → чертеж на печата → бягство през оттока към c2a_escape |
| c2a_escape | approved | c2a_foot → пратеникът изпреварва Калиан; c2a_horse → Калиан взема доклада и коня; двата изхода водят към kilns |
| c2b | approved | Лечителката пробожда Калиан при оттока. След разпознаването на сънната смола → c2b_antidote (една доза) / c2b_captive. [Ръкопис](scenes/V2b_Lechitelkata.md) |
| c2b_antidote | approved | Проследява каруцата с припаси → kilns (с Орвен). |
| c2b_captive | approved | Припадък → Алден в заключената оръжейна. Вещите са при пазача, писмото е у конника → c2b_escape. |
| c2b_escape | approved | Линейно бягство с Алден, възстановяване на вещите → kilns (Бренор се качва при пленниците). |
| c2c | approved | [Ковчегът](scenes/V2c_Kovchegat.md): Калиан остава скрит до сутринта, вижда изнасянето на ковчега и проследява каруцата. След удара губи съзнание → c2c_cell. |
| c2c_cell | approved | Общо събуждане с А3б и Б3а. Калиан разпознава пещите. Орвен вече го е познал, а пленителите са намерили писмото от Варден. Продължението в килията предстои. |
| c3a | approved | Калиан чува за разкопките, връзва пазач, облича дрехите му и вижда печата под кулата. След срещата с Орвен се измъква в гората. c3a_follow → следва Орвен пеша до kilns, c3a_wait → изчаква до разсъмване, вижда изнасянето на ковчега и следва каруцата до c2c_cell. |
| c3b / c3b_armory / c3b_escape | approved | [Доставката при склада](scenes/V3b_Dostavkata_pri_sklada.md). Двамата търговци загиват, Калиан е пленен, измъква се с Алден и проследява Орвен → kilns. |
