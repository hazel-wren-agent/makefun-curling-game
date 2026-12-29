// Stone motion: glide, curl, sweeping and collisions.
//
// A stone carries a position, a velocity and a rotation (-1, 0 or +1 picked at
// delivery). Ice friction bleeds speed at a steady rate; the rotating stone
// also drifts sideways (the curl), harder as it slows. Sweeping in front of a
// stone polishes the pebble: friction drops, so the stone runs farther, and
// the polished track holds it straighter, so the curl fades too.

import { PHYSICS, SHEET, VIEW } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y,
    vx: 0, vy: 0,
    rotation: 0,
    moving: false,
    live: true, // still counts (has not been removed by a rule)
    swept: false, // being swept this frame
    trail: [], // recent positions, for the brush/scuff marks
  };
}

export function speedOf(s) {
  return Math.hypot(s.vx, s.vy);
}

function stepStone(s, dt, sweeping) {
  const speed = speedOf(s);
  if (speed <= 0) { s.moving = false; return; }

  const friction = sweeping ? PHYSICS.sweepFriction : PHYSICS.friction;
  // Curl grows as the stone slows: a gentle bend early, a hook at the end.
  const slowFactor = Math.min(1, Math.max(0, (420 - speed) / 420));
  const curl = s.rotation * PHYSICS.curlAccel * (0.25 + slowFactor)
    * (sweeping ? PHYSICS.curlFade : 1);

  // The curl acts across the direction of travel.
  const ux = s.vx / speed, uy = s.vy / speed;
  const px = -uy, py = ux;

  let nvx = s.vx + px * curl * dt;
  let nvy = s.vy + py * curl * dt;

  // Friction opposes the (new) direction of travel.
  const ns = Math.hypot(nvx, nvy);
  const drop = friction * dt;
  if (ns <= drop || ns < PHYSICS.minSpeed) {
    s.vx = 0; s.vy = 0; s.moving = false;
  } else {
    const keep = (ns - drop) / ns;
    s.vx = nvx * keep; s.vy = nvy * keep;
    s.moving = true;
  }

  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // Side boards: a stone that reaches them clatters and stays in play.
  const lo = VIEW.marginX + SHEET.stoneR;
  const hi = VIEW.width - VIEW.marginX - SHEET.stoneR;
  if (s.x < lo) { s.x = lo; s.vx = Math.abs(s.vx) * PHYSICS.wallRestitution; }
  if (s.x > hi) { s.x = hi; s.vx = -Math.abs(s.vx) * PHYSICS.wallRestitution; }
  if (s.y < SHEET.stoneR + 6) { s.y = SHEET.stoneR + 6; s.vy = Math.abs(s.vy) * PHYSICS.wallRestitution; }
  if (s.y > VIEW.height - SHEET.stoneR - 6) {
    s.y = VIEW.height - SHEET.stoneR - 6;
    s.vy = -Math.abs(s.vy) * PHYSICS.wallRestitution;
  }

  s.trail.push({ x: s.x, y: s.y, swept: sweeping });
  if (s.trail.length > 90) s.trail.shift();
}

// Equal-mass elastic collisions: swap the velocity components along the line
// between centres, keep the rest, then separate the pair so they do not stick.
function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = SHEET.stoneR * 2;
  if (dist === 0 || dist >= minDist) return false;
  const nx = dx / dist, ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;

  const avn = a.vx * nx + a.vy * ny;
  const bvn = b.vx * nx + b.vy * ny;
  if (avn - bvn <= 0) return true; // already parting
  const e = PHYSICS.restitution;
  const aNext = ((1 - e) / 2) * avn + ((1 + e) / 2) * bvn;
  const bNext = ((1 + e) / 2) * avn + ((1 - e) / 2) * bvn;
  a.vx += (aNext - avn) * nx; a.vy += (aNext - avn) * ny;
  b.vx += (bNext - bvn) * nx; b.vy += (bNext - bvn) * ny;
  a.moving = speedOf(a) >= PHYSICS.minSpeed;
  b.moving = speedOf(b) >= PHYSICS.minSpeed;
  return true;
}

// Advance every stone. `sweepTarget` is the stone the player is sweeping (or
// null); the AI sweeps its own stones on its own judgement, flagged per stone.
export function stepWorld(stones, dt, sweepTarget) {
  let anyMoving = false;
  for (const s of stones) {
    if (!s.live) continue;
    const sweeping = s === sweepTarget || s.aiSweep === true;
    s.swept = sweeping && s.moving;
    if (s.moving) { stepStone(s, dt, sweeping); anyMoving = true; }
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.live && b.live && (a.moving || b.moving)) collide(a, b);
    }
  }
  return stones.some((s) => s.live && s.moving);
}

// Rules that remove a stone once everything has settled: fully past the back
// line, or a delivered stone that never crossed the far hog line in full.
export function settleStone(s, wasDelivered) {
  if (!s.live) return;
  if (s.y - SHEET.stoneR < SHEET.backLineY) s.live = false;
  if (wasDelivered && s.y - SHEET.stoneR > SHEET.farHogY) s.live = false;
}

export function inHouse(s) {
  const d = Math.hypot(s.x - VIEW.width / 2, s.y - SHEET.houseY);
  return d <= SHEET.houseR + SHEET.stoneR;
}

export function distanceToButton(s) {
  return Math.hypot(s.x - VIEW.width / 2, s.y - SHEET.houseY);
}

// End scoring: the team with the stone closest to the button counts one point
// per stone closer than the best opposing stone. No stone in the house, no score.
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: -1, points: 0 };
  const winner = inPlay[0].team;
  let points = 0;
  for (const s of inPlay) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}
