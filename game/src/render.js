// Everything the eye sees: the painted pitch and crowd as the render layer, the players
// and ball drawn on top of it, the scoreboard, the banners, and the title and full-time
// screens. Nothing here changes the match; it only paints `match`.
import { AWAY, BALL, HOME, MATCH_SECONDS, PITCH, PITCH_IMAGE, PLAYER, VIEW, VIEW_OF_PITCH } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, clockText } from './world.js';

/** Load the two paintings. Resolves when both are ready (or have failed). */
export function loadAssets() {
  const assets = { pitch: new Image(), crowd: new Image() };
  const loaded = Promise.all([
    new Promise((resolve) => { assets.pitch.onload = resolve; assets.pitch.onerror = resolve; assets.pitch.src = 'assets/pitch.jpg'; }),
    new Promise((resolve) => { assets.crowd.onload = resolve; assets.crowd.onerror = resolve; assets.crowd.src = 'assets/crowd.jpg'; }),
  ]);
  return { assets, loaded };
}

/** World x -> screen x, using the painted touchlines as the anchor. */
export function toScreenX(wx) {
  return VIEW_OF_PITCH.x0 + wx * VIEW_OF_PITCH.scaleX;
}
/** World y -> screen y. */
export function toScreenY(wy) {
  return VIEW_OF_PITCH.y0 + wy * VIEW_OF_PITCH.scaleY;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowdBackdrop(ctx, assets, alpha) {
  const img = assets.crowd;
  if (!img.complete || !img.naturalWidth) {
    ctx.fillStyle = '#0d1f14';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    return;
  }
  const scale = Math.max(VIEW.width / img.naturalWidth, VIEW.height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (VIEW.width - w) / 2, (VIEW.height - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

function drawPitch(ctx, assets) {
  const img = assets.pitch;
  if (img.complete && img.naturalWidth) {
    ctx.drawImage(img, PITCH_IMAGE.srcX, PITCH_IMAGE.srcY, PITCH_IMAGE.srcW, PITCH_IMAGE.srcH,
      PITCH_IMAGE.dstX, PITCH_IMAGE.dstY, PITCH_IMAGE.dstW, PITCH_IMAGE.dstH);
  } else {
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(VIEW_OF_PITCH.x0, 0, VIEW_OF_PITCH.x0 + 1092, VIEW.height);
  }
}

function drawScoreboard(ctx, match) {
  const w = 580;
  const h = 48;
  const x = (VIEW.width - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(8, 12, 24, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ff7a7a';
  ctx.fillText(HOME.short, x + 105, y + h / 2 + 1);
  ctx.fillStyle = '#7ab5ff';
  ctx.fillText(AWAY.short, x + w - 105, y + h / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2 - 52, y + h / 2 + 1);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(clockText(match), x + w / 2 + 118, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('2-MINUTE MATCH', x + w / 2 - 52, y + h - 11);
}

function drawPlayer(ctx, p, isControlled) {
  const sx = toScreenX(p.x);
  const sy = toScreenY(p.y);
  const r = PLAYER.radius * VIEW_OF_PITCH.scaleX;
  // Drop shadow on the grass.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The controlled player gets a white ring so the eye never loses them.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r - 14);
    ctx.lineTo(sx - 6, sy - r - 5);
    ctx.lineTo(sx + 6, sy - r - 5);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt: team colour, dark trim, white number.
  ctx.fillStyle = p.colour;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), sx, sy + 0.5);
  if (p.dive > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Stamina bar under the controlled player: green while fresh, red when spent.
  if (isControlled) {
    const bw = 34;
    const bx = sx - bw / 2;
    const by = sy + r + 8;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(ctx, bx - 1, by - 1, bw + 2, 7, 3);
    ctx.fill();
    ctx.fillStyle = p.stamina > 50 ? '#37d67a' : p.stamina > 25 ? '#ffd23e' : '#ff5252';
    roundRect(ctx, bx, by, bw * (p.stamina / 100), 5, 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const sx = toScreenX(ball.x);
  const sy = toScreenY(ball.y);
  const heightPx = ball.z * 2.4; // how high the ball looks above the grass
  const scale = 1 + ball.z * 0.05;
  const r = BALL.radius * VIEW_OF_PITCH.scaleX * scale;
  // Shadow stays on the ground and shrinks as the ball rises.
  const shadowR = Math.max(2.5, r * (1 - ball.z * 0.06));
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0.12, 0.4 - ball.z * 0.05)})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 5, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // A fast ball stretches into a streak so it still reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 18 && !ball.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx - (ball.vx / speed) * 22, sy - heightPx - (ball.vy / speed) * 22);
    ctx.lineTo(sx, sy - heightPx);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy - heightPx, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(sx - r * 0.25, sy - heightPx - r * 0.2, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, match) {
  for (const pt of match.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.colour;
    ctx.fillRect(toScreenX(pt.x) - pt.size / 2, toScreenY(pt.y) - pt.size / 2, pt.size, pt.size * 0.7);
  }
  ctx.globalAlpha = 1;
}

function drawToast(ctx, match) {
  if (match.toastTimer <= 0) return;
  ctx.globalAlpha = Math.min(1, match.toastTimer);
  ctx.fillStyle = 'rgba(8, 12, 24, 0.8)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const w = ctx.measureText(match.toast).width + 28;
  roundRect(ctx, (VIEW.width - w) / 2, 66, w, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.toast, VIEW.width / 2, 81);
  ctx.globalAlpha = 1;
}

function drawHintBar(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 24, 0.75)';
  roundRect(ctx, 290, VIEW.height - 44, 700, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows — move      SHIFT — sprint      SPACE — pass      hold SPACE — shoot', VIEW.width / 2, VIEW.height - 27);
}

function drawChargeBar(ctx, match, charge) {
  if (charge === null || !match.controlled) return;
  const p = match.controlled;
  const sx = toScreenX(p.x);
  const sy = toScreenY(p.y) - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, sx - 31, sy - 6, 62, 12, 6);
  ctx.fill();
  ctx.fillStyle = charge < 0.6 ? '#ffd23e' : '#ff5252';
  roundRect(ctx, sx - 29, sy - 4, 58 * Math.min(1, charge), 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOOT', sx, sy - 12);
}

function drawTitle(ctx, assets) {
  drawCrowdBackdrop(ctx, assets, 1);
  ctx.fillStyle = 'rgba(6, 10, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('UNDER THE LIGHTS  ·  A TWO-MINUTE MATCH', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('EMBER ROVERS', VIEW.width / 2, 245);
  ctx.fillStyle = '#ff7a7a';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('vs', VIEW.width / 2, 295);
  ctx.fillStyle = '#7ab5ff';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.fillText('AZURE TIDE', VIEW.width / 2, 375);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('You are Ember Rovers, in red. Control the player with the white ring.', VIEW.width / 2, 440);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move      SHIFT — sprint (drains stamina)', VIEW.width / 2, 490);
  ctx.fillText('SPACE — pass to a teammate      hold SPACE, release — shoot at goal', VIEW.width / 2, 522);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 600);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 10, 20, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, VIEW.width / 2, 340);
  ctx.font = 'bold 28px system-ui, sans-serif';
  const result = match.score.home > match.score.away
    ? 'EMBER ROVERS WIN!'
    : match.score.home < match.score.away ? 'AZURE TIDE WIN!' : 'IT ENDS ALL SQUARE';
  ctx.fillStyle = match.score.home >= match.score.away ? '#ff7a7a' : '#7ab5ff';
  ctx.fillText(result, VIEW.width / 2, 400);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Ember Rovers vs Azure Tide — two minutes, played out.', VIEW.width / 2, 450);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 520);
}

/** Paint the whole frame. `hud` carries the live shot charge (0..1, or null). */
export function draw(ctx, match, assets, hud = {}) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (match.phase === PHASE_TITLE) {
    drawTitle(ctx, assets);
    return;
  }
  drawCrowdBackdrop(ctx, assets, 1);
  drawPitch(ctx, assets);
  for (const p of match.players) drawPlayer(ctx, p, p === match.controlled);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match);
  drawToast(ctx, match);
  if (match.phase === PHASE_PLAY && match.clock > MATCH_SECONDS - 8) drawHintBar(ctx);
  if (hud.charge !== undefined) drawChargeBar(ctx, match, hud.charge);

  if (match.phase === PHASE_GOAL) {
    // The crowd flashes: the stands wash over the pitch as the goal goes in.
    const pulse = 0.30 + 0.12 * Math.sin(performance.now() / 120);
    drawCrowdBackdrop(ctx, assets, pulse);
    drawConfetti(ctx, match);
    ctx.fillStyle = 'rgba(6, 10, 20, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText('GOAL!', VIEW.width / 2, 330);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(match.goalText, VIEW.width / 2, 390);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${HOME.short} ${match.score.home} – ${match.score.away} ${AWAY.short}`, VIEW.width / 2, 435);
  }
  if (match.phase === PHASE_FULLTIME) drawFullTime(ctx, match);
}
