# FitMe

A personal gym log and calorie tracker. It shows progress or regression after every workout and makes food logging fast. New products are added from a photo of the nutrition label, and the food database contains only what the user actually eats.

> Status: Stage 1 (workout MVP) in progress. Full product brief (RU): [docs/product-brief.md](docs/product-brief.md)

## Problem

These pain points come from running a workout tracker in Notion alongside a calorie counter:

- **Logging a workout on a phone is slow.** There are too many columns and linked databases, and mobile Notion can't be customized.
- **The previous result isn't visible during a set.** It has to be copied in by hand before every workout.
- **Exercises change with mood**, so progress per muscle group gets lost across variations.
- **Edge cases aren't covered:** supersets, one vs. two dumbbells, bodyweight sets to failure, and grip or pain as the limiting factor.
- **Calorie counters are bloated.** They hold thousands of irrelevant products and miss local ones, such as Albanian cottage cheese.
- **Body weight fluctuates on a deficit.** Without weekly averages it's hard to tell whether there is real progress.

## Users

- **Primary:** me. Lower/upper strength split, exercises picked by mood, precise calorie tracking on a deficit.
- **Broader:** experienced gym-goers who want a personal log, not a ready-made program.

## Product goals

1. See progress, stability or regression per exercise and muscle group after every workout.
2. Know what weight to use next time, with no recalling or calculating.
3. Log food quickly and accurately, including local products.
4. Understand the real trend in weight and waist, not daily spikes.

## Hypotheses & metrics

All metrics are measured on myself, honestly, with no made-up numbers. The baseline is the current Notion tracker and calorie counter.

| Hypothesis | Metric | How to measure |
| --- | --- | --- |
| Showing the previous result and a recommendation next to each set helps increase load on time | Share of "increase weight" recommendations I followed | Compare the signal with the weight used in the next workout |
| One-tap logging is faster than Notion | Time to log one exercise | Stopwatch, Notion vs. prototype |
| A label photo is faster and more accurate than database search | Time to add a new product; share of recognitions with no manual edits | Edit log after recognition |
| A personal database speeds up daily logging | Share of meals built from saved products | In-app counter |
| Weekly averages reduce anxiety about weight spikes | Weeks without breaking the routine or cutting calories emotionally | Notes in measurements |

## Roadmap

1. **Stage 1: Workouts (now).** Exercise library, workout builder, per-set weight and reps with the previous result shown alongside, a verdict and next-time recommendation, exercise history, local storage with export.
2. **Stage 2: Convenience.** Supersets, limiters (grip, pain), alternatives for the same muscle group, Notion history import.
3. **Stage 3: Measurements.** Weight, waist, cycle day, weekly averages.
4. **Stage 4: Food.** Personal product database, label photo → macros, food diary.
5. **Stage 5: Design.** Full UI once the flows are validated in the gym.

**Stage 1 done when:** two weeks of workouts are logged in the app with no fallback to Notion.

## Out of scope (MVP)

Ready-made programs and meal plans, social features, plate-photo food recognition, wearables and Apple Health, a large shared food database and barcode scanner, and medical or calorie advice.

## Approach

PWA installed on the phone's home screen. Design in Figma, code with Claude Code, data stored locally first and moved to a cloud database later.

---

## What it does today

An iOS-style PWA (Konsta UI, iOS theme). To install on iPhone: Safari → Share → Add to Home Screen.

- **Exercise library** (migrated from Notion): zone, muscle groups, equipment, rep range, weight step, technique notes, archive.
- **Planned workouts:** exercises picked by mood, set count carried over from last time, warm-up sets, ordering.
- **Planning:** the home screen shows today's planned workout; the calendar marks planned days with an outlined dot. Overdue workouts stay on their original day and can be moved to today.
- **Templates and favorites:** star templates and exercises, then filter by favorites when planning a workout or picking exercises.
- **Supersets:** link neighbouring exercises in a plan or template. Sets alternate without rest: 30 s to get into position, then the next set starts by itself; full rest comes after the round.
- **One-sided exercises:** a set runs as side 1 → short pause → side 2, with one reps entry per side. The pause length is set per exercise.
- **Workout flow:** one set per screen → set stopwatch → rep entry (prefilled) → rest countdown with sound and ±15 s → next set or exercise. The screen stays awake; timers run from timestamps and survive the app being backgrounded.
- **Overview:** a table of all sets for quick edits, prefilled from last time.
- **Per-set weight and reps**, warm-up sets (tap the set number → "Р"), two dumbbells (weight of one, doubled in calculations), bodyweight exercises tracked by reps.
- **Summary:** ↑ progress / = stable / ↓ regression, a recommendation for next time, and a note when exercise order shifted. The ⓘ explains the verdict using your own numbers.
- **Statistics** and per-exercise history and charts (e1RM / volume).
- **Local storage** on the device, JSON export and import.
- **Hypothesis metrics:** share of sets logged with one tap; share of "increase weight" recommendations followed; share of workouts planned ahead and done on time.

## Logic

`src/logic/progress.ts` (progress) and `src/logic/session.ts` (workout flow) are pure functions with no UI, covered by tests, and portable 1:1 to SwiftUI.

- Volume = Σ weight × reps over working sets (for bodyweight: Σ reps).
- e1RM = weight × (1 + reps / 30), from the best set (Epley formula).
- Progress: at least one measure went up and none went down. Regression: something went down and nothing went up. Otherwise stable.
- If the exercise came later in the workout than last time, a regression isn't counted. The same applies when it has just been moved into a superset.
- Recommendation: all sets at the top of the rep range → +step; most below the bottom → −step; otherwise hold.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # dist/
```

## Deploy

- **GitHub Pages:** `.github/workflows/deploy.yml`. In Settings → Pages, set Source to GitHub Actions.
- **Netlify:** connect the repository; settings come from `netlify.toml`.

Workout history is never committed to the repository. It's imported inside the app from a file.
