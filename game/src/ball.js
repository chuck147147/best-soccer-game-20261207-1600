// The ball: rolling and flying physics, passes, shots, and who owns it.
import { BALL, PITCH } from './config.js';

/** A fresh ball at the centre spot, owned by nobody. */
export function createBall() {
  return {
    x: PITCH.width / 2, y: PITCH.height / 2, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null,      // the player carrying it, or null while it travels
    lastTouch: null,  // 'home' | 'away' | null: who touched it last
    moving: false,    // true while it travels after a pass or a shot
    noTrap: 0,        // seconds after a pass/shot during which nobody may trap it
  };
}

/** Put the ball at a player's feet, owned by them. */
export function placeAtFeet(ball, player) {
  ball.owner = player;
  ball.x = player.x;
  ball.y = player.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.moving = false;
  ball.lastTouch = player.team;
}

/** A pass: the ball leaves the owner's feet toward `target` (a point, or a player whose
 *  run is led), travelling flat and fast enough to beat a press. */
export function kickPass(ball, from, target) {
  const tx = target.x !== undefined ? target.x : target;
  const ty = target.y !== undefined ? target.y : target;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / dist) * BALL.passSpeed;
  ball.vy = (dy / dist) * BALL.passSpeed;
  ball.vz = 0;
  ball.moving = true;
  ball.noTrap = 0.35; // let the pass travel: nobody traps it at the passer's feet
  ball.lastTouch = from.team;
}

/** A shot: the ball leaves toward the goal with power 0..1. A hard shot rises off the
 *  ground (z velocity), so it visibly climbs as it flies. */
export function kickShot(ball, from, goalX, aimY, power) {
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = BALL.shotSpeed + power * 14;
  ball.owner = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = power * BALL.shotRise;
  ball.moving = true;
  ball.noTrap = 0.35; // a shot cannot be trapped at the shooter's feet either
  ball.lastTouch = from.team;
}

/** Step the ball one frame. A carried ball rides at its owner's feet; a free ball rolls,
 *  flies, bounces, and slows. Returns 'goal-home' | 'goal-away' | 'out-top' | 'out-bottom'
 *  | 'out-goal-line' when it leaves the pitch, else null. */
export function stepBall(ball, dt) {
  if (ball.noTrap > 0) ball.noTrap -= dt;
  if (ball.owner) {
    ball.x = ball.owner.x;
    ball.y = ball.owner.y;
    ball.z = 0;
    return null;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0 && ball.vz < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * BALL.bounce;
    if (Math.abs(ball.vz) < 1) ball.vz = 0;
  }
  const drag = ball.z > 0 ? BALL.airFriction : BALL.friction;
  const slow = Math.exp(-drag * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  if (Math.hypot(ball.vx, ball.vy) < 0.4) {
    ball.vx = 0;
    ball.vy = 0;
    ball.moving = false;
  }
  // Goal mouths: the ball may cross the goal line between the posts.
  const inMouth = ball.y >= PITCH.goalY0 && ball.y <= PITCH.goalY1;
  if (ball.x < 0) return inMouth ? 'goal-away' : 'out-goal-line';
  if (ball.x > PITCH.width) return inMouth ? 'goal-home' : 'out-goal-line';
  if (ball.y < 0) return 'out-top';
  if (ball.y > PITCH.height) return 'out-bottom';
  return null;
}

/** How fast the ball is travelling across the ground, for the renderer's motion blur. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
