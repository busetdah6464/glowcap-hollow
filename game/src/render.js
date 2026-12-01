// Glowcap Hollow — render.js
// Every pixel the player sees: the forest, the creatures, the night lighting,
// and the HUD. All art is procedural canvas drawing — no image files.

import { WORLD, PLAYER, LIGHT, RECIPES } from './config.js';
import { daylight, isNight, objectiveText } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = 1280;
lightCanvas.height = 720;
const lctx = lightCanvas.getContext('2d');

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, Math.max(4, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function visible(world, x, y, margin) {
  const c = world.cam;
  return x > c.x - margin && x < c.x + 1280 + margin && y > c.y - margin && y < c.y + 720 + margin;
}

function drawTree(ctx, n, t) {
  const sway = Math.sin(t * 0.8 + n.sway) * 2;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(n.x - 5, n.y - 6, 10, 26);
  ctx.fillStyle = '#2c5a34';
  ctx.beginPath(); ctx.arc(n.x + sway, n.y - 22, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a7043';
  ctx.beginPath(); ctx.arc(n.x - 12 + sway, n.y - 12, 18, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(n.x + 13 + sway, n.y - 12, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4c8a52';
  ctx.beginPath(); ctx.arc(n.x - 6 + sway, n.y - 30, 10, 0, Math.PI * 2); ctx.fill();
  if (n.hp < n.maxHp) {
    bar(ctx, n.x - 18, n.y - 52, 36, 5, n.hp / n.maxHp, '#ffd166', 'rgba(0,0,0,0.45)');
  }
}

function drawRock(ctx, n) {
  ctx.fillStyle = '#7d8894';
  ctx.beginPath();
  ctx.moveTo(n.x - 20, n.y + 8); ctx.lineTo(n.x - 14, n.y - 14);
  ctx.lineTo(n.x + 4, n.y - 20); ctx.lineTo(n.x + 20, n.y - 6);
  ctx.lineTo(n.x + 16, n.y + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9aa5b1';
  ctx.beginPath();
  ctx.moveTo(n.x - 14, n.y - 14); ctx.lineTo(n.x + 4, n.y - 20);
  ctx.lineTo(n.x + 10, n.y - 8); ctx.lineTo(n.x - 6, n.y - 4); ctx.closePath(); ctx.fill();
  if (n.hp < n.maxHp) bar(ctx, n.x - 18, n.y - 30, 36, 5, n.hp / n.maxHp, '#ffd166', 'rgba(0,0,0,0.45)');
}

function drawGlowcap(ctx, n, t, night) {
  const pulse = 0.75 + Math.sin(t * 2.2 + n.sway) * 0.25;
  if (night) {
    const g = ctx.createRadialGradient(n.x, n.y - 14, 2, n.x, n.y - 14, 46 * pulse);
    g.addColorStop(0, 'rgba(110,255,214,0.5)');
    g.addColorStop(1, 'rgba(110,255,214,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(n.x, n.y - 14, 46 * pulse, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8f4e4';
  ctx.fillRect(n.x - 3, n.y - 16, 6, 18);
  ctx.fillStyle = '#39d0b4';
  ctx.beginPath(); ctx.arc(n.x, n.y - 16, 13, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b8fff0';
  ctx.beginPath(); ctx.arc(n.x - 5, n.y - 20, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(n.x + 4, n.y - 17, 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawBerry(ctx, n, t) {
  ctx.fillStyle = '#2f6b35';
  ctx.beginPath(); ctx.arc(n.x - 10, n.y - 4, 13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(n.x + 10, n.y - 4, 13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(n.x, n.y - 12, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e5484d';
  for (const [ox, oy] of [[-10, -8], [2, -16], [11, -6], [-2, -2], [7, -12]]) {
    ctx.beginPath(); ctx.arc(n.x + ox, n.y + oy, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPond(ctx, n, t) {
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath(); ctx.ellipse(n.x, n.y, n.pondR, n.pondR * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f8fb5';
  ctx.beginPath(); ctx.ellipse(n.x - 8, n.y - 4, n.pondR * 0.7, n.pondR * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(220,245,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(n.x, n.y, n.pondR * 0.45 + Math.sin(t + n.sway) * 6, n.pondR * 0.22, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStructure(ctx, s, t, night) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#5d5a55';
    ctx.beginPath(); ctx.arc(s.x - 12, s.y + 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s.x + 12, s.y + 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s.x, s.y + 10, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s.x - 14, s.y + 4); ctx.lineTo(s.x + 14, s.y - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s.x + 14, s.y + 4); ctx.lineTo(s.x - 14, s.y - 2); ctx.stroke();
    const flick = 1 + Math.sin(t * 9 + s.x) * 0.12 + Math.sin(t * 23) * 0.06;
    const g = ctx.createRadialGradient(s.x, s.y - 8, 4, s.x, s.y - 8, 60 * flick);
    g.addColorStop(0, 'rgba(255,190,90,0.85)');
    g.addColorStop(0.5, 'rgba(255,120,50,0.35)');
    g.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s.x, s.y - 8, 60 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 26 * flick);
    ctx.quadraticCurveTo(s.x + 10, s.y - 8, s.x, s.y + 2);
    ctx.quadraticCurveTo(s.x - 10, s.y - 8, s.x, s.y - 26 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 16 * flick);
    ctx.quadraticCurveTo(s.x + 6, s.y - 4, s.x, s.y + 2);
    ctx.quadraticCurveTo(s.x - 6, s.y - 4, s.x, s.y - 16 * flick);
    ctx.fill();
  } else {
    // Shelter: a little lean-to of logs and leaves.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(s.x - 34, s.y - 6, 68, 8);
    ctx.fillStyle = '#3a7043';
    ctx.beginPath();
    ctx.moveTo(s.x - 36, s.y - 4); ctx.lineTo(s.x, s.y - 40); ctx.lineTo(s.x + 36, s.y - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c5a34';
    ctx.beginPath();
    ctx.moveTo(s.x - 28, s.y - 4); ctx.lineTo(s.x, s.y - 32); ctx.lineTo(s.x + 28, s.y - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4c2f1d';
    ctx.fillRect(s.x - 30, s.y - 4, 60, 6);
    if (night) {
      const g = ctx.createRadialGradient(s.x, s.y - 10, 4, s.x, s.y - 10, 50);
      g.addColorStop(0, 'rgba(255,220,150,0.35)');
      g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s.x, s.y - 10, 50, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawEnemy(ctx, e, t) {
  if (e.kind === 'wisp') {
    const bob = Math.sin(t * 5 + e.wobble) * 4;
    const g = ctx.createRadialGradient(e.x, e.y + bob, 2, e.x, e.y + bob, 34);
    g.addColorStop(0, 'rgba(183,140,255,0.55)');
    g.addColorStop(1, 'rgba(183,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(e.x, e.y + bob, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.flashT > 0 ? '#ffffff' : '#c9a6ff';
    ctx.beginPath(); ctx.arc(e.x, e.y + bob, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1b4d';
    ctx.beginPath(); ctx.arc(e.x - 4, e.y - 3 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 4, e.y - 3 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    // Wispy tail.
    ctx.strokeStyle = 'rgba(183,140,255,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y + e.radius * 0.7 + bob);
    ctx.quadraticCurveTo(e.x + Math.sin(t * 4 + e.wobble) * 8, e.y + e.radius + 10, e.x, e.y + e.radius + 18);
    ctx.stroke();
  } else {
    // Thornbeast: big mossy brute with thorns.
    ctx.fillStyle = e.flashT > 0 ? '#ffffff' : '#5d7a3a';
    ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#42592a';
    ctx.beginPath(); ctx.arc(e.x - 10, e.y + 10, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 12, e.y + 8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8e8b0';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * e.radius * 0.8, e.y + Math.sin(a) * e.radius * 0.8);
      ctx.lineTo(e.x + Math.cos(a) * (e.radius + 12), e.y + Math.sin(a) * (e.radius + 12));
      ctx.lineTo(e.x + Math.cos(a + 0.25) * e.radius * 0.8, e.y + Math.sin(a + 0.25) * e.radius * 0.8);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath(); ctx.arc(e.x - 8, e.y - 6, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(e.x + 8, e.y - 6, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a3a1a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(e.x - 8, e.y + 8); ctx.lineTo(e.x + 8, e.y + 8); ctx.stroke();
  }
  if (e.hp < e.maxHp) {
    bar(ctx, e.x - 18, e.y - e.radius - 16, 36, 5, e.hp / e.maxHp, '#ff7b7b', 'rgba(0,0,0,0.5)');
  }
}

function drawPlayer(ctx, world, t) {
  const p = world.player;
  const blink = p.hurtT > 0 && Math.floor(t * 16) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Torch glow handled by lighting; draw the torch flame itself.
  if (p.torch) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(p.x + p.faceX * 26, p.y - 8 + p.faceY * 26, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(p.x + p.faceX * 26, p.y - 9 + p.faceY * 26, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Swing arc.
  if (p.swingT > 0) {
    const a0 = Math.atan2(p.faceY, p.faceX) - 1.1;
    const a1 = Math.atan2(p.faceY, p.faceX) + 1.1;
    ctx.strokeStyle = 'rgba(255,230,160,0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(p.x, p.y, 62, a0, a1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 70, a0, a1); ctx.stroke();
  }
  // Cloak body (forager green) + hood.
  ctx.fillStyle = '#3f7a4a';
  ctx.beginPath(); ctx.arc(p.x, p.y + 2, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#57a05e';
  ctx.beginPath(); ctx.arc(p.x, p.y - 2, 12, 0, Math.PI * 2); ctx.fill();
  // Hood point.
  ctx.fillStyle = '#2f6138';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y - 8); ctx.lineTo(p.x, p.y - 24); ctx.lineTo(p.x + 11, p.y - 8);
  ctx.closePath(); ctx.fill();
  // Face.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(p.x + p.faceX * 3, p.y - 8 + p.faceY * 3, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.x + p.faceX * 5 - 2.6, p.y - 9 + p.faceY * 3, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + p.faceX * 5 + 2.6, p.y - 9 + p.faceY * 3, 1.4, 0, Math.PI * 2); ctx.fill();
  // Satchel.
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(p.x - p.faceX * 12 - 5, p.y + 4 - p.faceY * 12, 10, 8);
  // Axe in hand when crafted.
  if (p.axe) {
    const hx = p.x + p.faceX * 18;
    const hy = p.y + p.faceY * 18;
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + p.faceX * 10, hy + p.faceY * 10 - 6); ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.arc(hx + p.faceX * 12, hy + p.faceY * 12 - 8, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLighting(ctx, world) {
  const dl = daylight(world);
  const dark = 1 - dl;
  if (dark <= 0.02) return;
  lctx.clearRect(0, 0, 1280, 720);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8,12,38,${0.82 * dark})`;
  lctx.fillRect(0, 0, 1280, 720);
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, r, strength) => {
    const sx = wx - world.cam.x;
    const sy = wy - world.cam.y;
    if (sx < -r || sx > 1280 + r || sy < -r || sy > 720 + r) return;
    const g = lctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(sx, sy, r, 0, Math.PI * 2); lctx.fill();
  };
  const p = world.player;
  punch(p.x, p.y, p.torch ? LIGHT.torchRadius : LIGHT.playerRadius, 0.95);
  for (const s of world.structures) {
    if (s.kind === 'campfire') punch(s.x, s.y - 6, LIGHT.campfireRadius, 0.97);
    if (s.kind === 'shelter') punch(s.x, s.y - 10, LIGHT.shelterRadius, 0.7);
  }
  for (const n of world.nodes) {
    if (n.alive && n.kind === 'glowcap' && visible(world, n.x, n.y, 60)) punch(n.x, n.y - 14, 55, 0.5);
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawHUD(ctx, world) {
  const p = world.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left panel.
  ctx.fillStyle = 'rgba(16,32,22,0.72)';
  rr(ctx, 14, 12, 300, 96, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,220,160,0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, 14, 12, 300, 96, 12); ctx.stroke();
  // HP.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ff9d9d';
  ctx.fillText('♥', 26, 38);
  bar(ctx, 46, 24, 180, 16, p.hp / PLAYER.maxHp, '#e5484d', 'rgba(0,0,0,0.5)');
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${Math.ceil(p.hp)}`, 232, 37);
  // Hunger.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#7fe7c8';
  ctx.fillText('◉', 26, 64);
  bar(ctx, 46, 50, 180, 16, p.hunger / PLAYER.maxHunger, '#39b98a', 'rgba(0,0,0,0.5)');
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${Math.ceil(p.hunger)}`, 232, 63);
  // Day + sun/moon dial.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`Day ${world.day} / 5`, 26, 94);
  const cx = 268;
  const cy = 88;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
  const frac = world.dayTime / 120;
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  ctx.fillStyle = isNight(world) ? '#c9d6ff' : '#ffd166';
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 13, cy + Math.sin(ang) * 13, 5, 0, Math.PI * 2); ctx.fill();
  // Score, top right.
  ctx.fillStyle = 'rgba(16,32,22,0.72)';
  rr(ctx, 1080, 12, 186, 40, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,220,160,0.35)';
  rr(ctx, 1080, 12, 186, 40, 12); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`Score ${world.score}`, 1096, 38);
  // Objective, top center.
  const obj = objectiveText(world);
  if (obj) {
    ctx.font = 'bold 16px sans-serif';
    const w = ctx.measureText(obj).width + 28;
    ctx.fillStyle = 'rgba(16,32,22,0.66)';
    rr(ctx, 640 - w / 2, 12, w, 34, 10); ctx.fill();
    ctx.fillStyle = '#e8f5d8';
    ctx.textAlign = 'center';
    ctx.fillText(obj, 640, 35);
    ctx.textAlign = 'left';
  }
  // Night edge indicators: red arrows pointing at off-screen enemies.
  if (isNight(world)) {
    for (const e of world.enemies) {
      const sx = e.x - world.cam.x;
      const sy = e.y - world.cam.y;
      if (sx > 0 && sx < 1280 && sy > 0 && sy < 720) continue;
      const ex = Math.max(24, Math.min(1256, sx));
      const ey = Math.max(70, Math.min(696, sy));
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 9); ctx.lineTo(ex + 8, ey + 7); ctx.lineTo(ex - 8, ey + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Banner.
  if (world.bannerT > 0 && world.banner) {
    const a = Math.min(1, world.bannerT);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(world.banner, 642, 204);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(world.banner, 640, 202);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // Tutorial (fades after ~20s).
  if (world.tutorialT > 0 && world.state === 'play') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.tutorialT / 3);
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText('WASD move  •  E gather  •  Click attack  •  1–4 craft', 642, 640);
    ctx.fillStyle = '#fff';
    ctx.fillText('WASD move  •  E gather  •  Click attack  •  1–4 craft', 640, 638);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  drawInventory(ctx, world);
}

function drawInventory(ctx, world) {
  const p = world.player;
  const items = [
    { label: 'Wood', n: world.inv.wood, color: '#b08954' },
    { label: 'Stone', n: world.inv.stone, color: '#9aa5b1' },
    { label: 'Glowcap', n: world.inv.glowcap, color: '#39d0b4' },
    { label: 'Berry', n: world.inv.berry, color: '#e5484d' },
  ];
  const y = 668;
  let x = 14;
  ctx.fillStyle = 'rgba(16,32,22,0.72)';
  rr(ctx, x, y - 6, 300, 46, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(150,220,160,0.35)';
  rr(ctx, x, y - 6, 300, 46, 12); ctx.stroke();
  ctx.font = 'bold 14px sans-serif';
  let cx = x + 14;
  for (const it of items) {
    ctx.fillStyle = it.color;
    ctx.beginPath(); ctx.arc(cx, y + 16, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(`${it.n}`, cx + 11, y + 21);
    cx += 72;
  }
  // Craft bar, bottom right.
  let bx = 1280 - 14;
  ctx.font = 'bold 13px sans-serif';
  for (let i = RECIPES.length - 1; i >= 0; i--) {
    const r = RECIPES[i];
    const afford = Object.entries(r.cost).every(([k, c]) => (world.inv[k] || 0) >= c);
    const owned = (r.id === 'axe' && p.axe) || (r.id === 'torch' && p.torch);
    const label = `${r.key} ${r.name} ${Object.entries(r.cost).map(([k, c]) => `${c}${k === 'wood' ? 'W' : k === 'stone' ? 'S' : k === 'glowcap' ? 'G' : 'B'}`).join('+')}`;
    const labelW = ctx.measureText(label).width;
    ctx.font = '11px sans-serif';
    const descW = ctx.measureText(owned ? 'owned' : r.desc).width;
    ctx.font = 'bold 13px sans-serif';
    const w = Math.max(labelW, descW) + 20;
    bx -= w + 8;
    ctx.fillStyle = owned ? 'rgba(60,90,50,0.85)' : afford ? 'rgba(90,70,20,0.85)' : 'rgba(16,32,22,0.72)';
    rr(ctx, bx, y - 6, w, 46, 10); ctx.fill();
    ctx.strokeStyle = afford || owned ? 'rgba(255,210,110,0.6)' : 'rgba(150,220,160,0.25)';
    rr(ctx, bx, y - 6, w, 46, 10); ctx.stroke();
    ctx.fillStyle = owned ? '#9be89b' : afford ? '#ffe9a8' : '#b9c9b9';
    ctx.fillText(label, bx + 10, y + 11);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#d8e8d8';
    ctx.fillText(owned ? 'owned' : r.desc, bx + 10, y + 29);
    ctx.font = 'bold 13px sans-serif';
  }
}

export function drawWorld(ctx, world, t) {
  const cam = world.cam;
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  ctx.save();
  ctx.translate(-Math.round(cam.x + shakeX), -Math.round(cam.y + shakeY));

  // Grass base with soft mottling.
  ctx.fillStyle = '#3d7a44';
  ctx.fillRect(cam.x - 10, cam.y - 10, 1300, 740);
  for (let i = 0; i < 260; i++) {
    const gx = ((i * 397) % 2400);
    const gy = ((i * 631) % 1800);
    if (!visible(world, gx, gy, 40)) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(30,90,40,0.25)' : 'rgba(120,180,90,0.16)';
    ctx.beginPath(); ctx.arc(gx, gy, 14 + (i % 5) * 6, 0, Math.PI * 2); ctx.fill();
  }
  // Decor.
  for (const d of world.decor) {
    if (!visible(world, d.x, d.y, 20)) continue;
    if (d.kind === 'fern') {
      ctx.strokeStyle = '#2c6b34';
      ctx.lineWidth = 2;
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.quadraticCurveTo(d.x + f * 6, d.y - 10 * d.s, d.x + f * 9, d.y - 16 * d.s);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = d.hue < 0.33 ? '#e8a0c8' : d.hue < 0.66 ? '#ffd166' : '#c9a6ff';
      ctx.beginPath(); ctx.arc(d.x, d.y - 4, 3.4 * d.s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2c6b34';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 4); ctx.stroke();
    }
  }
  // Ponds under everything else.
  for (const n of world.nodes) {
    if (n.kind === 'pond' && visible(world, n.x, n.y, 140)) drawPond(ctx, n, t);
  }
  // Gatherables (sorted by y for a light depth feel).
  const drawables = world.nodes.filter((n) => n.alive && n.kind !== 'pond' && visible(world, n.x, n.y, 60));
  drawables.sort((a, b) => a.y - b.y);
  for (const n of drawables) {
    if (n.kind === 'tree') drawTree(ctx, n, t);
    else if (n.kind === 'rock') drawRock(ctx, n);
    else if (n.kind === 'glowcap') drawGlowcap(ctx, n, t, isNight(world));
    else if (n.kind === 'berry') drawBerry(ctx, n, t);
  }
  // Structures, pickups, enemies, player.
  for (const s of world.structures) if (visible(world, s.x, s.y, 80)) drawStructure(ctx, s, t, isNight(world));
  for (const pk of world.pickups) {
    if (!visible(world, pk.x, pk.y, 20)) continue;
    ctx.fillStyle = '#39d0b4';
    ctx.beginPath(); ctx.arc(pk.x, pk.y - 6, 8, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8f4e4';
    ctx.fillRect(pk.x - 2, pk.y - 6, 4, 8);
  }
  for (const e of world.enemies) if (visible(world, e.x, e.y, 60)) drawEnemy(ctx, e, t);
  drawPlayer(ctx, world, t);
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Drifting spores / fireflies.
  for (const m of world.motes) {
    if (!visible(world, m.x, m.y, 10)) continue;
    const a = isNight(world) ? 0.9 : 0.35;
    ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(m.phase * 2));
    ctx.fillStyle = m.glow ? '#8affdd' : '#ffe9a8';
    ctx.beginPath(); ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Damage numbers / floaters.
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.restore();

  drawLighting(ctx, world);
  drawHUD(ctx, world);
}
