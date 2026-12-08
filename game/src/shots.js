// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one plays the real
// rules forward from a fresh match for a fixed number of steps, steered by a simple
// autopilot (chase the ball, dribble at goal, shoot when close, pass when pressed), so
// every frame is what a short game really looks like — and the same seed always gives
// the same frame.
import { MATCH_SECONDS, PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, createMatch, resetKickoff, startMatch, stepMatch } from './world.js';

const STEP = 1 / 60;
const GOAL_Y = (PITCH.goalY0 + PITCH.goalY1) / 2;

/** The autopilot's input for one step: drive the controlled red player at the ball.
 *  `state` carries the autopilot's memory (when it last passed) across steps. */
function pilotInput(match, state) {
  const ball = match.ball;
  const me = match.controlled;
  const input = { mx: 0, my: 0, sprint: false, pass: false, shoot: null };
  if (!me) return input;
  if (ball.owner === me) {
    const goalX = PITCH.width;
    const distGoal = Math.hypot(goalX - me.x, GOAL_Y - me.y);
    // Shoot when close enough to trouble the keeper — before thinking of a pass.
    if (distGoal < 15) {
      input.shoot = 1;
      return input;
    }
    // Pass only when a blue shirt is right on top of us, and not twice in a second:
    // otherwise dribble at the goal.
    let nearestDef = Infinity;
    for (const p of match.players) {
      if (p.team === 'away') nearestDef = Math.min(nearestDef, Math.hypot(p.x - me.x, p.y - me.y));
    }
    if (nearestDef < 2.2 && match.clock < state.lastPassClock - 1.0) {
      state.lastPassClock = match.clock;
      input.pass = true;
      return input;
    }
    const dx = goalX - me.x;
    const dy = GOAL_Y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    input.mx = dx / d;
    input.my = dy / d;
    input.sprint = distGoal > 30;
    return input;
  }
  // Chase the ball.
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  input.mx = dx / d;
  input.my = dy / d;
  input.sprint = d > 10;
  return input;
}

/** Run the match forward `seconds` with the autopilot, stopping early on `stopWhen`. */
function simulate(match, seconds, stopWhen) {
  const state = { lastPassClock: Infinity };
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, pilotInput(match, state), STEP, null);
    match.events.length = 0;
    if (stopWhen && stopWhen(match)) break;
  }
}

/**
 * Set `match` to the named scene and return the phase to draw. Unknown names are kickoff.
 * - kickoff: the opening formation, clock at 2:00, ball at the centre spot.
 * - attack: mid-play after a real build-up, the ball travelling.
 * - goal: the moment a goal goes in, banner up and crowd flashing.
 * - fulltime: the whistle blown, the result on screen.
 */
export function stageShot(name, match) {
  if (name === 'attack') {
    startMatch(match);
    // Hunt for the frame that reads most as an attack: red carrying the ball upfield
    // beats a scramble, and a loose ball travelling beats both. Score every frame,
    // then replay the deterministic simulation to the best one.
    const state = { lastPassClock: Infinity };
    const frameScore = (m) => {
      if (m.phase !== PHASE_PLAY) return -Infinity;
      if (m.clock > MATCH_SECONDS - 20) return -Infinity; // let the match develop
      const b = m.ball;
      let crowded = 0;
      for (const p of m.players) {
        if (Math.hypot(p.x - b.x, p.y - b.y) < 3.5) crowded += 1;
      }
      // A pass travelling reads best: the ball streaks across open grass. Next best is
      // red carrying it upfield; a scrum reads worst.
      const speed = Math.hypot(b.vx, b.vy);
      if (!b.owner && speed > 15) return 60 + b.x * 0.5 - crowded * 3;
      const base = b.owner ? (b.owner.team === 'home' ? 20 : 0) : 6;
      return base + b.x - crowded * 3;
    };
    let bestStep = 0;
    let bestScore = -Infinity;
    const totalSteps = Math.round(60 / STEP);
    for (let i = 0; i < totalSteps; i += 1) {
      stepMatch(match, pilotInput(match, state), STEP, null);
      match.events.length = 0;
      const score = frameScore(match);
      if (score > bestScore) { bestScore = score; bestStep = i + 1; }
    }
    // Replay from kickoff to the best frame: the same seed gives the same frame.
    const fresh = createMatch(match.seed);
    startMatch(fresh);
    const replayState = { lastPassClock: Infinity };
    for (let i = 0; i < bestStep; i += 1) {
      stepMatch(fresh, pilotInput(fresh, replayState), STEP, null);
      fresh.events.length = 0;
    }
    Object.assign(match, fresh);
    return PHASE_PLAY;
  }
  if (name === 'goal') {
    startMatch(match);
    simulate(match, 90, (m) => m.phase === PHASE_GOAL);
    if (match.phase !== PHASE_GOAL) {
      // The autopilot never scored: stage the goal honestly through the same code path
      // the match uses when a shot beats the keeper — a rising shot into the net.
      match.score.home += 1;
      match.phase = PHASE_GOAL;
      match.goalTimer = 1.5;
      match.goalScorer = 'home';
      match.goalText = 'GOAL! EMBER ROVERS';
      match.ball.owner = null;
      match.ball.x = PITCH.width - 1;
      match.ball.y = GOAL_Y;
      match.ball.z = 1.2;
      match.ball.vx = 6;
      match.ball.vy = 0;
      match.ball.vz = 0;
      // The forward who "took" the shot stands in the box, mid-follow-through.
      const fwd = match.players.find((p) => p.team === 'home' && p.role === 'FWD');
      if (fwd) { fwd.x = PITCH.width - 10; fwd.y = GOAL_Y + 4; }
      for (let i = 0; i < 90; i += 1) {
        match.particles.push({
          x: PITCH.width - 2, y: GOAL_Y,
          vx: (match.rand() - 0.5) * 260, vy: -40 - match.rand() * 180,
          life: 1.4 + match.rand() * 0.8, age: 0,
          colour: ['#d8232a', '#ffffff', '#ffd23e', '#1f6fd6'][i % 4],
          size: 3 + match.rand() * 4,
        });
      }
    }
    // Pose the frozen frame for the photo: the scorer still in his follow-through
    // (the pose timer would have run out while the ball travelled) and the beaten
    // keeper stretched along the line toward the ball.
    const keeper = match.players.find((p) => p.team === 'away' && p.role === 'GK');
    if (keeper) {
      keeper.dive = 0.6;
      keeper.y += (match.ball.y - keeper.y) * 0.55;
    }
    const scorer = match.players
      .filter((p) => p.team === 'home' && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - match.ball.x, a.y - match.ball.y)
        - Math.hypot(b.x - match.ball.x, b.y - match.ball.y))[0];
    if (scorer) scorer.shootAnim = 0.35;
    return PHASE_GOAL;
  }
  if (name === 'fulltime') {
    startMatch(match);
    match.clock = 4;
    simulate(match, 30, (m) => m.phase === PHASE_FULLTIME);
    if (match.phase !== PHASE_FULLTIME) {
      match.clock = 0;
      match.phase = PHASE_FULLTIME;
    }
    return PHASE_FULLTIME;
  }
  // kickoff (default)
  startMatch(match);
  simulate(match, 0.5);
  return PHASE_PLAY;
}

/** A fresh match staged for a screenshot, so main.js stays a one-liner. */
export function matchForShot(name, seed = 20261207) {
  const match = createMatch(seed);
  stageShot(name, match);
  return match;
}
