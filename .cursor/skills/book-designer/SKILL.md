---
name: book-designer
description: Lays out InteractiveBook illustrations, art placeholders, and page decoration. Use when placing or moving pictures, folio ornaments, parchment chrome, drop caps, CSS of the spread, or when the user asks about how the book looks.
---

# Дизайн на страницата

Пълните правила са в `.cursor/agents/book-designer.md`. Не пиши сюжет.

## Къде живее визуалното

- Позиция: `Scene.illustration` — `afterParagraph`, `layout` (`full` | `inline`), `src`, `alt` в `src/engine/types.ts`
- Поток: `pushParagraphs` в `src/engine/reading.ts`
- Страници: `src/engine/paginate.ts` — `full` е цяла страница
- Рисуване: `FolioContent.tsx`, `ArtPlaceholder.tsx`, `ParchmentDialog.tsx`
- Стил: `src/index.css` (`.folio-*`, `.book-art*`, `.parchment-*`)

Подробности: [layout.md](layout.md).

## Ред

1. Коя разгъвка и какъв елемент.
2. Предложи място и `alt` на български без кодове на маршрути.
3. Сложи или премести. Липсващ файл = placeholder, не измислен асет.
4. Провери `paginate` и браузъра (две ширини, съседни страници).
5. `contentVersion` само ако се променя илюстрацията в съдържанието.
