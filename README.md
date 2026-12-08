# EMBER ROVERS vs AZURE TIDE

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600 · rank](https://make.fun/badge/best-soccer-game-20261207-1600/chuck147147/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600 · reward](https://make.fun/badge/best-soccer-game-20261207-1600/chuck147147/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A two-minute top-down soccer match made for the [make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty **best-soccer-game-20261207-1600**.

Ember Rovers (red) against Azure Tide (blue), under the lights, on a pitch
that is itself an oil painting — every blade of grass, every painted line,
every goal net is brushwork; the players, the ball and the scoreboard are
drawn on top of it. Two minutes on the clock, one winner.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No build step, no network requests — the two paintings are
files under `game/assets/`, and every sound is synthesized in code.

You control the red player with the white ring; the game auto-switches to
the red outfielder nearest the ball. **WASD / arrows** move, **Shift**
sprints (and drains stamina — tired legs run slower), **Space** passes to
the best-placed teammate, and **holding Space then releasing** charges a
shot at goal: the harder the shot, the higher the ball rises off the grass.
The blue team presses, passes and shoots back; both goalkeepers track the
ball and dive at shots. A goal brings the "GOAL!" banner, confetti, and
the crowd washing over the pitch. Full time blows at 0:00 — press **R** to
play again.

## The art

The pitch is a top-down oil painting with correct markings — touchlines,
penalty boxes, centre circle, corner arcs, and a goal net at each end —
and the game plays on the painted lines themselves: the playfield is
mapped to the painting's touchlines, so a shot at the painted goal is a
shot at the real one. The crowd is a second painting, floodlit stands in
red and blue scarves, which frames the title screen and flashes over the
pitch when a goal goes in.

## Structure

- `game/index.html` — the 1280×720 stage
- `game/src/config.js` — every number that shapes the match: pitch, speeds, stamina, AI
- `game/src/input.js` — keyboard: movement, sprint, the pass/shoot charge
- `game/src/world.js` — the match: teams, formations, AI, kickoffs, goals, the clock
- `game/src/ball.js` — ball physics: rolling, rising shots, bounces, passes
- `game/src/render.js` — paints the match: painted pitch, players, ball, scoreboard, banners
- `game/src/audio.js` — every sound, synthesized with WebAudio; no audio files
- `game/src/shots.js` — the `?shot=kickoff|attack|goal|fulltime` screenshot scenes
- `game/src/main.js` — boot, the fixed-step loop, the title and full-time screens
- `game/assets/` — the two paintings: pitch and crowd
- `screenshots/` — four real renders of the game in a browser
- `main.ts` — hands `game/` and `screenshots/` to `/output` with a dossier

## License

MIT — see [LICENSE](LICENSE).
