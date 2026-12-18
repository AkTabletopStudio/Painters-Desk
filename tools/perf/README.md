# Speed shakedown tools

Checks the site the way a heavy signed-in painter uses it on a phone: every tab, pop-up and link tapped once, with
the time the page stays busy after each tap. Signed-out checks miss the collection features (What can I paint?,
Suggested paints, paint sets), and those features slow down as a collection grows.

From the repo root, with `DEV_LOGIN=1` in `.dev.vars`:

1. `npm run dev` (local site on port 8787), then in another shell `cd tools/perf && npm i --no-save playwright && npx playwright install chromium`.
2. `node seed-heavy.mjs` once: adds "Big Collector" (~470 paints, mixes, custom paints, backlog, recipes) and 4 other painters.
3. `node tap-sweep.mjs 1 out.jsonl '#/welcome' '#/' '#/paints' '#/recipes' '#/palettes' '#/account' '/guides' '/paints/citadel'`
   taps everything at this computer's speed (about 2 s a tap). `node tap-report.mjs out.jsonl` lists the slow ones.
4. Recheck a flagged tap at phone speed (4x slower CPU): `ONLY='<part of its name>' node tap-sweep.mjs 4 recheck.jsonl '<route>'`.
5. `node paints-open.mjs` times opening Paints on a fresh visit and again after a reload.

A tap that keeps the page busy for 150 ms at 1x is roughly 600 ms on a mid-range phone. `busy` counts long tasks only, so
work split into small pieces shows as 0 even if it runs for a while: check `paints-open.mjs` for that.

## Results 2026-12-18 (main @ 81ccdd0, Big Collector, 4x CPU)

| What | Before | After |
| --- | --- | --- |
| Open Paints, first visit (page busy) | 26-28 s, 254 long tasks up to 0.5 s | 2.8-3.3 s (What can I paint? waits until its panel is on screen) |
| Open Paints after a reload | 25 s (worked everything out again) | 3.0 s (mixes kept on the device) |
| Signed-in start on the wheel, 393 paints shown | longest task 1.34-1.49 s | 0.89-1.08 s (wheel laid out once, not twice) |

Sweep at 1x: 1,143 taps on 21 pages; no other tap kept the page busy over 150 ms except full page loads between the app
and the guide or paint pages, and the wheel's layout with many paints shown (one long task of ~0.7 s at 4x for 400 paints).
