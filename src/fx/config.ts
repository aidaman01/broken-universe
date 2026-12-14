/**
 * Settings for the visual-effects layer (src/fx).
 *
 * Everything in src/fx is decoration. The app works exactly the same without it,
 * and src/fx/README.md explains how to switch it off or delete it.
 */
export const FX_CONFIG = {
  /** Master switch. Set NEXT_PUBLIC_FX=off in .env.local to turn every effect off without touching code. */
  enabled: process.env.NEXT_PUBLIC_FX !== "off",
  site: {
    /** The header logo as a small 3D planet that spins on its axis (every page). */
    logo: true,
  },
  home: {
    /** A large 3D planet logo to the right of the hero title, spinning on its axis. */
    heroLogo: true,
    /** A real-looking night sky in the hero (instead of the dot grid), with depth and the odd shooting star. */
    stars: true,
    /** World cards: the little picture plays its physics while the cursor is on the card. */
    worldArt: true,
    /** Coral accents in text: "Broken" in the title, the last word of section headings, the badge dot, links on the cards. */
    coralText: true,
    /** Title letters dodge the cursor. One random "broken" letter is pulled toward it instead. */
    letters: true,
    /** Finding the broken letter shows a short note. If nobody finds it, it gives one small wobble as a hint. */
    lettersReward: true,
    /** "How it works" and "Choose a world" get the same springy letters (no broken one). */
    headings: true,
    /** "How it works" cards: a small looping illustration each, and step numbers that light up in turn. */
    steps: true,
    /** "How it works" steps and world cards rise into place as you scroll to them. */
    reveal: true,
    /** A ring and a strobe-photo trail follow the cursor and wrap around buttons and links. */
    probe: true,
    /** A soft glow follows the cursor behind the hero. */
    sky: true,
    /** World cards tilt toward the cursor. */
    cards: true,
    /** The hero buttons lean toward the cursor. */
    magnetic: true,
  },
  lab: {
    /** The page title gets the springy letters. */
    heading: true,
    /** Coral accents in text: "broken" in the title, the page label ("Planet Kepler-7 · …"), "Briefing" and other small labels. */
    coralText: true,
    /** The cursor ring (without the trail, so it stays calm while students work). */
    probe: true,
    /** A starry sky and cursor glow behind the lab. */
    backdrop: true,
    /** The lab's cards rise into place when the lab opens. */
    reveal: true,
    /** Buttons lift when hovered. */
    hover: true,
    /** Buttons ripple and squash when pressed. */
    press: true,
    /** Option chips (colour, size, ...) pop when picked. */
    chips: true,
    /** "Run experiment" throws a short shower of falling balls. */
    runBurst: true,
    /** Each result lands visibly: the new log row flashes, the run count pops, a new coach question pulses. */
    liveFeedback: true,
  },
  teacher: {
    /** Every heading gets the springy letters. */
    headings: true,
    /** Coral accents in text: the title's last word, the "Teacher view" label and "Focus next lesson". */
    coralText: true,
    /** The cursor ring and trail. */
    probe: true,
    /** A starry sky and cursor glow behind the page. */
    backdrop: true,
    /** Cards rise into place, and the student table's rows fade in one by one. */
    reveal: true,
    /** "Passed the final test" counts up to its number. */
    countUp: true,
  },
};
