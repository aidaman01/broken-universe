import { FX_CONFIG } from "../config";
import { StyleJar, hasFinePointer, markRoot, runAll, waitFor, type Cleanup } from "../dom";
import { startHeroLogo } from "../logo";
import { startHeroStars } from "../stars";
import { CORAL, watchHeadings } from "./letters";
import { startProbe } from "./probe";
import { startReveal } from "./reveal";
import { startCardTilt, startMagnetic, startSky } from "./scene";
import { startSteps } from "./steps";
import { startWorldArt } from "./worlds";

/**
 * Start-page effects. Each one looks for the page's own elements and quietly does nothing
 * if they are not there, so a change to the home page can never break on account of these.
 */
export function startHomeFx(): Cleanup {
  const cfg = FX_CONFIG.home;
  const fine = hasFinePointer();
  const jar = new StyleJar();
  const cleanups: Cleanup[] = [markRoot("home"), () => jar.resetAll()];
  if (cfg.coralText) cleanups.push(markRoot("coral"));

  cleanups.push(
    waitFor(
      () => document.querySelector<HTMLElement>("main .starfield h1"),
      (h1) => {
        const hero = h1.closest<HTMLElement>(".starfield");
        // The hero logo makes room for itself first, so the title letters are measured where they end up.
        if (hero && cfg.stars) cleanups.push(startHeroStars(hero));
        if (hero && cfg.heroLogo) cleanups.push(markRoot("hero-logo"), startHeroLogo(hero));
        if (cfg.letters || cfg.headings) {
          cleanups.push(
            watchHeadings(
              () => [
                ...(cfg.letters ? [h1] : []),
                ...(cfg.headings ? [...document.querySelectorAll<HTMLElement>("main section > div > h2, main section > h2")] : []),
              ],
              jar,
              (el) =>
                el === h1
                  ? { broken: true, reward: cfg.lettersReward, intro: "load", coral: cfg.coralText ? CORAL.broken : undefined }
                  : { broken: false, reward: false, intro: "view", coral: cfg.coralText ? CORAL.last : undefined },
            ),
          );
        }
        if (hero && fine && cfg.sky) cleanups.push(startSky(hero, jar));
        if (hero && fine && cfg.magnetic) cleanups.push(startMagnetic([...hero.querySelectorAll<HTMLElement>("a")], jar));
        if (cfg.steps) cleanups.push(markRoot("steps"), startSteps(jar));
        if (cfg.worldArt) cleanups.push(startWorldArt());
        if (cfg.reveal) cleanups.push(startReveal(jar));
      },
    ),
  );
  if (fine && cfg.probe) cleanups.push(startProbe());
  if (fine && cfg.cards) cleanups.push(startCardTilt(jar));

  return () => runAll(cleanups);
}
