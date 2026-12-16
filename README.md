# Broken Universe

**One law of physics is broken. Find it.**

Broken Universe is a 2D physics lab for students aged 16–18. Each session, one law of physics is secretly changed: gravity might weaken with height, heavy balls might fall faster, a pendulum's period might stop following √L, or one colour of block might lose its friction. Students run experiments, log results, write a claim, and then prove they found the law by predicting three setups they have never run. An AI lab coach watches *how* they investigate and asks one short question when it spots a gap in their method. It never hints at the answer.

Live: **https://broken-universe.vercel.app**

## The problem

Science courses ask students to plan fair tests, control variables, repeat measurements and change their minds when the evidence disagrees. Labs rarely train this. Students usually know the expected answer before they start, so the experiment becomes a ritual that confirms it. A chatbot makes this worse, because it hands over answers instantly.

Broken Universe flips the setup: **the answer is unknown, so the method is all the student has.** Normal physics is the wrong answer, so a student can't pass the final test from memory, and the AI can't give the answer away because it never sees it.

## Try it in 60 seconds (judge mode)

1. Open **https://broken-universe.vercel.app** and press **Try it in 60 seconds (judge mode)**.
2. The lab opens with 3 example runs already in the log. A tour in the corner guides you:
   1. Change the mass **and** the height, then press **Run**. The coach asks how you'd know which change mattered.
   2. Submit the claim *"Heavier balls fall faster"*. The coach points you to runs 1 and 2, which contradict it.
   3. Keep the mass at 1 kg and try heights of 5, 25 and 50 m. The graph switches to height against fall time.
   4. Update your claim to match the graph (for example *"Higher drops take longer"*), then take the final test: predict three new setups. Code scores them (within 15%, 2 of 3 to pass), and the report reveals the law, scores four inquiry skills and shows **how your thinking changed**: each claim, the moment the coach pointed to runs that didn't fit it, any revised claim (and how many runs later), and the final statement. It is built only from what the session already stores.

Judge mode is fixed (law D1, L = 20 m, a fixed noise seed), needs no API key, and makes no AI calls.

## How it works

```mermaid
flowchart LR
  subgraph Browser
    C[Controls] --> S["Simulation (RK4)<br/>with the hidden law"]
    S --> L[Run log]
    L --> D["Detectors<br/>(7 method checks)"]
    D --> K[Coach card]
    L --> G[Graph]
    L --> F["Final test<br/>(generated + scored by code)"]
    F --> R["Report<br/>reveal + 4 skills"]
  end
  subgraph Server ["Server (Next.js API routes)"]
    H["/api/hypothesis<br/>claim → structured claim"]
    CO["/api/coach<br/>re-word the coach's question"]
  end
  K -- "detector id, run numbers,<br/>logged numbers" --> CO
  CO -- "one question (safety-filtered)" --> K
  Claim[Claim box] -- "student's sentence,<br/>control names" --> H
  H --> D
```

The hidden law is only used by the in-browser simulation and the final-test generator. **The coach and hypothesis routes never receive the law id or its constants.** Their Zod input schemas are `.strict()` and have no such field, so a request containing `lawId` is rejected with 400. A test (`tests/api/importGraph.test.ts`) also walks each route's import graph and fails if the law registry is reachable.

### Worlds and laws

| World | Output | Laws (one picked at random per session, constants random) |
| --- | --- | --- |
| Drop Tower | fall time | D1 gravity weakens with height · D2 heavier balls feel stronger gravity · D3 one colour feels stronger gravity |
| Pendulum | period | P1 heavier pendulums swing faster · P2 period grows in proportion to length, not its square root · P3 bigger swings are faster |
| Ramp | slide time (2 m) | R1 one colour has almost no friction · R2 friction grows with speed · R3 heavier blocks have more friction |
| Any | | C0 the control world: nothing is broken. About 1 session in 10, in any world, on its own random stream |

On a phone, the Ramp world also offers **Tilt your phone to set** for the ramp angle (device orientation sensor). It appears only on touch screens with the sensor API, asks for permission on the tap where iOS needs it, and falls back to the slider with a message when permission is refused or no reading arrives within 1.5 s. Moving the slider or typing a value stops tilting.

**Challenge a classmate** (lab and report) copies a link such as `/lab/ramp?challenge=32JK-X3K6`. The code is the session seed, scrambled and with a check character for typos; it names no law or constant. Whoever opens it gets the same hidden law, constants, noise and final test, and their report shows the race: score, runs used and time. If copying is blocked, the link is shown to copy by hand. Judge mode ignores challenge codes and works as before.

C0 ("Is anything broken?") tests over-claiming. Its final test uses three varied setups, and normal-physics predictions pass it; for every other law they fail. The lab briefing says something is *probably* different, so concluding "nothing is broken" is a fair answer.

Each law has *decoy* controls that make less than 1% difference, and a test checks this for every law across 50 seeds. The simulation is a fixed-step RK4 integrator (dt = 1/240 s) with interpolated events, and measurements carry 1% Gaussian noise.

### The coach

Seven rule-based detectors run on the log after every run and every claim. In priority order:

1. `CLAIM_CONTRADICTED`
2. `MULTI_CHANGE`
3. `FEW_VALUES`
4. `NO_REPEAT`
5. `NARROW_RANGE`
6. `UNTESTED`
7. `NO_CLAIM`

The first allowed match speaks. Cooldowns stop the coach from nagging: at most one question every 3 runs, and the same detector at most once every 6 runs. **Code decides what the coach talks about; the AI only words it.**

## How AI is used, and where it is not

| Where | What the AI does | What it receives | Fallback (no key, timeout, bad output) |
| --- | --- | --- | --- |
| Coach card | Re-words a detector's templated question in a friendlier, specific way | Detector id, the world's control and output names, up to 8 relevant log rows, the claim text | The template question (2–3 per detector) |
| Claim box | Turns the student's sentence into `{variable, outcome, relation, testable}` | The sentence and the world's control/output names | A rule-based parser (synonyms and direction words) |
| Report | Says whether the student's statement of the law matches it (`/api/grade-statement`) | Law id and the statement, only *after* the test is scored and the law revealed | No grade shown |

The AI is **not** used to choose the law, run the physics, decide when the coach speaks, generate the final test or score it. Every AI answer passes a safety filter before a student sees it: at most 30 words, must be a question, no claim phrases like "the law is", numbers only if they are logged run numbers, no emoji. Anything that fails falls back to the template.

The model is Gemini via `@google/genai`, server-side only. The key and model are read from `GEMINI_API_KEY` and `GEMINI_MODEL`, never exposed to the browser, and no model name is hardcoded. Each route is limited to 20 requests per minute per IP and rejects bodies over 8 KB. **Everything works with no key.**

## Run it locally

```bash
npm i
cp .env.example .env.local   # optional: add GEMINI_API_KEY and GEMINI_MODEL
npm run dev                  # http://localhost:3000
```

Node 20.9 or newer. With no `.env.local` the app runs fully on its fallbacks.

## Tests

```bash
npm test          # Vitest
npm run lint
npm run typecheck
```

The suite covers:

- **Physics:** fall time matches √(2h/g), the small-angle pendulum period matches 2π√(L/g), and ramp slide time matches √(2·2 m / a), each within 1%.
- **Laws, for every law across 50 seeds:**
  - decoys change the output by less than 1%;
  - the final-test generator finds 3 valid setups, at least 2 of them 25% away from normal physics;
  - predictions from the hidden law pass the final test;
  - predictions from normal physics fail it.
- **Coach:**
  - each detector has a fixture log that fires it and one that doesn't;
  - selection order and cooldowns;
  - safety filter cases;
  - fallback parser cases ("heavier balls fall faster" → mass, fall time, negative).
- **API:**
  - strict schemas reject law fields;
  - no-key fallbacks;
  - rate limit and size limit;
  - the import-graph check.
- **End to end:** a `sessionReducer` test replays the judge-mode script and checks every beat:
  - MULTI_CHANGE fires at step 1;
  - CLAIM_CONTRADICTED fires at step 2, citing runs 1 and 2;
  - the final test passes;
  - the report shows all 4 skills.

## First pilot

Two classmates used Broken Universe while revising for a physics exam. They played head-to-head battles on the site, racing each other to find the hidden law. This was an informal first try, not a study, and we did not measure learning gains. A proper before/after pilot with a class is the next step (see *What's next*).

## What's next

- A before/after pilot with a class: short questions on controlling variables before and after one session.
- Real teacher accounts, so the teacher view shows a class's own sessions instead of sample data.
- More worlds (optics, circuits) and laws that change over time.

## Accessibility and design

- Works at 360 px wide and with a keyboard alone.
- Visible focus rings everywhere.
- Colour contrast meets WCAG AA in light and dark mode.
- Respects `prefers-reduced-motion`.
- A screen-reader announcement after every run ("Run 5: fall time 3.12 seconds").
- The graph, log and final test are all readable without the animation.

## Limitations

- **The law is chosen in the browser**, so a determined student can find it in the developer tools or localStorage. This is a learning tool, not an exam.
- Three worlds and nine laws. Each session's law and constants are random, but a student who plays many times will start to recognise the families.
- The skill scores are simple heuristics computed from the log, not a validated assessment.
- No accounts and no database: a session lives in one browser's localStorage. The teacher view (`/teacher`) shows invented sample data for 24 students, clearly badged, to show what a teacher would see.

## Project layout

```
src/lib/sim/        worlds, integrator, controls, noise
src/lib/laws/       the law registry (only the browser uses it)
src/lib/coach/      detectors, selection, templates, safety filter, fallback parser
src/lib/session/    session state, pure reducer, judge mode
src/lib/finalTest.ts, scoring.ts
src/lib/ai/         Gemini wrapper and prompts (server-only)
src/app/api/        coach, hypothesis and grade-statement routes
src/data/           sample class for the teacher view
src/components/lab/ the lab UI
tests/              Vitest suites
```
