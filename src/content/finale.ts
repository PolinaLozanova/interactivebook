import type { GameState, Scene, SceneVariant } from "@/engine/types";

function specificity(variant: SceneVariant): number {
  return Number(Boolean(variant.choiceId)) + (variant.flags?.length ?? 0) + (variant.visited?.length ?? 0);
}

function matches(
  variant: SceneVariant,
  state: GameState,
): boolean {
  if (variant.choiceId && !state.decisions.some((d) => d.choiceId === variant.choiceId)) return false;
  if (variant.flags?.some((flag) => !state.flags.includes(flag))) return false;
  if (variant.absent?.some((flag) => state.flags.includes(flag))) return false;
  if (variant.visited?.some((id) => !state.visited.includes(id))) return false;
  if (variant.notVisited?.some((id) => state.visited.includes(id))) return false;
  return true;
}

export function resolveParagraphs(scene: Scene, state?: GameState): string[] {
  if (!state || !scene.variants?.length) return scene.paragraphs;
  const matched = scene.variants.filter((variant) => matches(variant, state));
  if (!matched.length) return scene.paragraphs;
  if (scene.variantMode === "first") {
    matched.sort((left, right) => specificity(right) - specificity(left));
    return matched[0]?.paragraphs ?? scene.paragraphs;
  }
  const additions = matched.flatMap((variant) => variant.paragraphs);
  const last = scene.paragraphs.at(-1);
  if (scene.choices?.length && last && /^(Как|Какво|Къде|Накъде) .+\?$/u.test(last)) {
    return [...scene.paragraphs.slice(0, -1), ...additions, last];
  }
  return [...scene.paragraphs, ...additions];
}
