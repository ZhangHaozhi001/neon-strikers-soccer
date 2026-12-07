# Neon Strikers — 5 v 5 Arcade Soccer

[![Best Soccer Game](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/ZhangHaozhi001/neon-strikers-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/ZhangHaozhi001/neon-strikers-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Neon Strikers** is an original 5 v 5 arcade soccer game that runs entirely
offline in a desktop browser. No build step, no network requests, no
libraries — just hand-written canvas, physics and synthesized sound.

You are the Neon Strikers (cyan) against the Solar Rovers (orange). Win the
match to climb the ladder: Amateur → Pro → World Class.

## How to play

Open `game/index.html` in desktop Chrome, or serve `game/` with any static
server. A match lasts 2 real minutes, shown as a full 90'.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move (control auto-switches to the teammate nearest the ball) |
| X | Pass to the best-placed teammate in your aim direction |
| Mouse click on the pitch | Pass toward the clicked spot |
| Hold Space, release | Charge and shoot — longer hold, harder and higher shot |
| Shift | Sprint (drains stamina; ease off to recover) |
| P / Esc | Pause |
| Enter | Kick off, or play the next match at full time |

## What's in the game

- **Real match loop** — kickoff, live play, goals, celebrations, full time with a result (win / draw / loss).
- **Passing, pressing, shooting, stamina** — teammates make support runs, opponents press in pairs and tackle, goalkeepers cover angles and smother loose balls.
- **Feel** — passes draw a travel trail, shots rise on an arc with a shadow, goals set the crowd jumping, the scoreboard flashing and a synthesized cheer playing.
- **Look** — a fully marked pitch (boxes, spots, corner arcs), numbered readable kits, a ball that reads at speed, and a permanent scoreboard with score, match minute and difficulty.
- **Depth** — three difficulty rungs; winning promotes you to the next one.

## Structure

- `game/src/config.js` — tuning constants and helpers
- `game/src/input.js` — keyboard and mouse input
- `game/src/world.js` — match state, ball physics, passing, shooting, goals
- `game/src/ai.js` — support runs, pressing, tackling, goalkeeping
- `game/src/render.js` — pitch, crowd, players, ball and HUD drawing
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/ui.js` — menu, pause and full-time flow
- `game/src/scenes.js` — staged screenshot scenes (`?scene=kickoff|play|goal|fulltime`)
- `game/src/main.js` — bootstrap and game loop
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
