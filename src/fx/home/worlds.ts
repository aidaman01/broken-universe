import { listen, runAll, type Cleanup } from "../dom";

/**
 * "Choose a world": the little picture on each card plays its physics while the cursor is on the card
 * (or the card has keyboard focus): the Drop Tower ball falls and bounces, the pendulum swings, the
 * ramp block slides down. Leaving the card lets the current swing finish, then it settles.
 * Uses the Web Animations API on the picture's own shapes, so nothing in the card is changed.
 */

const ACCEL = "cubic-bezier(.55,0,1,.45)"; // speeding up under gravity
const DECEL = "cubic-bezier(0,.55,.45,1)"; // slowing down on the way up

type Recipe = (svg: SVGSVGElement) => Animation[];

/**
 * While it moves, the object glows coral. The shapes are drawn in `currentColor`, so animating `color`
 * recolours them; when the animation is cancelled they go back to the card's own colour.
 */
function coral(els: (Element | null)[], duration: number): Animation[] {
  const c = getComputedStyle(document.documentElement).getPropertyValue("--fx-coral-glow").trim() || "#ff7a59";
  return els
    .filter((el): el is Element => Boolean(el))
    .map((el) => el.animate([{ color: c }, { color: c }], { duration, iterations: Infinity }));
}

const RECIPES: Record<string, Recipe> = {
  "drop-tower": (svg) => {
    const ball = svg.querySelector<SVGCircleElement>("circle[r='7']");
    if (!ball) return [];
    return [
      ...coral([ball], 2100),
      ball.animate(
        [
          { translate: "0 -44px", opacity: 0, offset: 0 },
          { translate: "0 -44px", opacity: 1, offset: 0.06, easing: ACCEL },
          { translate: "0 0", offset: 0.46, easing: DECEL },
          { translate: "0 -12px", offset: 0.58, easing: ACCEL },
          { translate: "0 0", offset: 0.7, easing: DECEL },
          { translate: "0 -3px", offset: 0.77, easing: ACCEL },
          { translate: "0 0", opacity: 1, offset: 0.84 },
          { translate: "0 0", opacity: 1, offset: 0.93 },
          { translate: "0 0", opacity: 0, offset: 1 },
        ],
        { duration: 2100, iterations: Infinity },
      ),
    ];
  },
  pendulum: (svg) => {
    // The rod hangs from (60, 10) and rests 17.8° to the right: swing it through to the same angle on the left.
    const rod = svg.querySelector<SVGLineElement>("line[x1='60'][y1='10']");
    const bob = svg.querySelector<SVGCircleElement>("circle[r='7']");
    const swing: Keyframe[] = [
      { rotate: "0deg", transformOrigin: "60px 10px", easing: "ease-in-out" },
      { rotate: "-35.6deg", transformOrigin: "60px 10px", easing: "ease-in-out", offset: 0.5 },
      { rotate: "0deg", transformOrigin: "60px 10px" },
    ];
    return [
      ...coral([rod, bob], 1800),
      ...[rod, bob].filter((el): el is SVGLineElement | SVGCircleElement => Boolean(el)).map((el) => el.animate(swing, { duration: 1800, iterations: Infinity })),
    ];
  },
  ramp: (svg) => {
    // Slide along the slope (direction 33°), speeding up, then fade and start again at the top.
    const block = svg.querySelector<SVGGElement>("g");
    if (!block) return [];
    return [
      ...coral([block], 2200),
      block.animate(
        [
          { translate: "-12px -7.8px", opacity: 0, offset: 0 },
          { translate: "-12px -7.8px", opacity: 1, offset: 0.1, easing: ACCEL },
          { translate: "40px 26px", opacity: 1, offset: 0.62 },
          { translate: "40px 26px", opacity: 1, offset: 0.8 },
          { translate: "40px 26px", opacity: 0, offset: 0.94 },
          { translate: "0 0", opacity: 0, offset: 0.95 },
          { translate: "0 0", opacity: 1, offset: 1 },
        ],
        { duration: 2200, iterations: Infinity },
      ),
    ];
  },
};

export function startWorldArt(): Cleanup {
  const cleanups: Cleanup[] = [];
  for (const card of document.querySelectorAll<HTMLAnchorElement>("#worlds li > a[href^='/lab/']")) {
    const id = card.getAttribute("href")?.split("/")[2]?.split("?")[0] ?? "";
    const recipe = RECIPES[id];
    const svg = card.querySelector<SVGSVGElement>("svg");
    if (!recipe || !svg) continue;
    let anims: Animation[] = [];

    const play = () => {
      if (anims.length) {
        // Already playing (or finishing its last swing): keep going.
        for (const a of anims) a.effect?.updateTiming({ iterations: Infinity });
        return;
      }
      anims = recipe(svg);
    };
    const settle = () => {
      const current = anims;
      for (const a of current) {
        const done = a.effect?.getComputedTiming().currentIteration ?? 0;
        a.effect?.updateTiming({ iterations: (done ?? 0) + 1 });
        a.onfinish = () => {
          a.cancel();
          if (anims === current && current.every((x) => x.playState !== "running")) anims = [];
        };
      }
    };

    cleanups.push(
      listen(card, "pointerenter", play),
      listen(card, "pointerleave", settle),
      listen(card, "focus", play),
      listen(card, "blur", settle),
      () => {
        for (const a of anims) a.cancel();
        anims = [];
      },
    );
  }
  return () => runAll(cleanups);
}
