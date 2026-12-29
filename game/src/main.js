// Aurora Sheet Curling — game flow, input and the match loop.
//
// You are Ruby; the house AI is Amber. Ends alternate stone for stone, the
// hammer (last stone of the end) is the advantage, and an end scores for the
// team lying closest to the button. Drag from the hack to aim and set the
// weight, release to deliver, then sweep your own stone home with the mouse
// or Space. Q / E choose the handle (in-turn / out-turn), W straightens it.
//
// Screenshot scenes: ?shot=start|play|end&seed=N freezes a representative
// moment of the game (used for the entry's screenshots, handy for sharing).

import { MATCH, PHYSICS, SHEET, VIEW } from './config.js';
import { makeStone, settleStone, scoreEnd, stepWorld } from './physics.js';
import { aiWantsSweep, planThrow } from './ai.js';
import { drawScene } from './render.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const rand = mulberry32(seed * 7919 + 13);
const shot = params.get('shot');

const canvas = document.getElementById('sheet');
const ctx = canvas.getContext('2d');
const CX = VIEW.width / 2;

const state = {
  stones: [],
  end: 1,
  ends: MATCH.ends,
  scores: [0, 0],
  hammer: MATCH.playerTeam,
  delivered: [0, 0],
  phase: 'aim', // aim | ai | slide | endOver | matchOver
  aim: null,
  message: '',
  messageUntil: 0,
  current: null, // the stone in the hack / running
  aiPlan: null,
  aiTimer: 0,
  phaseTimer: 0,
  sweepHeld: false,
  rotation: 1,
};

function stonesLeft() {
  return [
    MATCH.stonesPerTeam - state.delivered[0],
    MATCH.stonesPerTeam - state.delivered[1],
  ];
}

function nextTeamToThrow() {
  const thrown = state.delivered[0] + state.delivered[1];
  const total = MATCH.stonesPerTeam * 2;
  if (thrown >= total) return -1;
  const nonHammer = 1 - state.hammer;
  return thrown % 2 === 0 ? nonHammer : state.hammer;
}

function spawnAtHack(team) {
  const s = makeStone(team, CX, SHEET.hackY);
  state.stones.push(s);
  state.current = s;
  return s;
}

function beginTurn() {
  const team = nextTeamToThrow();
  if (team === -1) { finishEnd(); return; }
  const s = spawnAtHack(team);
  if (team === MATCH.playerTeam) {
    state.phase = 'aim';
    state.aim = null;
  } else {
    state.phase = 'ai';
    state.aiTimer = 0.7;
    state.aiPlan = planThrow(state.stones.filter((x) => x !== s), team, rand);
  }
}

function deliver(stone, vx, vy, rotation) {
  stone.vx = vx; stone.vy = vy;
  stone.rotation = rotation;
  stone.moving = true;
  state.delivered[stone.team]++;
  state.phase = 'slide';
  state.aim = null;
}

function finishEnd() {
  const { team, points } = scoreEnd(state.stones);
  if (team === -1) {
    showMessage('BLANK END — NO SCORE', 2600);
  } else {
    state.scores[team] += points;
    showMessage(`${team === 0 ? 'RUBY' : 'AMBER'} SCORES ${points}`, 2600);
    state.hammer = 1 - team;
  }
  state.phase = 'endOver';
  state.phaseTimer = 2.8;
}

function nextEnd() {
  state.end++;
  if (state.end > state.ends) {
    state.phase = 'matchOver';
    const [r, a] = state.scores;
    showMessage(r === a ? 'MATCH TIED' : r > a ? 'RUBY WINS THE MATCH 🏆' : 'AMBER WINS THE MATCH', 60000);
    return;
  }
  state.stones = [];
  state.delivered = [0, 0];
  state.current = null;
  beginTurn();
}

function showMessage(text, ms) {
  state.message = text;
  state.messageUntil = performance.now() + ms;
}

// --- tiny original sound effects (WebAudio, started on first gesture) ---
let audio = null;
function beep(freq, dur, gain = 0.05) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration; the game plays without it */ }
}

// --- input ---
let dragging = false;
function pointerPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (VIEW.width / rect.width),
    y: (ev.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  if (state.phase === 'aim' && state.current) {
    dragging = true;
    updateAim(pointerPos(ev));
  }
  if (state.phase === 'slide') state.sweepHeld = true;
});
window.addEventListener('pointermove', (ev) => {
  if (dragging) updateAim(pointerPos(ev));
});
window.addEventListener('pointerup', (ev) => {
  if (dragging && state.phase === 'aim' && state.aim) {
    const { angle, power } = state.aim;
    const speed = PHYSICS.minThrowSpeed
      + power * (PHYSICS.maxThrowSpeed - PHYSICS.minThrowSpeed);
    deliver(state.current, Math.sin(angle) * speed, -Math.cos(angle) * speed, state.rotation);
    beep(220, 0.12, 0.04);
  }
  dragging = false;
  state.sweepHeld = false;
});
window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') { state.sweepHeld = true; ev.preventDefault(); }
  if (ev.key === 'q' || ev.key === 'Q') state.rotation = -1;
  if (ev.key === 'e' || ev.key === 'E') state.rotation = 1;
  if (ev.key === 'w' || ev.key === 'W') state.rotation = 0;
  if ((ev.key === 'r' || ev.key === 'R') && state.phase === 'matchOver') location.reload();
});
window.addEventListener('keyup', (ev) => {
  if (ev.code === 'Space') state.sweepHeld = false;
});

function updateAim(p) {
  const dx = p.x - CX, dy = SHEET.hackY - p.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.max(-0.46, Math.min(0.46, Math.atan2(dx, dy)));
  const power = Math.max(0.08, Math.min(1, dist / PHYSICS.maxDrag));
  state.aim = { fromX: CX, fromY: SHEET.hackY, angle, power, rotation: state.rotation };
}

// --- screenshot scenes ---
function placeStone(team, x, y, opts = {}) {
  const s = makeStone(team, x, y);
  Object.assign(s, opts);
  state.stones.push(s);
  return s;
}

function setupShotScene(kind) {
  if (kind === 'start') {
    state.hammer = 0;
    state.phase = 'aim';
    const s = spawnAtHack(0);
    state.current = s;
    state.aim = { fromX: CX, fromY: SHEET.hackY, angle: 0.05, power: 0.62, rotation: 1 };
    showMessage('END 1 — RUBY HAS THE HAMMER', 60000);
  } else if (kind === 'play') {
    state.end = 2; state.scores = [2, 1]; state.hammer = 1;
    state.delivered = [3, 4];
    placeStone(0, CX + 34, SHEET.houseY + 18); // Ruby shot stone
    placeStone(1, CX - 74, SHEET.houseY - 46);
    placeStone(0, CX + 8, SHEET.houseY + 252); // Ruby guard
    placeStone(1, CX - 150, SHEET.houseY + 130);
    const runner = placeStone(1, CX - 42, 706, { moving: true });
    runner.handleAngle = 0.6;
    for (let y = 1010; y >= 716; y -= 16) {
      runner.trail.push({ x: CX - 42 + Math.sin(y / 90) * 7, y, swept: y < 940 });
    }
    state.phase = 'slide';
    state.current = runner;
  } else if (kind === 'end') {
    state.end = 1; state.scores = [2, 0]; state.hammer = 1;
    state.delivered = [6, 6];
    placeStone(0, CX + 10, SHEET.houseY + 6);
    placeStone(0, CX - 52, SHEET.houseY + 44);
    placeStone(1, CX + 88, SHEET.houseY - 30);
    placeStone(0, CX + 130, SHEET.houseY + 96);
    placeStone(1, CX - 168, SHEET.houseY + 150);
    placeStone(1, CX + 40, SHEET.houseY + 300);
    state.phase = 'endOver';
    showMessage('RUBY SCORES 2', 60000);
  }
}

// --- main loop ---
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!shot) {
    if (state.phase === 'ai') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0 && state.current) {
        const p = state.aiPlan;
        deliver(state.current, p.vx, p.vy, p.rotation);
        beep(196, 0.12, 0.035);
      }
    } else if (state.phase === 'slide') {
      const mine = state.current && state.current.team === MATCH.playerTeam;
      const target = mine && state.sweepHeld ? state.current : null;
      if (state.current && state.current.team !== MATCH.playerTeam) {
        state.current.aiSweep = aiWantsSweep(state.current, state.aiPlan);
      }
      let running = true;
      const sub = 3;
      for (let i = 0; i < sub && running; i++) {
        running = stepWorld(state.stones, dt / sub, target);
      }
      for (const s of state.stones) {
        if (s.moving) s.handleAngle = (s.handleAngle ?? 0) + s.rotation * dt * 1.4;
      }
      if (!running) {
        if (state.current) settleStone(state.current, true);
        state.current = null;
        beginTurn();
      }
    } else if (state.phase === 'endOver') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) nextEnd();
    }
  }

  drawScene(ctx, {
    stones: state.stones,
    aim: state.phase === 'aim' ? state.aim : null,
    end: state.end,
    ends: state.ends,
    scores: state.scores,
    hammer: state.hammer,
    stonesLeft: stonesLeft(),
    message: performance.now() < state.messageUntil ? state.message : '',
    phase: state.phase,
  }, mulberry32(1234));
  window.__gameReady = true; // lets screenshot tooling wait for a real frame
  requestAnimationFrame(frame);
}

if (shot) setupShotScene(shot);
else beginTurn();
requestAnimationFrame(frame);
