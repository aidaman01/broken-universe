import type { Cleanup } from "../dom";

/**
 * Makes each result land visibly. Watches the lab (read-only) and, when something new appears:
 * - the new row in the run log flashes and its results slide in,
 * - the "N runs so far" counter pops,
 * - a new coach question makes the coach card pulse and its bulb wiggle, so students notice it.
 * Nothing that is already on screen when the lab opens is animated.
 */

const COACH = "section[aria-labelledby='coach-title']";

function accent(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#6366f1";
}

function runCount(main: HTMLElement): { el: HTMLElement; n: number } | null {
  for (const p of main.querySelectorAll<HTMLElement>("p")) {
    const m = /(\d+) runs? so far/.exec(p.textContent ?? "");
    if (m) return { el: p, n: Number(m[1]) };
  }
  return null;
}

function newestRow(): { el: HTMLTableRowElement; n: number } | null {
  const row = document.querySelector<HTMLTableRowElement>("#log tbody tr");
  const m = /#(\d+)/.exec(row?.querySelector("th")?.textContent ?? "");
  return row && m ? { el: row, n: Number(m[1]) } : null;
}

function coachQuestion(): { el: HTMLElement; text: string } | null {
  const card = document.querySelector<HTMLElement>(COACH);
  // A question is showing when the card offers "Dismiss".
  if (!card || !card.querySelector("button")) return null;
  return { el: card, text: card.querySelector("[aria-live]")?.textContent?.trim() ?? "" };
}

export function startLiveFeedback(): Cleanup {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return () => {};

  let ready = false; // the lab has rendered at least once (it starts as a loading skeleton)
  let lastCount: number | null = null;
  let lastRow: number | null = null;
  let lastQuestion: string | null = null;
  let lastPulse = 0;
  let scheduled = 0;

  const check = () => {
    scheduled = 0;
    const count = runCount(main);
    const row = newestRow();
    const question = coachQuestion();

    if (ready) {
      if (count && lastCount !== null && count.n > lastCount) {
        count.el.animate([{ scale: "1" }, { scale: "1.14", offset: 0.3 }, { scale: "1" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
      if (row && row.n !== lastRow) {
        row.el.animate([{ backgroundColor: `color-mix(in srgb, ${accent()} 30%, transparent)`, offset: 0 }], { duration: 1400, easing: "ease-out" });
        row.el.querySelectorAll<HTMLElement>("td.text-right").forEach((cell, i) =>
          cell.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 380, delay: 120 + i * 80, easing: "ease-out", fill: "backwards" }),
        );
      }
      // The AI may re-word a question a moment after it appears; one pulse is enough.
      const now = performance.now();
      if (question && question.text !== lastQuestion && now - lastPulse > 2500) {
        lastPulse = now;
        const ring = `color-mix(in srgb, ${accent()} 45%, transparent)`;
        question.el.animate([{ boxShadow: `0 0 0 0 ${ring}` }, { boxShadow: "0 0 0 12px transparent" }], { duration: 900, iterations: 2, easing: "ease-out" });
        question.el.querySelector<HTMLElement>("span[aria-hidden]")?.animate(
          [{ rotate: "0deg" }, { rotate: "-16deg" }, { rotate: "12deg" }, { rotate: "-6deg" }, { rotate: "0deg" }],
          { duration: 700, easing: "ease-in-out" },
        );
      }
    }

    if (count) ready = true;
    lastCount = count?.n ?? lastCount;
    lastRow = row?.n ?? null;
    lastQuestion = question?.text ?? null;
  };

  const mo = new MutationObserver(() => {
    if (!scheduled) scheduled = requestAnimationFrame(check);
  });
  mo.observe(main, { subtree: true, childList: true, characterData: true });
  check();

  return () => {
    mo.disconnect();
    cancelAnimationFrame(scheduled);
  };
}
