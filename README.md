# Emberfall Duels — Make the best card game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/jokelord45/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/jokelord45/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original elemental card duel against the Warden, built for the
[make.fun bounty](https://make.fun/bounty/best-card-game-20261218-0000).
Both hands are face-up: every trick is arithmetic, nerve, and aether.

![Emberfall Duels title screen](screenshots/1-title.jpg)

## The game

- **Four suits in a beating cycle** — Ember ▲ scorches Thorn ✿, Thorn roots
  Gale ≋, Gale scatters Tide ●, Tide quenches Ember. A card whose suit beats
  the opposing suit fights at **+3**.
- **Tricks** — the leader plays a card, the other side answers, leadership
  swaps every trick. Higher strength wins; the loser takes damage equal to
  the margin (minimum 1), through shield first.
- **Suit powers** — winning with Ember burns +1 damage, Thorn grants 2 shield,
  Gale grants 2 aether, Tide mends 2 life.
- **Aether ◆** — cards cost 1–5, you regain 2 per trick (cap 10). If nothing
  is affordable you may Gather for +3, conceding tempo.
- **Three Wardens** (Apprentice / Adept / Archmage — the Archmage prices every
  aether and hunts lethal) and **two modes** (Duel: 24 life, 5 cards;
  Blitz: 14 life, 4 cards).
- 40 original cards with their own names and art, generated WebAudio sound
  (mutable), full keyboard play, and a live duel log.

## Controls

Click a card, or press **1–5** · **←/→** select, **Enter** play ·
**G** gather · **H** help · **M** mute · **R** restart.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
```

The game is plain static files under `game/` — it plays offline in desktop
Chrome with no network requests and no libraries. Source is split under
`game/src/` (`cards.js`, `ai.js`, `game.js`, `render.js`, `audio.js`,
`shots.js`, `main.js`, `styles.css`).

Screenshot scenes are staged with `?shot=title|play|win|loss&seed=N`
(see `shots.json`); each is a real duel state reached by playing the rules.

## Hand it in (make.fun entry program)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).
Node 22+, standard library only.

## License

MIT — see [LICENSE](LICENSE).
