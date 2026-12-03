---
name: book-continuity
description: Audits implemented InteractiveBook text for page flow, knowledge isolation, missing branch callbacks, and illogical references. Use after a scene is put in the book, when reviewing a route, or when the user asks to check continuity, spoilers, or pagination.
---

# Проверка на имплементирания текст

Пълните правила са в `.cursor/agents/book-continuity.md`. Само четене и доклад. Без редакции.

## Преди доклада

1. `docs/state_contract.md` — какво може да се знае по сцени
2. FigCraft схемата `D:\InteractiveBook\interactivebook\docs\InteractiveBook.figcraft` + `docs/scene_map.md` — реални преходи
3. Одобреният ръкопис за засегнатите сцени
4. Игралният поток: `buildStream` / `kilnsParagraphs` и подобни, не само markdown
5. `paginate` и тестовете на маршрута
6. Поне два входа: засегнатият и един, който не трябва да споделя уликата

Подробният списък е в [checks.md](checks.md).

В игровия поток провери съседните реплики с начално тире за неволно разделяне на речта на един говорител, особено около изтрити реплики и преходи между сцени.

## Присъда

Блокиращо · страница · дребно. Цитат, път, защо, очакване. Кои входове са минати.
