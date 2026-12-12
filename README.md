# makefun-best-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/YunobiAirdrop/makefun-best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/YunobiAirdrop/makefun-best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An entry for the [Make the best maze game bounty on make.fun](https://make.fun/bounty/best-maze-game-20261212-1200).

## The Lantern Hedge — 7 gardens, 49 lanterns, 3 keepers who remember every shortcut you take

A dusk-lit hedge-maze game in plain canvas. Light enough of each garden's
7 lanterns to unseal its Moon Gate, then get out before dark — across
7 named gardens (The Rose Arch to The Moon Garden), 49 lanterns in all.

Three named systems carry the run:

- **The Lantern Chain** — lanterns lit in quick succession multiply the
  score; dawdle 18 seconds, or let a keeper touch you, and it breaks.
- **Shortcut Memory** — every junction you reuse is remembered. Bramble,
  Widow Moth and Old Sef walk to wait at your most-trodden crossings, and
  the panel shows how well they know your habits. A touch costs 12 seconds
  of dusk and sends you back to the entrance.
- **The Dusk Clock** — each garden is timed; lanterns push the dark back
  4 seconds, and your pool of light shrinks as the clock runs down.

The hedge map fills in as you walk (fog lifts around you and stays drawn),
steps / lanterns / chain / score are counted live, and between gardens you
pick 1 of 3 boons (Longer Wick, Swift Boots, Chalk & Compass, Keeper's
Blindfold, and more). Keyboard (WASD/arrows, Shift to hurry, P pause,
M mute) and mouse (click a stone path to stroll there). All art is canvas
paths and gradients; all sound is synthesised WebAudio. One seed grows the
same seven gardens every run.

## Play / hand in

Serve `game/` with any static server and open `index.html` — it plays
offline with no network request. `?demo=60&garden=2` lets the autopilot
gardener play on its own.

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored make.fun library. MIT licensed.
