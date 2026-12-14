/**
 * Static copy and world listing for the home page.
 * World physics lives in src/lib/sim (from M2); this file only describes what the home page shows.
 */

export const SITE = {
  name: "Broken Universe",
  pitch:
    "Other apps build a world from what you believe. Broken Universe hides what you don't know, so the only way to win is to think like a scientist.",
  description:
    "A 2D physics lab where one law of physics is secretly broken each session. Experiment, get coached on your method, then prove the law by predicting runs you have never seen.",
} as const;

export type WorldCard = {
  id: "drop-tower" | "pendulum" | "ramp";
  name: string;
  teaser: string;
  controls: readonly string[];
};

export const WORLD_CARDS: readonly WorldCard[] = [
  {
    id: "drop-tower",
    name: "Drop Tower",
    teaser: "Something about falling is different here.",
    controls: ["Mass", "Height", "Colour", "Size"],
  },
  {
    id: "pendulum",
    name: "Pendulum",
    teaser: "Something about swinging is different here.",
    controls: ["Mass", "Length", "Release angle", "Colour"],
  },
  {
    id: "ramp",
    name: "Ramp",
    teaser: "Something about sliding is different here.",
    controls: ["Mass", "Ramp angle", "Colour", "Size"],
  },
];

export const HOW_IT_WORKS = [
  {
    title: "Experiment",
    body: "Set the controls, press Run and watch the result land in your log and graph. Every session hides a different broken law.",
  },
  {
    title: "Get coached",
    body: "A coach watches how you investigate, not what you find. It asks one short question when your method has a gap.",
  },
  {
    title: "Prove it",
    body: "Predict three experiments you have never run. The simulation checks your numbers, so only the real law gets you through.",
  },
] as const;

export function isWorldId(value: string): value is WorldCard["id"] {
  return WORLD_CARDS.some((w) => w.id === value);
}
