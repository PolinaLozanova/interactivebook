import { applyCast } from "@/content/cast";
import { EPISODES } from "@/content/episodes";
import type { Page } from "./pages";
import type { SceneId } from "./types";

export type EpisodeCard = { number: number; title: string };

/** The part that opens with this scene in a reading that has passed `visited`, if one does. */
export function episodeOpening(visited: readonly SceneId[], sceneId: SceneId): EpisodeCard | null {
  const parts = new Set<string>();
  for (const id of visited) {
    const episode = EPISODES.get(id);
    if (!episode || parts.has(episode.part)) {
      if (id === sceneId) return null;
      continue;
    }
    parts.add(episode.part);
    if (id === sceneId) return { number: parts.size, title: applyCast(episode.title) };
  }
  return null;
}

/** The same for a beat: only the first beat of the scene opens the part. */
export function episodeOn(visited: readonly SceneId[], page: Page | undefined, before: Page | undefined): EpisodeCard | null {
  const sceneId = page?.blocks[0]?.sceneId;
  if (!sceneId || before?.blocks.some((block) => block.sceneId === sceneId)) return null;
  return episodeOpening(visited, sceneId);
}
