import type { World, WorldId } from "../types";
import { dropTower } from "./dropTower";
import { pendulum } from "./pendulum";

/** Worlds that are playable. Ramp joins in M8. */
export const WORLDS: Partial<Record<WorldId, World>> = {
  "drop-tower": dropTower,
  pendulum,
};

export function getWorld(id: WorldId): World {
  const world = WORLDS[id];
  if (!world) throw new Error(`Unknown or unavailable world: ${id}`);
  return world;
}

export function isPlayableWorld(id: string): id is WorldId {
  return id in WORLDS;
}
