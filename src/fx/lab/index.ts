import { FX_CONFIG } from "../config";
import { startBackdrop } from "../backdrop";
import { StyleJar, hasFinePointer, listen, markRoot, runAll, waitFor, type Cleanup } from "../dom";
import { CORAL, watchHeadings } from "../home/letters";
import { startProbe } from "../home/probe";
import { revealGroups } from "../home/reveal";
import { burst, stopBursts } from "./burst";
import { startLiveFeedback } from "./live";

/**
 * Lab-page button effects, attached by listening on the document. No lab component is edited:
 * the effects use the Web Animations API, which never touches the buttons' own styles.
 */

const BUTTON = "button, [role='button'], input[type='submit'], input[type='button']";
const EASE = "cubic-bezier(.2,.8,.2,1)";

function buttonFrom(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const btn = target.closest<HTMLElement>(BUTTON);
  return btn && btn.closest("main") ? btn : null;
}

function isLive(btn: HTMLElement): boolean {
  if ((btn as HTMLButtonElement).disabled || btn.getAttribute("aria-disabled") === "true") return false;
  return !btn.closest("fieldset:disabled");
}

const ripples = new Set<HTMLElement>();

/** A circle of the button's text colour that spreads from where it was pressed, clipped to its shape. */
function ripple(btn: HTMLElement, x: number, y: number) {
  const r = btn.getBoundingClientRect();
  const css = getComputedStyle(btn);
  const box = document.createElement("div");
  box.className = "fx-ripple";
  box.setAttribute("aria-hidden", "true");
  Object.assign(box.style, {
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    borderRadius: css.borderRadius,
    color: css.color,
  });
  const size = 2 * Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y));
  const wave = document.createElement("span");
  Object.assign(wave.style, {
    left: `${x - r.left - size / 2}px`,
    top: `${y - r.top - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
  });
  box.appendChild(wave);
  document.body.appendChild(box);
  ripples.add(box);
  const anim = wave.animate([{ transform: "scale(0)", opacity: 0.32 }, { transform: "scale(1)", opacity: 0 }], { duration: 560, easing: EASE });
  anim.onfinish = () => {
    box.remove();
    ripples.delete(box);
  };
}

const squash = (el: HTMLElement) =>
  el.animate([{ scale: "1" }, { scale: "0.96", offset: 0.35 }, { scale: "1" }], { duration: 320, easing: "ease-out" });

const pop = (el: HTMLElement) =>
  el.animate([{ scale: "1" }, { scale: "1.08", offset: 0.4 }, { scale: "1" }], { duration: 340, easing: EASE });

export function startLabFx(): Cleanup {
  const cfg = FX_CONFIG.lab;
  const hovers = new Map<HTMLElement, Animation>();

  const unhover = (btn: HTMLElement) => {
    const anim = hovers.get(btn);
    if (!anim) return;
    hovers.delete(btn);
    anim.reverse();
    anim.addEventListener("finish", () => anim.cancel(), { once: true });
  };

  const cleanups: Cleanup[] = [markRoot("lab")];

  if (cfg.hover) {
    cleanups.push(
      listen(document, "pointerover", (e) => {
        if (e.pointerType !== "mouse") return;
        const btn = buttonFrom(e.target);
        if (!btn || hovers.has(btn) || !isLive(btn)) return;
        hovers.set(btn, btn.animate([{ translate: "0 0" }, { translate: "0 -2px" }], { duration: 180, easing: EASE, fill: "forwards" }));
      }),
      listen(document, "pointerout", (e) => {
        const btn = buttonFrom(e.target);
        if (!btn || (e.relatedTarget instanceof Node && btn.contains(e.relatedTarget))) return;
        unhover(btn);
      }),
      // A button that becomes disabled while hovered (e.g. the Run button in the final test) settles back.
      listen(document, "click", () => {
        for (const btn of [...hovers.keys()]) if (!btn.isConnected || !isLive(btn)) unhover(btn);
      }),
      () => {
        for (const anim of hovers.values()) anim.cancel();
        hovers.clear();
      },
    );
  }

  if (cfg.press) {
    cleanups.push(
      listen(document, "pointerdown", (e) => {
        const btn = buttonFrom(e.target);
        if (!btn || !isLive(btn) || e.button !== 0) return;
        ripple(btn, e.clientX, e.clientY);
        squash(btn);
      }),
      // Keyboard presses (Enter or Space) arrive as clicks with no pointer: ripple from the centre.
      listen(document, "click", (e) => {
        if (e.detail !== 0) return;
        const btn = buttonFrom(e.target);
        if (!btn || !isLive(btn)) return;
        const r = btn.getBoundingClientRect();
        ripple(btn, r.left + r.width / 2, r.top + r.height / 2);
        squash(btn);
      }),
      () => {
        for (const box of ripples) box.remove();
        ripples.clear();
      },
    );
  }

  if (cfg.chips) {
    cleanups.push(
      listen(document, "change", (e) => {
        const input = e.target;
        if (!(input instanceof HTMLInputElement) || input.type !== "radio" || !input.closest("main")) return;
        const chip = input.nextElementSibling;
        if (chip instanceof HTMLElement) pop(chip);
      }),
    );
  }

  if (cfg.runBurst) {
    cleanups.push(
      // The experiment form's submit is a run (keyboard Enter included). Read only; never cancels it.
      listen(document, "submit", (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement) || !form.closest("#experiment")) return;
        const run = form.querySelector<HTMLButtonElement>("button[type='submit']");
        if (run && !run.disabled) burst(run.getBoundingClientRect());
      }, { capture: true }),
      stopBursts,
    );
  }

  if (cfg.liveFeedback) cleanups.push(startLiveFeedback());

  // The same atmosphere as the home page, kept calm: no cursor trail, and nothing moves near the controls.
  const jar = new StyleJar();
  cleanups.push(() => jar.resetAll());
  if (hasFinePointer() && cfg.probe) cleanups.push(startProbe({ trail: false }));
  if (cfg.backdrop) cleanups.push(startBackdrop(jar));
  if (cfg.heading) {
    cleanups.push(
      watchHeadings(() => [...document.querySelectorAll<HTMLElement>("main h1")], jar, () => ({
        broken: false,
        reward: false,
        intro: "load",
        coral: cfg.coralText ? CORAL.broken : undefined,
      })),
    );
  }
  if (cfg.coralText) cleanups.push(markRoot("coral"));
  if (cfg.reveal) {
    // The lab first shows a loading skeleton; its cards rise in once the real lab is there.
    cleanups.push(
      waitFor(
        () => document.querySelector<HTMLElement>("#experiment"),
        // Only the cards in view when the lab opens rise in; the rest are simply there when students scroll.
        () => cleanups.push(revealGroups([[...document.querySelectorAll<HTMLElement>("main section")]], jar, 70, 900)),
        8000,
      ),
    );
  }

  return () => runAll(cleanups);
}
