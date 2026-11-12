# История на пакетите

## 2026-11-12-b1

- В разговора с Илина Калиан предава това, което е чул лично от войника във Варден.
- Упътването към пещите използва разклона за брода вместо каменния кръст. Б1в остава ненаписан; преходът по горния път е само в документацията.
- Редакционните надписи на сцени не се показват в книгата и не заемат страница. Запазени са заглавията на главите, интерфейсът, бойните маркери и въпросите към играча.

## 2026-11-11-kilns

- Обновени са входовете към пещите и общата сцена: Бренор излиза сам, иска да види хората си и следва Орвен към ниската постройка.
- А3а следва пресни коловози до вече спрелите две каруци. Самотният горен път вече не се връща към думите на Дерен.
- Дерен в двора остава да наблюдава, ако още придружава Калиан. Репликите не казват коя каруца ще тръгне и къде държат коларя.

## 2026-11-11-a3a

- А3а следва коловозите по горния път и стига при пещите, след като двете каруци вече са спрели. Калиан не вижда пристигането и не разпознава Дерен.
- А1, А2а, А2в, А2б и А3а се събират в една сцена „При пещите“. Двата избора при ниската постройка и укритието са ненаписани.
- Дерен говори в двора само ако още придружава Калиан. Указанието за задната врата се появява след запечатания лист от А2б.
- А3б остава отделен пленнически вход и не минава през общата сцена при пещите.

## 2026-11-10-a3b

- На А3 Калиан чака в укритие и чува втората каруца да потегли, без да види кого возят. Изборът при хижата вече не споменава пленниците.
- Заглавията в книгата са „Разклонът“ и „Към брода“; след удара няма отделно заглавие.
- А3 свършва на разклона: А3а е горният път, А3б е бродът; А3в не е сред изборите.
- А3а запазва сигналното въже; преминаването остава ненаписано.
- А3б е засада при ранения кон и отделен вход към пещите. Раницата и документите от Варден се отнемат веднъж и се пазят за връщане.
- Двете каруци са разделени. А2в вижда празната втора каруца за Дерен до вече стоящата първа при навеса.
- Срещата при мелницата вече не третира Бренор като предварителна цел на нападението.

## 2026-11-09-a2-kilns

- А2 е одобрена: разговор с пълномощното, проследяване и спасяване, запечатан лист.
- А2а и А2б имат отделни боеве; проследяването е без зар и без засада.
- А1 и А2 стигат до една локация при пещите. Изборите на А1 при каруцата и навеса остават ненаписани.
- Авторски канон: Ваел е човек и води ордена; орденът свързва хора с висш дух. Състоянието на Бренор в игровия текст остава неустановено.

## 2026-11-08-upper-road

- Общата сцена „По горния път“ е одобрена след победа в А1а, А1б или А1в.
- Показва се точно един вариант според това дали Дерен придружава Калиан; поражението остава край.
- Изборите при каруцата и навеса са ненаписани. Семейният знак остава авторска бележка.

## 2026-11-08-a1c

- А1в е одобрена: през отвора с желязна пила или меч; пилата е реквизит в стаята.
- При пилата вторият пазач влиза едва в рунд 3; при меч и двамата са активни от рунд 1.
- Проверката с меча е еднократна: при 1 Дерен загива случайно, при 2–6 остава с травмата на глезена.

## 2026-11-08-a1b

- А1б е одобрена: капан под стъпалото или меч срещу първия пазач.
- Капанът се изразходва веднъж и не се прибира; първият пазач остава жив свидетел.
- А1в остава ненаписана.

## 2026-11-08-a1a

- А1а е одобрена: димна стъкленица при входа, бой в рова или при дървата, укритие след победа.
- Изборът от А1 изисква и изразходва една димна стъкленица и вдига тревогата при хижата.
- А1б и А1в остават ненаписани.

## 2026-11-07-handoff-2

- В1–В3 са одобрени и достъпни от c_arrival.
- Деветте следващи сцени са ненаписани и без игрови ефекти.
- Старият файл с черновата на В1 е заменен с празен списък.
- Промптът използва docs/ от Git репото.

# Content migration notes

- Fortress now named Варден; present Kalian as belonging to its garrison.
- Single final question replaces sequential questioning of the dying messenger.
- Three routes are mutually exclusive. Do not concatenate them.
- Initial loadout uses six units / eight slots / ten types, no magical starting gear.
- Deren is a village wheelwright brought to repair a wagon, not a resident of the hunting hut or replacement driver. He observed the convoy before being locked up.
- A3 no longer contains an unsupported second warning mark attributed to Brenor or a still-broken wheel after repair.
- Mill works normally; no occupation of the whole building or expulsion of workers. Soldiers take over the post's transport route, and Sevar uses the accounting room.
- Mill choice moved BEFORE conversation with the woman. B1 owns that dialogue; B2 and B3 do not inherit it.
- B2 approved: investigate Orven through Sevar's guarded account, learn the flour/kiln lead, no automatic seizure of incriminating papers.
- B3 approved: learn identity by hearing “Севар”, overhear the visitor, hear “И нареждането от Орвен ли да прибера?”, and choose how to pursue Orven. The order is on the table, not already in inventory.
- Explicitly name the northern post attack; explain transport as keeping civilian carters off an unsafe road, not protecting exceptionally valuable flour.
- No narrator confirmation of precisely six sacks unloaded at the kilns merely from the overheard discussion.
- C1 remains a separate draft. C2/C3 and all last-choice outcomes remain pending.
- Preserve current book reader. Recheck pagination around inventory and the longer mill scenes; no generic Continue button or artificial half-empty spreads.
- Word source revisions: Book_Manuscript 0.14; Story_Bible 0.13. Red editorial history and green changes are author review markup only.
