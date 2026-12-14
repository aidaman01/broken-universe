import Link from "next/link";
import { WorldArt } from "@/components/WorldArt";
import { HOW_IT_WORKS, SITE, WORLD_CARDS } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <section className="starfield">
        <div className="mx-auto max-w-5xl px-5 pb-16 pt-14 sm:pb-24 sm:pt-20">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            One law of physics is broken. Can you find it?
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">{SITE.name}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">{SITE.pitch}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/lab/drop-tower?mode=judge"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-6 text-base font-semibold text-accent-ink shadow-sm transition hover:bg-accent-strong"
            >
              Try it in 60 seconds (judge mode)
            </Link>
            <a
              href="#worlds"
              className="inline-flex min-h-12 items-center justify-center rounded-xl px-4 text-base font-medium text-accent hover:underline"
            >
              Or pick a world
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-heading" className="mx-auto max-w-5xl px-5 py-14 sm:py-20">
        <h2 id="how-heading" className="text-2xl font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-3">
          {HOW_IT_WORKS.map((step, i) => (
            <li key={step.title} className="rounded-2xl border border-border bg-surface p-6">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent"
                aria-hidden="true"
              >
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="worlds" aria-labelledby="worlds-heading" className="border-t border-border/70 bg-surface-2/60">
        <div className="mx-auto max-w-5xl px-5 py-14 sm:py-20">
          <h2 id="worlds-heading" className="text-2xl font-semibold tracking-tight">
            Choose a world
          </h2>
          <p className="mt-2 text-muted">Each visit hides a new broken law with new constants. Now and then nothing is broken at all, so check before you claim.</p>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WORLD_CARDS.map((world) => (
              <li key={world.id}>
                <Link
                  href={`/lab/${world.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-6 transition hover:border-accent"
                >
                  <WorldArt id={world.id} className="h-24 w-32 text-accent" />
                  <h3 className="mt-4 text-lg font-semibold">{world.name}</h3>
                  <p className="mt-1 text-muted">{world.teaser}</p>
                  <p className="mt-4 text-sm text-muted">
                    <span className="sr-only">Controls: </span>
                    {world.controls.join(" · ")}
                  </p>
                  <span className="mt-5 text-sm font-semibold text-accent group-hover:underline">
                    Start a mystery <span aria-hidden="true">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-sm text-muted">
            Teaching a class?{" "}
            <Link href="/teacher" className="font-medium text-accent hover:underline">
              See the teacher view
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}
