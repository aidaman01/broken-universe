import type { Cleanup, StyleJar } from "../dom";

/**
 * "How it works": each step card gets a small looping illustration in its corner, the step numbers
 * light up one after another (1 → 2 → 3), and a card brightens and speeds up its animation on hover.
 * The illustrations are added next to the cards' own content and removed again on cleanup.
 */

const ART = [
  // 1. Experiment: a ball drops down a tower, bounces and settles; a strobe ghost shows where it was.
  `<svg viewBox="0 0 64 56" aria-hidden="true" focusable="false">
     <line x1="6" y1="51" x2="58" y2="51" class="fx-art-line" />
     <rect x="20" y="5" width="12" height="46" rx="2" class="fx-art-line" />
     <line x1="32" y1="15" x2="36" y2="15" class="fx-art-faint" />
     <line x1="32" y1="25" x2="36" y2="25" class="fx-art-faint" />
     <line x1="32" y1="35" x2="36" y2="35" class="fx-art-faint" />
     <circle cx="47" cy="12" r="2.4" class="fx-art-ghost fx-art-ghost--1" />
     <circle cx="47" cy="22" r="2.4" class="fx-art-ghost fx-art-ghost--2" />
     <circle cx="47" cy="36" r="2.4" class="fx-art-ghost fx-art-ghost--3" />
     <circle cx="47" cy="10" r="4.5" class="fx-art-fill fx-art-drop" />
   </svg>`,
  // 2. Get coached: a question bubble bobs, its "?" pops, and the bulb's rays pulse.
  `<svg viewBox="0 0 64 56" aria-hidden="true" focusable="false">
     <g class="fx-art-bob">
       <path d="M18 8 h34 a6 6 0 0 1 6 6 v16 a6 6 0 0 1 -6 6 h-20 l-8 7 v-7 h-6 a6 6 0 0 1 -6 -6 v-16 a6 6 0 0 1 6 -6 z" class="fx-art-line fx-art-soft" />
       <text x="35" y="28" text-anchor="middle" class="fx-art-q">?</text>
     </g>
     <g class="fx-art-rays">
       <line x1="8" y1="40" x2="4" y2="44" class="fx-art-line" />
       <line x1="10" y1="47" x2="5" y2="50" class="fx-art-line" />
       <line x1="16" y1="49" x2="15" y2="54" class="fx-art-line" />
     </g>
   </svg>`,
  // 3. Prove it: three predictions land on a target, then a check mark draws.
  `<svg viewBox="0 0 64 56" aria-hidden="true" focusable="false">
     <circle cx="28" cy="28" r="22" class="fx-art-line" />
     <circle cx="28" cy="28" r="14" class="fx-art-faint" />
     <circle cx="28" cy="28" r="6" class="fx-art-line fx-art-soft" />
     <circle cx="27" cy="26" r="2.6" class="fx-art-fill fx-art-hit fx-art-hit--1" />
     <circle cx="31" cy="30" r="2.6" class="fx-art-fill fx-art-hit fx-art-hit--2" />
     <circle cx="24" cy="31" r="2.6" class="fx-art-fill fx-art-hit fx-art-hit--3" />
     <path d="M44 40 l6 6 l11 -14" class="fx-art-check" />
   </svg>`,
];

export function startSteps(jar: StyleJar): Cleanup {
  const items = [...document.querySelectorAll<HTMLElement>("section[aria-labelledby='how-heading'] ol > li")];
  const added: HTMLElement[] = [];
  items.forEach((li, i) => {
    const markup = ART[i];
    if (!markup) return;
    const art = document.createElement("div");
    art.className = "fx-step-art";
    art.setAttribute("aria-hidden", "true");
    art.innerHTML = markup;
    li.appendChild(art);
    added.push(art);
    jar.set(li, "--fx-step", String(i));
  });
  return () => {
    for (const art of added) art.remove();
    for (const li of items) jar.reset(li);
  };
}
