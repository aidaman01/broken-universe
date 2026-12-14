# Visual effects (`src/fx`)

Optional motion on top of the app. Nothing in the app depends on this folder, and no app component was edited to add it.

## What it does

**Coral.** The effects add a second colour, coral, next to the app's indigo. In text it uses `--fx-coral` (`#bf3d1d` light, `#ff8a6b` dark), which passes WCAG AA (4.5:1) on every page and card background in both themes. Glows and shapes use the brighter `--fx-coral-glow`. Coral text: "Broken" in the home title, the last word of "How it works" and "Choose a world", "broken" in the lab title, the last word of the teacher title, small labels ("Briefing", "Focus next lesson", "Final test", tour steps), page labels ("Planet Kepler-7 · Drop Tower", "Teacher view"), "Or pick a world" and the cards' "Start a mystery →". Turn the text part off with `coralText` in `config.ts`.

**Every page**

- **Logo.** The header logo becomes a small 3D planet (`planet.ts`, drawn on a canvas) that spins on its own axis, with a glowing crack, a particle ring and a moon. Hovering the brand name spins it up. The original `<Logo />` is hidden while this runs, never changed.

**Start page (`/`)**

- **Large 3D logo.** A big version of the planet (up to 620px) sits to the right of the title, leaning into the page margin when there is one (centred above the title on screens narrower than 768px). Coral runs through it: the magma-glowing cracks, a sunset glow behind its night side, coral grains near the ring's break, debris that leaves the break glowing and cools as it drifts, the wrong-way moon and every other glint. The planet spins on its tilted axis: cloud bands, craters, a storm and two cracks glowing like magma turn across its face. Its ring is ~900 particles with a snapped gap that sheds debris, and the moons pass in front of and behind the planet. One outlined moon orbits the wrong way and leaves a faint trail. The scene tilts toward the cursor in three layers of depth, and everything turns faster when the cursor comes close.
- **Night sky.** The hero's grid of dots is replaced by a live sky (`stars.ts`): stars at random places with different sizes, brightness and tints, soft glows on the bright ones, cross-shaped glints on the brightest, twinkling, depth when the cursor moves, and the odd shooting star.
- **World cards.** While the cursor is on a card (or it has keyboard focus), its picture plays its physics: the Drop Tower ball falls and bounces, the pendulum swings, the ramp block slides down. Leaving the card lets the current swing finish, then it settles.
- **Title letters.** The letters of "Broken Universe" tumble in on load and dodge the cursor. One random letter obeys a different law: it leans a little and is *pulled toward* the cursor. Once someone pulls it (or taps right next to it), it turns the accent colour and a short note says "You found the broken letter. Now find the broken law." If nobody finds it within about 9 seconds, it gives one small wobble as a hint. Click or tap near the title to knock the letters.
- **Headings.** "How it works" and "Choose a world" get the same springy letters (no broken one). They tumble when they first scroll into view.
- **How it works.** Each card has a small looping illustration: a ball accelerating down a tower (its strobe ghosts get further apart), a question bubble with a popping "?", and three predictions landing on a target before a check mark draws. The step numbers light up in turn, 1 → 2 → 3, and a card glows when hovered.
- **Scroll reveal.** The steps and world cards rise into place, one after another, as they scroll into view.
- **Probe.** A ring, a dot and a strobe trail follow the cursor. Over a button or link, the ring wraps around it. The normal cursor stays visible.
- **Glow.** A soft glow follows the cursor across the hero.
- **Cards.** The world cards tilt toward the cursor, with a shine that follows it.
- **Magnetic buttons.** The two hero buttons lean toward the cursor.

**Lab (`/lab/...`)**, kept calm so it never competes with the experiment:

- The page title gets the springy letters. The cursor ring follows without a trail. A starry sky (two layers of real-looking stars that twinkle out of step) and a cursor glow sit behind the cards.
- The cards in view rise in once when the lab opens; everything below is simply there when you scroll.
- Every enabled button lifts on hover, and ripples and squashes when pressed (keyboard presses too). Option chips (colour, size) pop when picked.
- **Run experiment** throws a short shower of balls that fall and are gone in about a second.
- **Each result lands visibly.** The new row in the run log flashes and its results slide in, the "N runs so far" counter pops, and when the coach asks a new question its card pulses and the bulb wiggles. Nothing already on screen when the lab opens is animated.

**Teacher view (`/teacher`)**

- Every heading gets the springy letters. Cursor ring with trail, and the starry-sky backdrop.
- Cards rise in as they scroll into view, the student table's rows fade in one by one, and "Passed the final test" counts up to its number (then shows the exact original text).

The probe, sky, cards, magnets and backdrop glow need a mouse or trackpad. On touch screens the letters, logo, reveals and lab feedback still run. Nothing runs at all for people who have *reduce motion* turned on.

## How it is wired in

Two lines in `src/app/layout.tsx`:

```tsx
import { FxLayer } from "@/fx";
...
<FxLayer />
```

`FxLayer` renders nothing. On each page it adds its own elements next to the page and listens for pointer events on the document. When it changes one of the app's elements (hiding a heading's ink under its letters, a card's tilt, the original logo), it remembers the old value and puts it back when you leave the page. Lab buttons are animated with the Web Animations API, so their styles are never touched. `fx.css` only styles the app's elements while `<html data-fx>` is set.

If an effect can't find what it's looking for (say, someone renames the hero section), it does nothing, and an effect that throws is skipped rather than breaking the page.

## Turn it off (no code change)

| How | Scope |
| --- | --- |
| Add `?fx=off` to any URL (`?fx=on` to undo) | This browser tab |
| Set `NEXT_PUBLIC_FX=off` in `.env.local` and restart `npm run dev` | Everyone using that build |
| Set one flag to `false` in `src/fx/config.ts` | One effect |

## Remove it completely

1. Delete the folder `src/fx`.
2. In `src/app/layout.tsx`, delete the line `import { FxLayer } from "@/fx";` and the line `<FxLayer />`.

That's all. `tests/fx/removable.test.ts` keeps it that way: it fails if any other file starts importing from `src/fx`, or if `src/fx` starts importing app code. It also passes with the folder deleted, so you can keep it or delete it too.
