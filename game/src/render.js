// Drawing the sheet, the stones and the scoreboard.
//
// Everything is flat canvas work: pebbled ice, painted rings for the house,
// granite stones with a coloured handle each, and — while a stone is being
// swept — a bright polished streak with brush scuffs running ahead of it,
// which fades once the stone passes.

import { MATCH, PHYSICS, SHEET, VIEW } from './config.js';

export const TEAM_STYLE = [
  { name: 'Ruby', stone: '#c8332b', dark: '#8f1f1a', light: '#ef7a70' },
  { name: 'Amber', stone: '#e8a71c', dark: '#a86f08', light: '#f7cd62' },
];

function pebble(ctx, seedRand) {
  ctx.save();
  ctx.fillStyle = '#e8f3f9';
  ctx.fillRect(VIEW.marginX, 0, VIEW.width - VIEW.marginX * 2, VIEW.height);
  // Speckled pebble: thousands of tiny frozen droplets, seeded so the sheet
  // looks the same on every load.
  for (let i = 0; i < 2600; i++) {
    const x = VIEW.marginX + seedRand() * (VIEW.width - VIEW.marginX * 2);
    const y = seedRand() * VIEW.height;
    const r = 0.6 + seedRand() * 1.5;
    ctx.fillStyle = seedRand() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(160,195,220,0.35)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function line(ctx, y, color, width, dashed = false) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(VIEW.marginX, y); ctx.lineTo(VIEW.width - VIEW.marginX, y);
  ctx.stroke();
  ctx.restore();
}

export function drawSheet(ctx, seedRand) {
  ctx.fillStyle = '#274b63';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  pebble(ctx, seedRand);

  const cx = VIEW.width / 2;
  // The house: 12-foot blue, 8-foot white, 4-foot red, white button.
  const rings = [
    [SHEET.houseR, '#2f6db3'], [SHEET.ringMid, '#f4f8fb'],
    [SHEET.ringIn, '#c8332b'], [SHEET.buttonR + 6, '#f4f8fb'],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, SHEET.houseY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#2f6db3';
  ctx.beginPath(); ctx.arc(cx, SHEET.houseY, 4, 0, Math.PI * 2); ctx.fill();

  // Centre line and the lines that rule the sheet.
  ctx.save();
  ctx.strokeStyle = 'rgba(90,130,165,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, 20); ctx.lineTo(cx, VIEW.height - 20); ctx.stroke();
  ctx.restore();
  line(ctx, SHEET.teeLineY, '#33566e', 4);
  line(ctx, SHEET.backLineY, '#33566e', 4);
  line(ctx, SHEET.farHogY, '#c8332b', 6);
  line(ctx, SHEET.nearHogY, '#c8332b', 6);

  // The hack: two rubber footholds at the delivery end.
  ctx.fillStyle = '#20303c';
  for (const dx of [-26, 26]) {
    ctx.save();
    ctx.translate(cx + dx, SHEET.hackY + 26);
    ctx.rotate(dx < 0 ? -0.18 : 0.18);
    ctx.fillRect(-10, -26, 20, 52);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(38,74,99,0.8)';
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG', VIEW.marginX + 8, SHEET.farHogY - 10);
  ctx.fillText('TEE', VIEW.marginX + 8, SHEET.teeLineY - 10);
  ctx.fillText('BACK', VIEW.marginX + 8, SHEET.backLineY - 10);
}

function drawBrushTrail(ctx, stone) {
  // Scuff marks: short bright dashes where the brush worked, newest first.
  const pts = stone.trail.filter((p) => p.swept);
  ctx.save();
  pts.forEach((p, i) => {
    const a = (i / Math.max(1, pts.length)) * 0.5;
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y + 4); ctx.lineTo(p.x + 14, p.y - 4);
    ctx.stroke();
  });
  ctx.restore();
}

function drawStone(ctx, stone) {
  const st = TEAM_STYLE[stone.team];
  const r = SHEET.stoneR;
  ctx.save();
  ctx.fillStyle = 'rgba(20,40,60,0.25)';
  ctx.beginPath(); ctx.ellipse(stone.x + 3, stone.y + 5, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();

  const grad = ctx.createRadialGradient(stone.x - 7, stone.y - 8, 3, stone.x, stone.y, r);
  grad.addColorStop(0, '#cfd8de'); grad.addColorStop(0.75, '#8d9aa3'); grad.addColorStop(1, '#5f6d76');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#42505a'; ctx.lineWidth = 1.5; ctx.stroke();

  // The coloured band and the handle, turned by the stone's rotation marker.
  ctx.strokeStyle = st.stone; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, r - 4.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = st.dark;
  ctx.beginPath(); ctx.arc(stone.x, stone.y, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = st.light;
  const hx = stone.x + (stone.handleAngle ?? 0) * 6;
  ctx.fillRect(hx - 2.5, stone.y - 13, 5, 10);
  ctx.restore();

  if (!stone.live) {
    ctx.save();
    ctx.strokeStyle = 'rgba(30,30,30,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(stone.x - 10, stone.y - 10); ctx.lineTo(stone.x + 10, stone.y + 10);
    ctx.moveTo(stone.x + 10, stone.y - 10); ctx.lineTo(stone.x - 10, stone.y + 10);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawAim(ctx, aim) {
  if (!aim) return;
  const { fromX, fromY, angle, power, rotation } = aim;
  const len = 130 + power * 300;
  const tx = fromX + Math.sin(angle) * len;
  const ty = fromY - Math.cos(angle) * len;
  ctx.save();
  ctx.strokeStyle = 'rgba(200,40,32,0.85)'; ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(200,40,32,0.9)';
  ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
  // Power bar under the hack.
  ctx.fillStyle = 'rgba(16,32,46,0.75)';
  ctx.fillRect(fromX - 90, fromY + 62, 180, 16);
  ctx.fillStyle = power < 0.75 ? '#57b25e' : '#d84b3c';
  ctx.fillRect(fromX - 87, fromY + 65, 174 * power, 10);
  ctx.fillStyle = '#eaf4fb';
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`WEIGHT ${Math.round(power * 100)}%   CURL ${rotation < 0 ? '◀ IN' : rotation > 0 ? 'OUT ▶' : '—'}`, fromX, fromY + 102);
  ctx.restore();
}

export function drawScene(ctx, state, seedRand) {
  drawSheet(ctx, seedRand);
  for (const s of state.stones) if (s.moving) drawBrushTrail(ctx, s);
  for (const s of state.stones) drawStone(ctx, s);
  if (state.aim) drawAim(ctx, state.aim);
  drawHud(ctx, state);
}

function drawHud(ctx, state) {
  const { end, ends, scores, hammer, stonesLeft, message, phase } = state;
  ctx.save();
  // Scoreboard across the top.
  ctx.fillStyle = 'rgba(13,26,38,0.88)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#f2f8fc';
  ctx.font = '700 24px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AURORA SHEET CURLING', 18, 40);
  ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const hammerMark = hammer === MATCH.playerTeam ? '🔨 Ruby' : '🔨 Amber';
  ctx.fillText(`END ${Math.min(end, ends)}/${ends}`, VIEW.width / 2 - 60, 40);
  ctx.fillStyle = TEAM_STYLE[0].light;
  ctx.fillText(`RUBY ${scores[0]}`, VIEW.width / 2 + 130, 40);
  ctx.fillStyle = TEAM_STYLE[1].light;
  ctx.fillText(`AMBER ${scores[1]}`, VIEW.width / 2 + 260, 40);
  ctx.fillStyle = '#cfe4f2';
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(hammerMark, VIEW.width - 18, 40);

  // Stones remaining for the side to deliver, along the bottom edge.
  ctx.fillStyle = 'rgba(13,26,38,0.8)';
  ctx.fillRect(0, VIEW.height - 40, VIEW.width, 40);
  ctx.fillStyle = '#eaf4fb';
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Stones left — Ruby ${stonesLeft[0]} · Amber ${stonesLeft[1]}`, 18, VIEW.height - 14);
  ctx.textAlign = 'right';
  ctx.fillText(phase === 'aim' ? 'Your delivery: drag from the hack' : '', VIEW.width - 18, VIEW.height - 14);

  if (message) {
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(message).width + 44;
    ctx.fillStyle = 'rgba(13,26,38,0.88)';
    ctx.fillRect((VIEW.width - w) / 2, VIEW.height / 2 - 40, w, 58);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(message, VIEW.width / 2, VIEW.height / 2 - 2);
  }
  ctx.restore();
}
