/** DOM helpers shared by the effects. Nothing here is used by the rest of the app. */

export type Cleanup = () => void;

/** Runs `onFound` once `find` returns an element, checking every frame for up to `maxMs`. */
export function waitFor<T extends Element>(find: () => T | null, onFound: (el: T) => void, maxMs = 4000): Cleanup {
  let raf = 0;
  const start = performance.now();
  const tick = () => {
    raf = 0;
    const el = find();
    if (el) return onFound(el);
    if (performance.now() - start < maxMs) raf = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(raf);
}

/**
 * Remembers the inline style each effect changes on the app's own elements,
 * so it can put back exactly what was there before.
 */
export type Styled = HTMLElement | SVGElement;

export class StyleJar {
  private saved = new Map<Styled, Map<string, string>>();

  set(el: Styled, prop: string, value: string): void {
    let props = this.saved.get(el);
    if (!props) {
      props = new Map();
      this.saved.set(el, props);
    }
    if (!props.has(prop)) props.set(prop, el.style.getPropertyValue(prop));
    el.style.setProperty(prop, value);
  }

  reset(el: Styled): void {
    const props = this.saved.get(el);
    if (!props) return;
    for (const [prop, value] of props) {
      if (value) el.style.setProperty(prop, value);
      else el.style.removeProperty(prop);
    }
    this.saved.delete(el);
  }

  resetAll(): void {
    for (const el of [...this.saved.keys()]) this.reset(el);
  }
}

/** Adds a token to <html data-fx="...">, which fx.css uses to switch its rules on. */
export function markRoot(token: string): Cleanup {
  const root = document.documentElement;
  const read = () => new Set((root.dataset.fx ?? "").split(" ").filter(Boolean));
  const tokens = read();
  tokens.add(token);
  root.dataset.fx = [...tokens].join(" ");
  return () => {
    const now = read();
    now.delete(token);
    if (now.size) root.dataset.fx = [...now].join(" ");
    else delete root.dataset.fx;
  };
}

/** A mouse or trackpad that can hover. Touch screens get the lighter effects only. */
export const hasFinePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function div(className: string, parent?: HTMLElement): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  parent?.appendChild(el);
  return el;
}

/** Adds an event listener and returns the function that removes it. */
export function listen<K extends keyof DocumentEventMap>(
  target: Document | Window | HTMLElement,
  type: K,
  handler: (e: DocumentEventMap[K]) => void,
  options?: AddEventListenerOptions,
): Cleanup {
  target.addEventListener(type, handler as EventListener, options);
  return () => target.removeEventListener(type, handler as EventListener, options);
}

/** Calls each cleanup in reverse order (last started, first stopped). */
export function runAll(cleanups: Cleanup[]): void {
  for (const c of cleanups.splice(0).reverse()) c();
}
