// The match: two teams, the clock, the phases (title, play, goal, full time), the
// auto-switching controlled player, and both teams' AI — pressing, passing, shooting,
// goalkeeping, and holding shape.
import { AI, BALL, FORMATION, HOME, AWAY, MATCH_SECONDS, GOAL_BANNER_SECONDS, PITCH, PLAYER } from './config.js';
import { createBall, kickPass, kickShot, placeAtFeet, stepBall } from './ball.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** A deterministic random source, so screenshot scenes replay the same frame. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlayer(team, slot, attackDir) {
  const fx = attackDir > 0 ? slot.x : 1 - slot.x;
  return {
    team: team.key, name: team.short, colour: team.colour, dark: team.dark, trim: team.trim,
    num: slot.num, role: slot.role,
    homeX: fx * PITCH.width, homeY: slot.y * PITCH.height,
    x: fx * PITCH.width, y: slot.y * PITCH.height,
    vx: 0, vy: 0, stamina: PLAYER.staminaMax, pressTime: 0, dive: 0, shootAnim: 0,
  };
}

/** A fresh match: kickoff formation, 0-0, two minutes on the clock, title screen up. */
export function createMatch(seed = 20261207) {
  const rand = mulberry32(seed);
  const match = {
    rand,
    seed,
    phase: PHASE_TITLE,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: [],
    ball: createBall(),
    goalTimer: 0,
    goalScorer: null,
    goalText: '',
    toast: '',
    toastTimer: 0,
    shootCooldown: { home: 0, away: 0 },
    passCooldown: { home: 0, away: 0 },
    controlled: null,
    particles: [],
    events: [],
  };
  for (const slot of FORMATION) match.players.push(makePlayer(HOME, slot, +1));
  for (const slot of FORMATION) match.players.push(makePlayer(AWAY, slot, -1));
  resetKickoff(match, 'home');
  return match;
}

function teamOf(match, key) {
  return key === 'home' ? HOME : AWAY;
}

function playersOf(match, key) {
  return match.players.filter((p) => p.team === key);
}

function goalkeeperOf(match, key) {
  return playersOf(match, key).find((p) => p.role === 'GK');
}

function opponent(key) {
  return key === 'home' ? 'away' : 'home';
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Line the teams up for kickoff: the kicking team takes the centre, the other holds
 *  its half. The ball goes to the kicking team's forward. */
export function resetKickoff(match, kickingTeam) {
  for (const p of match.players) {
    const home = p.team === 'home';
    const attackDir = home ? +1 : -1;
    const slot = FORMATION.find((s) => s.num === p.num);
    const fx = attackDir > 0 ? slot.x : 1 - slot.x;
    p.x = fx * PITCH.width;
    p.y = slot.y * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.pressTime = 0;
    p.dive = 0;
    p.shootAnim = 0;
  }
  // The kickoff pair stands either side of the ball at the centre spot.
  const kicker = playersOf(match, kickingTeam).find((p) => p.role === 'FWD');
  const partner = playersOf(match, kickingTeam).find((p) => p.role === 'MID' && p.num === 7);
  kicker.x = PITCH.width / 2 - 1.5;
  kicker.y = PITCH.height / 2;
  partner.x = PITCH.width / 2 + 1.5;
  partner.y = PITCH.height / 2;
  placeAtFeet(match.ball, kicker);
  match.controlled = kicker;
  match.goalTimer = 0;
}

/** The red outfielder nearest the ball is the one the player controls. */
function pickControlled(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of playersOf(match, 'home')) {
    if (p.role === 'GK') continue;
    const d = dist(p, ball) - (ball.owner === p ? 100 : 0);
    if (d < bestD) { bestD = d; best = p; }
  }
  match.controlled = best;
}

/** The best pass target for `from`: a teammate who is open and moves the ball forward. */
export function bestPassTarget(match, from) {
  const attackDir = teamOf(match, from.team).attack;
  let best = null;
  let bestScore = -Infinity;
  for (const p of playersOf(match, from.team)) {
    if (p === from || p.role === 'GK') continue;
    const forward = (p.x - from.x) * attackDir;
    let nearestDef = Infinity;
    for (const d of playersOf(match, opponent(from.team))) {
      nearestDef = Math.min(nearestDef, dist(p, d));
    }
    const score = forward * 1.6 + nearestDef * 2.2 - dist(from, p) * 0.25;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** Steer `player` toward a point at up to `speed`, with acceleration. */
function steer(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.2) {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    return;
  }
  const want = speed;
  player.vx += (dx / d) * want * PLAYER.accel * dt / 10;
  player.vy += (dy / d) * want * PLAYER.accel * dt / 10;
  const v = Math.hypot(player.vx, player.vy);
  if (v > want) { player.vx *= want / v; player.vy *= want / v; }
}

/** A player's top speed right now: sprinting costs stamina, tired legs run slower. */
function topSpeed(player, sprinting) {
  const tired = player.stamina < PLAYER.tiredBelow;
  const base = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  return tired ? base * PLAYER.tiredSpeed : base;
}

/** One AI brain tick for a single outfielder. Returns a pass/shoot action if it takes one. */
function aiThink(match, player, dt) {
  const ball = match.ball;
  const team = teamOf(match, player.team);
  const opp = opponent(player.team);
  const hasBall = ball.owner === player;
  const teamHasBall = ball.owner && ball.owner.team === player.team;
  const goalX = team.key === 'home' ? PITCH.width : 0;
  const goalY = (PITCH.goalY0 + PITCH.goalY1) / 2;

  // Goalkeepers hold the line, tracking the ball, and dive at shots. They guard the
  // middle of the goal, shading toward the ball — never glued to one post.
  if (player.role === 'GK') {
    const ownGoalX = team.goalX;
    const guardX = ownGoalX + (team.attack > 0 ? 2.5 : -2.5);
    const centreY = (PITCH.goalY0 + PITCH.goalY1) / 2;
    const guardY = Math.max(PITCH.goalY0 + 2, Math.min(PITCH.goalY1 - 2,
      centreY + (ball.y - centreY) * 0.45));
    steer(player, guardX, guardY, PLAYER.speed * 0.8, dt);
    return null;
  }

  if (hasBall) {
    // Dribble at the goal, veering away from the nearest defender.
    let nearestDef = null;
    let nearestD = Infinity;
    for (const d of playersOf(match, opp)) {
      const dd = dist(player, d);
      if (dd < nearestD) { nearestD = dd; nearestDef = d; }
    }
    let tx = goalX;
    let ty = goalY;
    if (nearestDef && nearestD < 6) {
      const away = Math.atan2(player.y - nearestDef.y, player.x - nearestDef.x);
      tx = player.x + Math.cos(away) * 8 + team.attack * 10;
      ty = player.y + Math.sin(away) * 8;
    }
    steer(player, tx, ty, topSpeed(player, false), dt);
    const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
    const cd = match.shootCooldown[player.team];
    if (distGoal < AI.shootRange && cd <= 0 && Math.abs(player.y - goalY) < 22) {
      match.shootCooldown[player.team] = AI.shootCooldown;
      // Aim for a corner, not the keeper: sometimes even wide of the post.
      const side = match.rand() < 0.5 ? -1 : 1;
      const miss = match.rand() < 0.12;
      const aim = miss
        ? goalY + side * (5.6 + match.rand() * 1.5)
        : goalY + side * (2.8 + match.rand() * 1.7);
      return { type: 'shoot', power: 0.8 + match.rand() * 0.2, aim };
    }
    if (nearestD < AI.passWhenPressed && match.passCooldown[player.team] <= 0) {
      const target = bestPassTarget(match, player);
      if (target) return { type: 'pass', target };
    }
    return null;
  }

  if (teamHasBall) {
    // Make a run: push upfield into space ahead of the ball.
    const anchorX = player.homeX + (ball.x - PITCH.width / 2) * 0.35 + team.attack * 10;
    const anchorY = player.homeY + (ball.y - PITCH.height / 2) * 0.3;
    steer(player, anchorX, anchorY, topSpeed(player, false), dt);
    return null;
  }

  // Defending or chasing a loose ball: only the nearest press, the rest hold shape.
  // (A loose ball is chased by the pressers too — never by the whole team.)
  const pressers = playersOf(match, player.team)
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => dist(a, ball) - dist(b, ball))
    .slice(0, AI.pressCount);
  if (pressers.includes(player)) {
    const sprint = dist(player, ball) < 6; // sprint only to close the last gap
    steer(player, ball.x, ball.y, topSpeed(player, sprint), dt);
  } else {
    const anchorX = player.homeX + (ball.x - PITCH.width / 2) * 0.25;
    const anchorY = player.homeY + (ball.y - PITCH.height / 2) * 0.25;
    steer(player, anchorX, anchorY, topSpeed(player, false), dt);
  }
  return null;
}

/** A goalkeeper's save: when the ball crosses the line, the keeper dives — and only
 *  gets there if the shot is close to where they stand. A hard shot to the corner
 *  beats them; a soft central one does not. The keeper always dives either way. */
function keeperSaves(match, ball, goalTeam) {
  const keeper = goalkeeperOf(match, goalTeam);
  if (!keeper) return false;
  keeper.dive = 0.6;
  const dy = Math.abs(ball.y - keeper.y);
  const speed = Math.hypot(ball.vx, ball.vy);
  // A hard shot shrinks the keeper's reach; a placed shot to the corner beats them.
  const sureReach = 2.2;
  const stretchReach = speed > 42 ? 3.6 : 4.4;
  const stretchChance = speed > 42 ? 0.45 : 0.6;
  if (dy < sureReach) return parry(match, ball, goalTeam);
  if (dy < stretchReach && match.rand() < stretchChance) return parry(match, ball, goalTeam);
  return false;
}

/** The keeper gets a hand to it: parry the ball back into play. */
function parry(match, ball, goalTeam) {
  ball.vx = -ball.vx * 0.45 + (goalTeam === 'home' ? -6 : 6);
  ball.vy = (match.rand() - 0.5) * 22;
  ball.vz = 2;
  ball.x = goalTeam === 'home' ? 1.5 : PITCH.width - 1.5;
  ball.moving = true;
  ball.noTrap = 0.25;
  match.events.push('save');
  return true;
}

function burstConfetti(match, x, y, colour) {
  for (let i = 0; i < 90; i += 1) {
    match.particles.push({
      x, y,
      vx: (match.rand() - 0.5) * 260,
      vy: -40 - match.rand() * 180,
      life: 1.4 + match.rand() * 0.8,
      age: 0,
      colour: [colour, '#ffffff', '#ffd23e', '#1f6fd6'][i % 4],
      size: 3 + match.rand() * 4,
    });
  }
}

function onGoal(match, scoringTeam) {
  const team = teamOf(match, scoringTeam);
  match.score[scoringTeam] += 1;
  match.phase = PHASE_GOAL;
  match.goalTimer = GOAL_BANNER_SECONDS;
  match.goalScorer = scoringTeam;
  match.goalText = `GOAL! ${team.name.toUpperCase()}`;
  match.events.push('goal');
  const gx = scoringTeam === 'home' ? PITCH.width - 2 : 2;
  burstConfetti(match, gx, (PITCH.goalY0 + PITCH.goalY1) / 2, team.colour);
}

/** Restart play after the ball leaves the pitch without a goal. */
function restartAfterOut(match, kind) {
  const ball = match.ball;
  const other = opponent(ball.lastTouch || 'home');
  if (kind === 'out-goal-line') {
    // Goal kick: the defending goalkeeper takes it.
    const defending = ball.x <= 0 ? 'home' : 'away';
    const keeper = goalkeeperOf(match, defending);
    placeAtFeet(ball, keeper);
    match.toast = 'GOAL KICK';
  } else {
    // Throw-in from the touchline to the team that did not touch it last.
    const taker = playersOf(match, other)
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    ball.x = Math.max(2, Math.min(PITCH.width - 2, ball.x));
    ball.y = kind === 'out-top' ? 2 : PITCH.height - 2;
    placeAtFeet(ball, taker);
    match.toast = 'THROW-IN';
  }
  match.toastTimer = 1.4;
  pickControlled(match);
}

/** Step the whole match one frame. `input` is the player's movement + actions;
 *  `audio` is the sound kit (may be null in screenshot mode). */
export function stepMatch(match, input, dt, audio) {
  for (const key of ['home', 'away']) {
    if (match.shootCooldown[key] > 0) match.shootCooldown[key] -= dt;
    if (match.passCooldown[key] > 0) match.passCooldown[key] -= dt;
  }
  if (match.toastTimer > 0) match.toastTimer -= dt;
  for (const p of match.players) {
    if (p.dive > 0) p.dive -= dt;
    if (p.shootAnim > 0) p.shootAnim -= dt;
  }
  for (let i = match.particles.length - 1; i >= 0; i -= 1) {
    const pt = match.particles[i];
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    if (pt.age > pt.life) match.particles.splice(i, 1);
  }

  if (match.phase === PHASE_GOAL) {
    match.goalTimer -= dt;
    stepBall(match.ball, dt);
    if (match.goalTimer <= 0) {
      resetKickoff(match, opponent(match.goalScorer));
      match.phase = PHASE_PLAY;
    }
    return;
  }
  if (match.phase !== PHASE_PLAY) return;

  // The clock runs down; at zero the referee blows for full time.
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.phase = PHASE_FULLTIME;
    match.events.push('fulltime');
    return;
  }

  pickControlled(match);
  const ball = match.ball;

  // The controlled player: move, sprint, pass, shoot.
  const controlled = match.controlled;
  if (controlled) {
    const sprinting = input.sprint && controlled.stamina > 0 && (input.mx !== 0 || input.my !== 0);
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.sprintDrain * dt);
    else controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
    const speed = topSpeed(controlled, sprinting);
    steer(controlled, controlled.x + input.mx * 10, controlled.y + input.my * 10, speed, dt);
    if (input.pass && ball.owner === controlled) {
      const target = bestPassTarget(match, controlled);
      if (target) {
        const lead = { x: target.x + target.vx * 0.25, y: target.y + target.vy * 0.25 };
        kickPass(ball, controlled, lead);
        match.passCooldown[controlled.team] = AI.passCooldown;
        match.events.push('pass');
      }
    }
    if (input.shoot !== null && ball.owner === controlled) {
      const goalX = PITCH.width;
      const goalY = (PITCH.goalY0 + PITCH.goalY1) / 2;
      // Aim for a corner, as the AI does — a shot down the middle is the keeper's.
      const side = match.rand() < 0.5 ? -1 : 1;
      const aim = goalY + side * (2.8 + match.rand() * 1.7);
      kickShot(ball, controlled, goalX, aim, 0.45 + input.shoot * 0.55);
      controlled.shootAnim = 0.35; // cosmetic: the renderer shows the shooting pose
      match.events.push('shoot');
    }
  }

  // Every other player thinks for itself.
  for (const p of match.players) {
    if (p === controlled) continue;
    const action = aiThink(match, p, dt);
    if (action && ball.owner === p) {
      if (action.type === 'pass') {
        const lead = { x: action.target.x + action.target.vx * 0.25, y: action.target.y + action.target.vy * 0.25 };
        kickPass(ball, p, lead);
        match.passCooldown[p.team] = AI.passCooldown;
        match.events.push('pass');
      } else if (action.type === 'shoot') {
        const goalX = p.team === 'home' ? PITCH.width : 0;
        kickShot(ball, p, goalX, action.aim, action.power);
        p.shootAnim = 0.35; // cosmetic: the renderer shows the shooting pose
        match.events.push('shoot');
      }
    }
  }

  // Move everyone, and keep them on the pitch (goalkeepers stay near their goal).
  for (const p of match.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(0.5, Math.min(PITCH.width - 0.5, p.x));
    p.y = Math.max(0.5, Math.min(PITCH.height - 0.5, p.y));
    if (p.role === 'GK') {
      const gx = p.team === 'home' ? 2.5 : PITCH.width - 2.5;
      p.x = Math.max(gx - 3, Math.min(gx + 3, p.x));
    }
  }
  // Separation: nobody stands inside another player, so a scrum reads as a scrum and
  // not a single dot. Kept just inside tackle range, so a press can still win the ball.
  for (let i = 0; i < match.players.length; i += 1) {
    for (let j = i + 1; j < match.players.length; j += 1) {
      const a = match.players[i];
      const b = match.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 1.6;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // A defender pressing the carrier long enough wins the ball.
  if (ball.owner) {
    for (const p of match.players) {
      if (p.team === ball.owner.team || p === ball.owner) continue;
      if (dist(p, ball.owner) < PLAYER.tackleRadius) {
        p.pressTime += dt;
        if (p.pressTime >= PLAYER.tackleSeconds) {
          p.pressTime = 0;
          placeAtFeet(ball, p);
          match.events.push('tackle');
          break;
        }
      } else {
        p.pressTime = 0;
      }
    }
  }

  // A free ball can be trapped by the first player close enough to it — but not in
  // the instant after a pass or shot, while it is still leaving the boot.
  if (!ball.owner && ball.noTrap <= 0) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const reach = speed > BALL.maxTrapSpeed ? 0.9 : PLAYER.captureRadius;
    let best = null;
    let bestD = Infinity;
    for (const p of match.players) {
      const d = dist(p, ball);
      if (d < reach && d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      placeAtFeet(ball, best);
      match.events.push('trap');
    }
  }

  const out = stepBall(ball, dt);
  if (out === 'goal-home' || out === 'goal-away') {
    const scoring = out === 'goal-home' ? 'home' : 'away';
    const defending = opponent(scoring);
    if (!keeperSaves(match, ball, defending)) onGoal(match, scoring);
  } else if (out) {
    restartAfterOut(match, out);
  }
}

/** Start the match from the title screen: kickoff, whistle, clock running. */
export function startMatch(match) {
  resetKickoff(match, 'home');
  match.phase = PHASE_PLAY;
  match.clock = MATCH_SECONDS;
  match.score = { home: 0, away: 0 };
  match.events.push('kickoff');
}

/** Clock as "MM:SS" for the scoreboard. */
export function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
