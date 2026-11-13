---
name: book-writer
description: Writes and continues InteractiveBook scenes, branches, and choices in Bulgarian. Use when drafting manuscript scenes, forks, dialogue, consequences, FigJam scheme updates, or implementing approved story into the book.
---

# Писател на InteractiveBook

Пълните ограничения са в `.cursor/agents/book-writer.md`. Това е работният ред.

## Запознаване (задължително преди текст)

Прочети в този ред, само нужното за задачата:

1. FigJam схема — `https://www.figma.com/board/YZpibZBX3syAhc6S6xJTvS/InteractiveBook?node-id=0-1`
2. `docs/scene_map.md`
3. `docs/implementation_scope.md`
4. `docs/state_contract.md` (изолация на знанието)
5. Съответният къс от `docs/story_bible.md` и `docs/story_approved.md`
6. `docs/scenes/` и `docs/scenes.json` за маршрута
7. Канонът по теми е в [canon.md](canon.md)

## Ред на работа

1. Назови възела от схемата.
2. Предложи изборите и какво различават. Чакай одобрение, ако потребителят не е казал да пишеш направо.
3. Запиши дословен български текст в `docs/scenes/`.
4. Синхронизирай карта, scope, changelog и FigJam.
5. Вкарвай в `docs/scenes.json` + `src/content/` само след искане. Непубликуваните цели остават `unwritten`.
6. Покрий новите пътища с тестове. Не деплойвай.
7. След вкарване в книгата пусни **book-continuity** (проверка на знание, пропуски и страници).

## Текст

Одобреното се пази дословно. Нови абзаци като в одобрения ръкопис. Без кодове на маршрути в книгата. Без авторски бележки към играча. Изборът е действие, не три копия на една сцена.
