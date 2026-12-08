// Ember Rovers vs Azure Tide — boot, the game loop, and the screenshot scenes.
// A 2-minute top-down soccer match on a painted pitch: pass, sprint, shoot, and the
// crowd erupts when the ball crosses the line.
import { MATCH_SECONDS } from './config.js';
import { attachInput, createInput, moveVector, sprintHeld, takeActions, SHOOT_MIN_HOLD } from './input.js';
import { PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './world.js';
import { draw, loadAssets } from './render.js';
import { matchForShot } from './shots.js';
import { createAudio, playCheer, playKick, playPass, playWhistle, startAudio } from './audio.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const { assets, loaded } = loadAssets();
const audio = createAudio();
const input = createInput();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 20261207) || 20261207;

let match = shotName ? matchForShot(shotName, seed) : createMatch(seed);
window.__match = match;
window.__input = input;

function drainEvents() {
  for (const event of match.events) {
    if (event === 'goal') playCheer(audio);
    else if (event === 'kickoff') playWhistle(audio, 1);
    else if (event === 'fulltime') playWhistle(audio, 3);
    else if (event === 'shoot') playKick(audio, 0.9);
    else if (event === 'pass') playPass(audio);
    else if (event === 'tackle') playKick(audio, 0.3);
  }
  match.events.length = 0;
}

function startFromTitle() {
  startAudio(audio);
  if (match.phase === PHASE_TITLE) {
    startMatch(match);
    drainEvents();
  }
}

attachInput(input, startFromTitle);
window.addEventListener('keydown', (event) => {
  if (event.code === 'Enter') startFromTitle();
  if (event.code === 'KeyR' && match.phase === PHASE_FULLTIME) {
    startAudio(audio);
    startMatch(match);
    drainEvents();
  }
});

function liveInput() {
  const move = moveVector(input);
  const actions = takeActions(input);
  return { mx: move.x, my: move.y, sprint: sprintHeld(input), pass: actions.pass, shoot: actions.shoot };
}

function chargeNow() {
  if (input.spaceDownAt === null) return null;
  return Math.min(1, (performance.now() - input.spaceDownAt) / (SHOOT_MIN_HOLD * 3));
}

if (shotName) {
  // Screenshot mode: paint one deterministic frame once the paintings are in.
  loaded.then(() => {
    draw(ctx, match, assets, {});
    window.__shotReady = true;
  });
} else {
  // The live game: fixed-step simulation, rendered every animation frame.
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      if (match.phase === PHASE_PLAY) stepMatch(match, liveInput(), STEP, audio);
      else stepMatch(match, { mx: 0, my: 0, sprint: false, pass: false, shoot: null }, STEP, audio);
      drainEvents();
      acc -= STEP;
    }
    draw(ctx, match, assets, { charge: chargeNow() });
    requestAnimationFrame(frame);
  }
  loaded.then(() => requestAnimationFrame(frame));
}
