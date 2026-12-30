# Change

A phone-first tracker for training, mind and discipline, in plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.

![Workout logger, muscle tiers and home screen](shots/hero.png)

All screenshots use invented sample data.

## What it does

**Training**
- Routines you can create, edit, reorder and run, with warm-up, failure and drop sets, supersets and a rest timer that survives a reload
- Last session's numbers next to every set, new bests, and a chart for each lift
- A front and back body map: 19 muscles, five tiers each, worked out from your own strength gains and weeks of training
- A daily list for stretches and small work, with its own days and history

![Routines, a muscle's tier and the daily list](shots/training.png)

**Everything else**
- Morning and night check-ins, three daily discipline checks and memories
- Tasks that repeat, can be linked to a workout, and close themselves when it is logged
- Notes with checklists, search, pins and a Recently deleted folder
- Monthly scores, each with the numbers behind it. Too little data shows as "Insufficient data", never as zero

![Check-ins, monthly scores and notes](shots/days.png)

## Try it

```
python tests/serve.py
```

- Sample data: <http://127.0.0.1:8123/?demo>. It is made fresh on each load and kept apart from real records.
- Empty app: <http://127.0.0.1:8123>

It is made for a phone-sized window.

## How it works

| File | Job |
|---|---|
| `core.js` | Records, dates, plan logic, scoring, muscle tiers. No drawing |
| `views.js`, `train.js`, `fit.js`, `notes.js` | Screens and their actions |
| `body.js` | The body map, drawn from points and mirrored |
| `motion.js` | Compares the screen before and after a change and animates the difference |
| `app.js` | Clicks, sheets, rest timer, backup and restore |
| `data.js`, `exercises.js` | Starting plan, 149 exercises |
| `demo.js` | The sample data |

- **Records:** everything is one flat map of dated records in the browser's local storage. Settings are versioned, so changing your plan today never rewrites last month.
- **Nothing derived is stored:** scores and tiers are recalculated from the logged sets, so fixing a typo fixes everything that came from it.
- **Backups:** every imported record is checked before anything is replaced.
- **Sync:** when hosted as a Claude artifact, records sync between devices. Notes never leave the device.
- **Accessibility:** works by keyboard, respects the reduce-motion setting, and has no sideways scrolling at 320 px.

Bodyweight lifts assume 75 kg (`BODY_KG` in `core.js`), as body weight is not a setting yet.

## Tests

```
node --test tests/core.test.mjs
python tests/ui_test.py
```

16 logic tests, and 14 groups of browser tests at phone size. The browser tests need Python with [Playwright](https://playwright.dev/python/).

## How it was made

I designed and directed this app for my own daily use, and built it with Claude, Anthropic's AI model, which wrote the code. The look takes cues from Apple Fitness and the workout flow from Hevy. It is not connected to either.
