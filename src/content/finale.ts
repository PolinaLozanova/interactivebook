import type { GameState, Scene } from "@/engine/types";

function specificity(variant: { flags?: string[]; visited?: string[] }): number {
  return (variant.flags?.length ?? 0) + (variant.visited?.length ?? 0);
}

function matches(
  variant: { flags?: string[]; absent?: string[]; visited?: string[] },
  state: GameState,
): boolean {
  if (variant.flags?.some((flag) => !state.flags.includes(flag))) return false;
  if (variant.absent?.some((flag) => state.flags.includes(flag))) return false;
  if (variant.visited?.some((id) => !state.visited.includes(id))) return false;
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
  return [...scene.paragraphs, ...matched.flatMap((variant) => variant.paragraphs)];
}
