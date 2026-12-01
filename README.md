# TIDEKEEPER

[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/HALCYON1803/tidekeeper-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/HALCYON1803/tidekeeper-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

**Mara keeps the last light burning while the tide eats the island.**

An original arcade game for the make.fun
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
bounty. It runs offline in a desktop browser from the static files in `game/`
— no network, no build step.

## The game

You are **Mara, Keeper of the Last Light** on Gullrock Isle. Gale-wraiths ride
the storm in from the sea to snuff out the lighthouse lamp. Shoot them down
with your hand-lamp, and salvage the flotsam the waves throw up — but the
island itself is the clock: the **tide rises and falls on a real 48-second
cycle**, the beach shrinks as it rises, and salvage grabbed from the shallows
at high tide pays **triple**.

- **Move** — WASD / arrow keys. **Aim** — mouse. **Fire** — click or Space.
- **Lamp heat** — firing builds heat; overheat and the lamp goes dark for a
  moment. Spraying costs you the wave.
- **Combo** — chained kills and salvages raise the multiplier up to x8. A
  wraith shot down inches from the lamp is a **Near-Miss Save** (+50).
- **Waves** — every wave brings more wraiths, faster, from more directions.
  Clear the quota to bank the wave bonus.
- **Flames** — the lamp holds 3 flames. A wraith that reaches it takes one.
  Lose all three and the light goes out.
- **Salvage Ledger** — every point is receipted on screen: kills, salvages,
  saves and wave bonuses, with a running audit count. Nothing is claimed
  without a receipt.
- **P** pause, **M** mute, **R** instant restart. All sound is synthesised
  WebAudio — no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome (served over HTTP is
best; the page loads nothing from the network either way).

Screenshot scenes for the entry are staged deterministically with
`?shot=title|play|risk|over`.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
