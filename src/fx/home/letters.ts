import { clamp, isSettled, newBody, stepLetter, type Body, type LetterParams } from "../physics";
import { listen, runAll, type Cleanup, type StyleJar } from "../dom";

/**
 * A heading as a row of springy letters. They dodge the cursor and tumble when they first appear.
 * With `broken`, one random letter obeys a different law: it leans a little and is pulled toward the cursor.
 *
 * The real heading stays in the page (for screen readers, search and copy-paste); only its ink is hidden
 * while the letters sit exactly on top of it. Push and reach scale with the heading's font size.
 */

export type LetterOptions = {
  /** One letter is pulled toward the cursor instead of pushed away. */
  broken: boolean;
  /** Finding the broken letter shows a note; nobody finding it earns one small wobble as a hint. */
  reward: boolean;
  /** When to play the opening tumble: on page load, when first scrolled into view, or never. */
  intro: "load" | "view" | "none";
  /** Which words to paint coral (index counts from 0; `count` is the number of words). */
  coral?: (word: string, index: number, count: number) => boolean;
};

/** Ready-made coral rules. */
export const CORAL = {
  /** "Broken" (or "broken") wherever it appears. */
  broken: (word: string) => /^broken$/i.test(word),
  /** The last word. */
  last: (_word: string, index: number, count: number) => index === count - 1,
};

const FOUND_NOTE = "You found the broken letter. Now find the broken law.";

const FONT_PROPS = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-stretch",
  "font-feature-settings",
  "font-variation-settings",
  "font-kerning",
  "text-rendering",
] as const;

type Letter = { span: HTMLSpanElement; cx: number; cy: number; body: Body; params: LetterParams; kickAt: number };

/** Each visible character of the heading with its on-screen box and word number, in reading order. */
function measureChars(el: HTMLElement): { ch: string; rect: DOMRect; word: number }[] {
  const out: { ch: string; rect: DOMRect; word: number }[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let word = 0;
  let inWord = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (/\s/.test(ch)) {
        if (inWord) word++;
        inWord = false;
        continue;
      }
      inWord = true;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) out.push({ ch, rect, word });
    }
  }
  return out;
}

/** The words of the heading, rebuilt from its measured characters. */
function wordsOf(chars: { ch: string; word: number }[]): string[] {
  const words: string[] = [];
  for (const { ch, word } of chars) words[word] = (words[word] ?? "") + ch;
  return words;
}

export function startLetters(el: HTMLElement, jar: StyleJar, opts: LetterOptions): Cleanup {
  const css = getComputedStyle(el);
  // Everything scales with the heading: a 60px title pushes hard and far, a 16px card title gently.
  const size = clamp(parseFloat(css.fontSize) / 60, 0.27, 1.2);
  const base: Omit<LetterParams, "restAngle" | "attract"> = {
    stiffness: 140,
    damping: 9,
    radius: 150 * Math.max(0.55, size),
    strength: 5600 * size,
    angularStiffness: 120,
    angularDamping: 11,
    spin: 2.4,
  };
  const kick = Math.max(0.35, size);

  const layer = document.createElement("div");
  layer.className = "fx-letters";
  layer.setAttribute("aria-hidden", "true");
  for (const prop of FONT_PROPS) layer.style.setProperty(prop, css.getPropertyValue(prop));

  let letters: Letter[] = [];
  let brokenFound = false;
  let introEnds = 0; // the opening tumble moves every letter, so it can't count as finding the broken one
  let knockedBrokenAt = -Infinity; // a tap right next to the broken letter (touch screens have no cursor)
  let noteTimer = 0;
  let raf = 0;
  let last = 0;
  let pointer: { x: number; y: number } | null = null; // viewport coordinates

  /** Queues the opening tumble: each letter is knocked up and spun, one after another. */
  const scheduleIntro = () => {
    const now = performance.now();
    letters.forEach((l, i) => (l.kickAt = now + 120 + i * 45));
    introEnds = now + 120 + letters.length * 45 + 1500;
  };

  /** Places one span over each character. Returns false if there is nothing to animate. */
  const build = (): boolean => {
    if (!el.isConnected) return false;
    const chars = measureChars(el);
    if (chars.length === 0) {
      layer.replaceChildren();
      letters = [];
      return false;
    }
    if (letters.length !== chars.length || letters.some((l, i) => l.span.textContent !== chars[i]!.ch)) {
      layer.replaceChildren();
      const broken = opts.broken ? Math.floor(Math.random() * chars.length) : -1;
      const words = wordsOf(chars);
      letters = chars.map(({ ch, word }, i) => {
        const span = document.createElement("span");
        span.textContent = ch;
        if (opts.coral?.(words[word] ?? "", word, words.length)) span.classList.add("fx-coral");
        layer.appendChild(span);
        const attract = i === broken;
        if (attract) span.dataset.broken = "";
        return { span, cx: 0, cy: 0, body: newBody(), params: { ...base, attract, restAngle: attract ? 7 : 0 }, kickAt: 0 };
      });
    }
    layer.style.color = getComputedStyle(el).color;
    chars.forEach(({ rect }, i) => {
      const l = letters[i]!;
      const left = rect.left + window.scrollX;
      const top = rect.top + window.scrollY;
      const s = l.span.style;
      s.left = `${left}px`;
      s.top = `${top}px`;
      s.width = `${rect.width}px`;
      s.height = `${rect.height}px`;
      s.lineHeight = `${rect.height}px`;
      l.cx = left + rect.width / 2;
      l.cy = top + rect.height / 2;
    });
    return true;
  };

  if (!build()) return () => {};
  document.body.appendChild(layer);
  // Hide the heading's ink only (its colour stays readable for the letters and for a theme switch).
  jar.set(el, "-webkit-text-fill-color", "transparent");

  /** A small note under the broken letter for a few seconds. */
  const showNote = (l: Letter) => {
    const note = document.createElement("div");
    note.className = "fx-found-note";
    note.textContent = FOUND_NOTE;
    layer.appendChild(note);
    const half = note.offsetWidth / 2;
    const minX = window.scrollX + 12 + half;
    const maxX = window.scrollX + document.documentElement.clientWidth - 12 - half;
    note.style.left = `${Math.min(maxX, Math.max(minX, l.cx))}px`;
    note.style.top = `${l.cy + (parseFloat(l.span.style.height) || 0) / 2 + 6}px`;
    requestAnimationFrame(() => note.classList.add("fx-found-note--on"));
    noteTimer = window.setTimeout(() => {
      note.classList.remove("fx-found-note--on");
      noteTimer = window.setTimeout(() => note.remove(), 400);
    }, 4200);
  };

  const cursorNear = () => {
    if (!pointer) return false;
    const px = pointer.x + window.scrollX;
    const py = pointer.y + window.scrollY;
    return letters.some((l) => Math.hypot(l.cx + l.body.x - px, l.cy + l.body.y - py) < base.radius + 40);
  };

  const frame = (t: number) => {
    const dt = Math.min(1 / 30, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    const px = pointer ? pointer.x + window.scrollX : 0;
    const py = pointer ? pointer.y + window.scrollY : 0;
    let moving = false;
    for (const l of letters) {
      if (l.kickAt && t >= l.kickAt) {
        l.kickAt = 0;
        l.body.vy -= (260 + Math.random() * 240) * kick;
        l.body.vx += (Math.random() - 0.5) * 220 * kick;
        l.body.va += (Math.random() - 0.5) * 320;
      }
      if (l.kickAt) moving = true;
      const cursor = pointer ? { x: px - l.cx, y: py - l.cy } : null;
      stepLetter(l.body, cursor, l.params, dt / 2);
      stepLetter(l.body, cursor, l.params, dt / 2);
      const { x, y, a } = l.body;
      l.span.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${a.toFixed(2)}deg)`;
      if (!isSettled(l.body, l.params.restAngle)) moving = true;
      const pulled = cursor || t - knockedBrokenAt < 900;
      if (l.params.attract && !brokenFound && pulled && t > introEnds && Math.hypot(x, y) > 14 * size) {
        // Someone found the letter that breaks the rule.
        brokenFound = true;
        l.span.classList.add("fx-found");
        if (opts.reward) showNote(l);
      }
    }
    if (moving || cursorNear()) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      last = 0;
    }
  };

  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const rebuild = () => {
    if (build()) wake();
  };

  /** A tap or click near the heading knocks the nearby letters (the broken one the other way). */
  const knock = (clientX: number, clientY: number) => {
    const px = clientX + window.scrollX;
    const py = clientY + window.scrollY;
    let hit = false;
    for (const l of letters) {
      const dx = l.cx + l.body.x - px;
      const dy = l.cy + l.body.y - py;
      const d = Math.hypot(dx, dy) || 1;
      if (d > base.radius) continue;
      const push = 900 * kick * (1 - d / base.radius) * (l.params.attract ? -1 : 1);
      l.body.vx += (dx / d) * push;
      l.body.vy += (dy / d) * push - 160 * kick;
      l.body.va += (Math.random() - 0.5) * 420;
      if (l.params.attract) knockedBrokenAt = performance.now();
      hit = true;
    }
    if (hit) wake();
  };

  let stopped = false;
  const cleanups: Cleanup[] = [];

  // Keep the letters on the heading when anything moves it: its own size, its text, or the page's layout.
  const ro = new ResizeObserver(rebuild);
  ro.observe(el);
  ro.observe(document.body);
  const mo = new MutationObserver(rebuild);
  mo.observe(el, { subtree: true, childList: true, characterData: true });
  cleanups.push(() => ro.disconnect(), () => mo.disconnect());
  void document.fonts?.ready.then(() => {
    if (!stopped) rebuild();
  });

  if (opts.intro === "load") scheduleIntro();
  if (opts.intro === "view") {
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      io.disconnect();
      scheduleIntro();
      wake();
    }, { threshold: 0.6 });
    io.observe(el);
    cleanups.push(() => io.disconnect());
  }

  cleanups.push(
    listen(window, "pointermove", (e) => {
      if (e.pointerType === "touch") return;
      pointer = { x: e.clientX, y: e.clientY };
      if (raf || cursorNear()) wake();
    }, { passive: true }),
    listen(document.documentElement, "pointerleave", () => {
      pointer = null;
      wake();
    }),
    listen(window, "pointerdown", (e) => knock(e.clientX, e.clientY), { passive: true }),
    listen(window, "scroll", () => {
      if (pointer) wake();
    }, { passive: true }),
    listen(window, "resize", rebuild),
  );

  // Nobody found the broken letter after a while? It gives one small wobble as a hint.
  if (opts.broken && opts.reward) {
    const tease = window.setTimeout(() => {
      const broken = letters.find((l) => l.params.attract);
      if (!broken || brokenFound) return;
      broken.body.va += 240;
      broken.body.vy -= 90 * kick;
      wake();
    }, Math.max(0, introEnds - performance.now()) + 8000);
    cleanups.push(() => clearTimeout(tease));
  }

  wake();

  return () => {
    stopped = true;
    clearTimeout(noteTimer);
    cancelAnimationFrame(raf);
    runAll(cleanups);
    layer.remove();
    jar.reset(el);
  };
}

/**
 * Gives every heading that matches `select` the letter treatment, including headings that appear
 * later (the lab renders after a loading skeleton) and dropping ones that leave the page.
 */
export function watchHeadings(select: () => HTMLElement[], jar: StyleJar, optsFor: (el: HTMLElement) => LetterOptions): Cleanup {
  const active = new Map<HTMLElement, Cleanup>();
  let scheduled = 0;
  const sync = () => {
    scheduled = 0;
    const current = new Set(select());
    for (const [el, stop] of active) {
      if (!current.has(el) || !el.isConnected) {
        stop();
        active.delete(el);
      }
    }
    for (const el of current) if (!active.has(el)) active.set(el, startLetters(el, jar, optsFor(el)));
  };
  const main = document.querySelector("main") ?? document.body;
  const mo = new MutationObserver(() => {
    if (!scheduled) scheduled = requestAnimationFrame(sync);
  });
  mo.observe(main, { subtree: true, childList: true });
  sync();
  return () => {
    mo.disconnect();
    cancelAnimationFrame(scheduled);
    for (const stop of active.values()) stop();
    active.clear();
  };
}
