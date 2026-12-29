// The house AI: it reads the sheet and picks a shot, then delivers it with a
// human amount of scatter. Given a target point it works out the delivery
// speed from the friction model (distance under steady deceleration), aims a
// touch wide to allow for the curl it chose, and decides on the way whether
// its brush can rescue a stone that is dying short.

import { PHYSICS, SHEET, VIEW } from './config.js';
import { distanceToButton, inHouse } from './physics.js';

function speedForDistance(dist) {
  // v^2 = 2 * a * d under steady friction; add a margin for the curl's drag.
  return Math.sqrt(2 * PHYSICS.friction * dist) * 1.015;
}

export function planThrow(stones, team, rand) {
  const cx = VIEW.width / 2;
  const mine = stones.filter((s) => s.live && s.team === team);
  const theirs = stones.filter((s) => s.live && s.team !== team);
  const shotStone = [...mine, ...theirs].sort(
    (a, b) => distanceToButton(a) - distanceToButton(b),
  )[0];

  let target;
  let takeout = false;
  if (shotStone && shotStone.team !== team && inHouse(shotStone)) {
    // Their stone is counting: try to knock it out of the rings.
    target = { x: shotStone.x, y: shotStone.y };
    takeout = true;
  } else if (shotStone && shotStone.team === team) {
    // We hold shot stone: guard it, short and in front of the house.
    target = { x: cx + (rand() - 0.5) * 90, y: SHEET.houseY + SHEET.houseR + 90 };
  } else {
    // Draw at the button, shaded to one side.
    target = { x: cx + (rand() - 0.5) * 70, y: SHEET.houseY + (rand() - 0.5) * 60 };
  }

  const from = { x: cx, y: SHEET.hackY };
  const dist = Math.hypot(target.x - from.x, target.y - from.y);
  let speed = speedForDistance(dist);
  if (takeout) speed *= 1.22; // hit weight: arrive with something left

  // Aim: mostly at the target, bent against the curl we are about to throw.
  const rotation = rand() < 0.5 ? -1 : 1;
  const angle = Math.atan2(target.x - from.x, -(target.y - from.y));
  const scatter = (rand() - 0.5) * 0.028;
  const curlComp = rotation * 0.012;
  const finalAngle = angle + scatter + curlComp;

  return {
    vx: Math.sin(finalAngle) * speed,
    vy: -Math.cos(finalAngle) * speed,
    rotation,
    targetY: target.y,
  };
}

// While its stone runs, the AI sweeps only when the stone is projected to die
// short of its target: sweeping polishes the ice, so a stone carried the whole
// way would blow through the house and out the back.
export function aiWantsSweep(stone, plan) {
  if (!stone.moving || !plan) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  const remaining = stone.y - plan.targetY;
  if (remaining < 60) return false;
  const stoppingDistance = (speed * speed) / (2 * PHYSICS.friction);
  return stoppingDistance < remaining - 30;
}
