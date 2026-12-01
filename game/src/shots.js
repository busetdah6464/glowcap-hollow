// Glowcap Hollow — shots.js
// Staged screenshots: each scene plays the real rules forward from a fresh
// world with a fixed seed (autopilot gathers, crafts and fights), then pins
// the exact state the shot needs, so the same frame is produced every run.
// Scenes are named by their screenshot file.

import { createWorld, autopilotStep, isNight } from './world.js';
import { PLAYER } from './config.js';

const DT = 1 / 60;
const SILENT = null; // staged shots make no sound

function runFor(world, seconds) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    autopilotStep(world, DT, SILENT);
    if (world.state !== 'play') break;
  }
}

function putPlayerNearNode(world, kinds) {
  // Teleport the player beside a living node of the wanted kinds and face it,
  // so the shot reads as mid-gather. Used after the autopilot run.
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (!n.alive || n.kind === 'pond') continue;
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - world.player.x, n.y - world.player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (!best) return null;
  world.player.x = best.x - 46;
  world.player.y = best.y + 30;
  const dx = best.x - world.player.x;
  const dy = best.y - world.player.y;
  const d = Math.hypot(dx, dy) || 1;
  world.player.faceX = dx / d;
  world.player.faceY = dy / d;
  world.cam.x = Math.max(0, Math.min(2400 - 1280, world.player.x - 640));
  world.cam.y = Math.max(0, Math.min(1800 - 720, world.player.y - 360));
  return best;
}

function placeBase(world) {
  const p = world.player;
  if (!world.structures.some((s) => s.kind === 'campfire')) {
    world.structures.push({ kind: 'campfire', x: p.x + 96, y: p.y + 54 });
  }
  if (!world.structures.some((s) => s.kind === 'shelter')) {
    world.structures.push({ kind: 'shelter', x: p.x - 120, y: p.y + 66 });
  }
}

// After the player's final position is set, move (or create) the campfire
// and shelter to fixed offsets from the player so the base is always in
// frame for the shot.
function arrangeBase(world) {
  const p = world.player;
  let fire = world.structures.find((s) => s.kind === 'campfire');
  if (!fire) {
    fire = { kind: 'campfire', x: p.x + 110, y: p.y + 60 };
    world.structures.push(fire);
  }
  fire.x = p.x + 110;
  fire.y = p.y + 60;
  let shelter = world.structures.find((s) => s.kind === 'shelter');
  if (!shelter) {
    shelter = { kind: 'shelter', x: p.x - 140, y: p.y + 75 };
    world.structures.push(shelter);
  }
  shelter.x = p.x - 140;
  shelter.y = p.y + 75;
}

function spawnVisibleThreat(world, wisps, thorns) {
  const p = world.player;
  const spots = [
    { x: p.x + 260, y: p.y - 150 },
    { x: p.x - 300, y: p.y - 90 },
    { x: p.x + 180, y: p.y + 190 },
    { x: p.x - 190, y: p.y + 210 },
  ];
  for (let i = 0; i < wisps; i++) {
    const s = spots[i % spots.length];
    world.enemies.push({
      kind: 'wisp', x: s.x, y: s.y, hp: 45, maxHp: 45,
      speed: 118, damage: 8, radius: 13, hitT: 0, flashT: 0,
      wobble: i * 1.7, attackCd: 0, touchCd: 0,
    });
  }
  for (let i = 0; i < thorns; i++) {
    world.enemies.push({
      kind: 'thorn', x: p.x + 330, y: p.y + 40, hp: 170, maxHp: 170,
      speed: 58, damage: 18, radius: 26, hitT: 0, flashT: 0.15,
      wobble: 0.5, attackCd: 0, touchCd: 0,
    });
  }
}

export function stageShot(name) {
  const world = createWorld(20261130);
  world.tutorialT = 22; // keep the tutorial line visible in the day shot
  if (name === 'day') {
    runFor(world, 40);
    world.tutorialT = 22; // runFor consumed the timer; show the tutorial line in this shot
    world.inv = { wood: 6, stone: 2, glowcap: 3, berry: 2 };
    const node = putPlayerNearNode(world, ['tree']);
    if (node) node.hp = 1; // mid-chop: the health bar reads over the tree
    world.player.swingT = 0;
    return world;
  }
  if (name === 'craft') {
    runFor(world, 58); // late afternoon of day 1 (dayTime 66, still full daylight)
    world.inv = { wood: 4, stone: 3, glowcap: 2, berry: 3 };
    world.player.axe = true;
    putPlayerNearNode(world, ['tree']);
    // Stand beside the campfire instead of the tree.
    const fire = world.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      world.player.x = fire.x - 90;
      world.player.y = fire.y + 40;
      world.player.faceX = 1;
      world.player.faceY = 0;
      world.cam.x = Math.max(0, Math.min(2400 - 1280, world.player.x - 640));
      world.cam.y = Math.max(0, Math.min(1800 - 720, world.player.y - 360));
    }
    arrangeBase(world);
    world.banner = '';
    world.bannerT = 0;
    return world;
  }
  if (name === 'night') {
    // Play to the end of day 1, then into night 2 for ~30 seconds.
    runFor(world, 75 + 115 + 30);
    // If the autopilot died or won early (it should not), rebuild a night scene.
    if (world.state !== 'play' || !isNight(world) || world.day !== 2) {
      const w2 = createWorld(20261130);
      runFor(w2, 75); // to night 1
      w2.day = 2;
      w2.dayTime = 75 + 30;
      w2.player.hp = 78;
      w2.player.hunger = 64;
      w2.player.axe = true;
      w2.player.torch = true;
      w2.inv = { wood: 5, stone: 2, glowcap: 4, berry: 1 };
      placeBase(w2);
      putPlayerNearNode(w2, ['tree']);
      arrangeBase(w2);
      spawnVisibleThreat(w2, 3, 1);
      w2.banner = 'NIGHT 2 — they come';
      w2.bannerT = 2.5;
      w2.floaters.push({ x: w2.player.x + 120, y: w2.player.y - 60, text: '-25', color: '#ffd166', life: 0.9, maxLife: 1.1 });
      w2.score = 240;
      return w2;
    }
    world.player.hp = 78;
    world.player.hunger = 64;
    world.player.axe = true;
    world.player.torch = true;
    world.inv = { wood: 5, stone: 2, glowcap: 4, berry: 1 };
    placeBase(world);
    arrangeBase(world);
    spawnVisibleThreat(world, 3, 1);
    world.banner = 'NIGHT 2 — they come';
    world.bannerT = 2.5;
    world.floaters.push({ x: world.player.x + 120, y: world.player.y - 60, text: '-25', color: '#ffd166', life: 0.9, maxLife: 1.1 });
    return world;
  }
  if (name === 'dawn') {
    // Play into the dawn of day 3: two nights survived, base complete.
    runFor(world, 120 + 120 + 6);
    if (world.state !== 'play' || world.day !== 3) {
      const w2 = createWorld(20261130);
      runFor(w2, 75);
      w2.day = 3;
      w2.dayTime = 6;
      w2.nightsSurvived = 2;
      w2.player.axe = true;
      w2.player.torch = true;
      w2.player.hp = 92;
      w2.player.hunger = 71;
      w2.inv = { wood: 8, stone: 4, glowcap: 5, berry: 3 };
      w2.score = 430;
      w2.kills = 14;
      placeBase(w2);
      putPlayerNearNode(w2, ['glowcap']);
      arrangeBase(w2);
      w2.banner = 'Day 3 — You survived 2 nights';
      w2.bannerT = 3;
      for (let i = 0; i < 10; i++) {
        w2.particles.push({
          x: w2.player.x + 120 + i * 14, y: w2.player.y - 40 - (i % 3) * 22,
          vx: 0, vy: -18, life: 0.7, maxLife: 0.9, size: 3, color: '#b78cff', grav: 0,
        });
      }
      return w2;
    }
    world.player.axe = true;
    world.player.torch = true;
    world.inv = { wood: 8, stone: 4, glowcap: 5, berry: 3 };
    placeBase(world);
    arrangeBase(world);
    world.banner = 'Day 3 — You survived 2 nights';
    world.bannerT = 3;
    world.score = Math.max(world.score, 380);
    return world;
  }
  return world;
}

export const SHOT_NAMES = ['day', 'craft', 'night', 'dawn'];
