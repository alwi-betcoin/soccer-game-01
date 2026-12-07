// Game loop, match states and staged screenshot scenes.
// One job: wiring input, world and renderer into a playable match.
import { CANVAS, TUNING, PITCH } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

// Pitch dimensions, kept beside the other imports for the staged scenes below.
const PITCH_WIDTH = PITCH.width;
const PITCH_HEIGHT = PITCH.height;

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundBank();

let state = 'menu'; // menu | countdown | play | goal | paused | end
let countdown = TUNING.kickoffCountdown;
let lastTime = performance.now();
let elapsed = 0;

// --- staged screenshot scenes (?shot=menu|play|goal|end&seed=1) --------
function stageShot(kind) {
  if (kind === 'menu') {
    state = 'menu';
    return;
  }
  if (kind === 'play') {
    // Mid-match moment: 1-0, 01:12 left, ball mid-pitch, both teams spread.
    world.resetMatch();
    world.scoreHome = 1;
    world.timeLeft = 72;
    const cx = world.pitchLeft() + PITCH_WIDTH / 2;
    const cy = world.pitchCenterY();
    world.ball.owner = null;
    world.ball.x = cx + 60;
    world.ball.y = cy - 30;
    world.ball.vx = 120;
    world.ball.vy = 40;
    // Spread both teams across the pitch for a readable cover.
    const spots = [
      [0.10, 0.50], [0.28, 0.24], [0.30, 0.74], [0.52, 0.42], [0.62, 0.62],
      [0.90, 0.50], [0.72, 0.28], [0.70, 0.72], [0.48, 0.58], [0.38, 0.30],
    ];
    world.players.forEach((p, i) => {
      const [fx, fy] = spots[i];
      p.x = world.pitchLeft() + fx * PITCH_WIDTH;
      p.y = world.pitchTop() + fy * PITCH_HEIGHT;
    });
    world.controlledIndex = 4;
    state = 'play';
    return;
  }
  if (kind === 'goal') {
    world.resetMatch();
    world.scoreHome = 2;
    world.scoreAway = 1;
    world.timeLeft = 45;
    world.goalScorer = 'home';
    world.goalTimer = TUNING.goalBannerSeconds - 0.4;
    world.ball.x = world.pitchRight() - 30;
    world.ball.y = world.pitchCenterY();
    world.ball.owner = null;
    state = 'goal';
    return;
  }
  if (kind === 'end') {
    world.resetMatch();
    world.scoreHome = 2;
    world.scoreAway = 1;
    world.timeLeft = 0;
    world.shotsHome = 9;
    world.shotsAway = 6;
    world.passesHome = 34;
    world.passesAway = 27;
    state = 'end';
  }
}

// Staged scenes render once and stay still for the screenshot.
if (shot) {
  stageShot(shot);
  // A staged scene renders once and stays still for the screenshot.
  renderer.draw(world, state, { time: 1.6, countdown });
} else {
  requestAnimationFrame(frame);
}

function startMatch() {
  world.resetMatch();
  countdown = TUNING.kickoffCountdown;
  state = 'countdown';
  sound.ensure();
  sound.click();
  sound.whistle(1);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (input.wasPressed('m')) {
    sound.ensure();
    const muted = sound.toggleMute();
    document.getElementById('status').textContent = muted ? 'Sound muted' : 'Sound on';
  }

  if (state === 'menu') {
    if (input.wasPressed('enter') || input.wasClicked()) startMatch();
  } else if (state === 'countdown') {
    countdown -= dt;
    if (countdown <= 0) {
      state = 'play';
      sound.whistle(1);
    }
  } else if (state === 'play') {
    if (input.wasPressed('p') || input.wasPressed('escape')) {
      state = 'paused';
    } else {
      const before = world.goalTimer;
      world.update(dt, input, sound, 'play');
      if (world.goalTimer > 0 && before <= 0) state = 'goal';
      if (world.timeLeft <= 0) {
        state = 'end';
        sound.whistle(3);
      }
    }
  } else if (state === 'goal') {
    world.update(dt, input, sound, 'play');
    if (world.goalTimer <= 0) {
      world.resetKickoff(world.goalScorer === 'home' ? 'away' : 'home');
      countdown = 1;
      state = 'countdown';
    }
  } else if (state === 'paused') {
    if (input.wasPressed('p') || input.wasPressed('escape') || input.wasClicked()) state = 'play';
    if (input.wasPressed('r')) startMatch();
  } else if (state === 'end') {
    if (input.wasPressed('r') || input.wasClicked()) startMatch();
  }

  const showState = state === 'goal' ? 'goal' : state;
  renderer.draw(world, showState, { time: elapsed, countdown });
  input.consume();
  requestAnimationFrame(frame);
}

// Announce the match state for screen readers.
const statusEl = document.getElementById('status');
if (statusEl) {
  statusEl.textContent = 'Meridian Strikers versus Harbor Rovers. Press Enter to kick off.';
}
