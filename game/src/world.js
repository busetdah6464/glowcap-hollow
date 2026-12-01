// Glowcap Hollow — world.js
// The whole simulation: forest generation, day/night cycle, gathering,
// crafting, enemies, combat, hunger and win/lose. Rendering never lives here;
// input arrives as a small control object so the autopilot (screenshots) and
// the real keyboard drive the exact same rules.

import { WORLD, TIME, PLAYER, GATHER, RECIPES, ENEMIES, FOOD, LIGHT, nightComposition } from './config.js';
import { mulberry32, range, intRange } from './random.js';

export function isNight(world) {
  return world.dayTime >= TIME.daySeconds;
}

export function daylight(world) {
  // 1.0 in full day, 0.0 in deep night, smooth ramps at dusk and dawn.
  const t = world.dayTime;
  if (t < 68) return 1;
  if (t < 75) return 1 - (t - 68) / 7;
  if (t < 112) return 0;
  if (t < 120) return (t - 112) / 8;
  return 1;
}

export function objectiveText(world) {
  if (world.state === 'over') return '';
  if (world.state === 'win') return 'You survived all 5 nights!';
  if (isNight(world)) return `Night ${world.day} — Survive!`;
  if (world.day === 1 && world.dayTime < 60) return 'Day 1 — Gather wood & stone before dark';
  if (world.dayTime > 55) return `Day ${world.day} — Build a shelter before night`;
  return `Day ${world.day} — Gather, craft, prepare`;
}

export function createWorld(seed = 20261130) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    day: 1,
    dayTime: 8, // start a little into the morning
    elapsed: 0,
    state: 'play', // play | over | win
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      axe: false, torch: false,
      faceX: 1, faceY: 0,
      swingT: 0, swingCd: 0, hurtT: 0, chopT: 0,
    },
    inv: { wood: 0, stone: 0, glowcap: 0, berry: 0 },
    nodes: [],
    structures: [],
    enemies: [],
    particles: [],
    floaters: [],
    pickups: [],
    spawnQueue: [],
    spawnTimer: 0,
    banner: '',
    bannerT: 0,
    score: 0,
    kills: 0,
    nightsSurvived: 0,
    shake: 0,
    tutorialT: 22,
    cam: { x: WORLD.width / 2 - 640, y: WORLD.height / 2 - 360 },
    motes: [],
    stats: { gathered: 0, crafted: 0 },
  };

  // Scatter the forest: trees, rocks, glowcaps, berry bushes, ponds, ferns.
  const place = (minDist, tries) => {
    for (let i = 0; i < tries; i++) {
      const x = range(rng, 90, WORLD.width - 90);
      const y = range(rng, 90, WORLD.height - 90);
      if (world.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < minDist)) continue;
      return { x, y };
    }
    return { x: range(rng, 150, WORLD.width - 150), y: range(rng, 150, WORLD.height - 150) };
  };
  const addNode = (kind, count, minDist) => {
    for (let i = 0; i < count; i++) {
      const p = place(minDist, 12);
      const hp = kind === 'tree' ? GATHER.treeHits : kind === 'rock' ? GATHER.rockHits : 1;
      world.nodes.push({ kind, x: p.x, y: p.y, hp, maxHp: hp, alive: true, respawnT: 0, sway: rng() * Math.PI * 2 });
    }
  };
  addNode('tree', 46, 110);
  addNode('rock', 26, 120);
  addNode('glowcap', 30, 100);
  addNode('berry', 24, 110);
  // Ponds are decorative water, not gatherable.
  for (let i = 0; i < 5; i++) {
    const p = place(260, 12);
    world.nodes.push({ kind: 'pond', x: p.x, y: p.y, hp: 1, maxHp: 1, alive: true, respawnT: 0, sway: rng() * 6, pondR: range(rng, 70, 120) });
  }
  // Decorative ferns and flowers (drawn, never gathered).
  world.decor = [];
  for (let i = 0; i < 170; i++) {
    world.decor.push({
      x: range(rng, 40, WORLD.width - 40), y: range(rng, 40, WORLD.height - 40),
      kind: rng() < 0.6 ? 'fern' : 'flower', s: range(rng, 0.7, 1.4), hue: rng(),
    });
  }
  // Drifting spores / fireflies for mood.
  for (let i = 0; i < 90; i++) {
    world.motes.push({
      x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height),
      vx: range(rng, -8, 8), vy: range(rng, -14, -4),
      size: range(rng, 1.5, 3.5), phase: rng() * Math.PI * 2, glow: rng() < 0.5,
    });
  }
  return world;
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.1, maxLife: 1.1 });
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      life: range(world.rng, 0.4, 0.9), maxLife: 0.9,
      size: range(world.rng, 2, 4.5), color, grav: 160,
    });
  }
}

export function nearestNode(world, kinds, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (!n.alive || n.kind === 'pond') continue;
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best ? { node: best, dist: bestD } : null;
}

export function nearestEnemy(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best ? { enemy: best, dist: bestD } : null;
}

function yieldFor(kind) {
  if (kind === 'tree') return { item: 'wood', n: GATHER.treeYield };
  if (kind === 'rock') return { item: 'stone', n: GATHER.rockYield };
  if (kind === 'glowcap') return { item: 'glowcap', n: GATHER.glowcapYield };
  return { item: 'berry', n: GATHER.berryYield };
}

function gatherTick(world, node, dt, sfx) {
  const p = world.player;
  const chopTime = GATHER.chopTime * (p.axe ? 0.5 : 1);
  p.chopT += dt;
  if (p.chopT < chopTime) return;
  p.chopT = 0;
  node.hp -= 1;
  burst(world, node.x, node.y - 10, node.kind === 'tree' ? '#8a6b46' : node.kind === 'rock' ? '#9aa3ad' : '#7fe7c8', 6, 70);
  if (sfx) sfx.chop();
  if (node.hp > 0) return;
  node.alive = false;
  node.respawnT = GATHER.nodeRespawn;
  const y = yieldFor(node.kind);
  world.inv[y.item] += y.n;
  world.score += 2;
  world.stats.gathered += 1;
  addFloater(world, node.x, node.y - 34, `+${y.n} ${y.item === 'wood' ? 'Wood' : y.item === 'stone' ? 'Stone' : y.item === 'glowcap' ? 'Glowcap' : 'Berry'}`, '#ffe9a8');
  if (sfx) sfx.gather();
}

export function tryCraft(world, id, sfx) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe || world.state !== 'play') return false;
  for (const [item, cost] of Object.entries(recipe.cost)) {
    if ((world.inv[item] || 0) < cost) return false;
  }
  for (const [item, cost] of Object.entries(recipe.cost)) world.inv[item] -= cost;
  const p = world.player;
  if (id === 'axe') p.axe = true;
  if (id === 'torch') p.torch = true;
  if (id === 'campfire') world.structures.push({ kind: 'campfire', x: p.x + 70, y: p.y + 46 });
  if (id === 'shelter') world.structures.push({ kind: 'shelter', x: p.x - 90, y: p.y + 60 });
  world.score += 15;
  world.stats.crafted += 1;
  burst(world, p.x, p.y - 10, '#ffc46b', 16, 110);
  addFloater(world, p.x, p.y - 44, `${recipe.name} crafted!`, '#ffc46b');
  if (sfx) sfx.craft();
  return true;
}

export function eatFood(world, kind, sfx) {
  if (world.state !== 'play') return false;
  if ((world.inv[kind] || 0) <= 0) return false;
  const p = world.player;
  if (p.hunger >= PLAYER.maxHunger && p.hp >= PLAYER.maxHp) return false;
  world.inv[kind] -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD[kind].hunger);
  p.hp = Math.min(PLAYER.maxHp, p.hp + FOOD[kind].hp);
  addFloater(world, p.x, p.y - 44, kind === 'berry' ? '+18 Hunger' : '+25 Hunger  +6 HP', '#9be89b');
  if (sfx) sfx.eat();
  return true;
}

function startNight(world, sfx) {
  const comp = nightComposition(world.day);
  world.spawnQueue = [];
  for (let i = 0; i < comp.wisps; i++) world.spawnQueue.push('wisp');
  for (let i = 0; i < comp.thorns; i++) world.spawnQueue.push('thorn');
  // Shuffle the queue a little so thornbeasts do not all come last.
  for (let i = world.spawnQueue.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng() * (i + 1));
    [world.spawnQueue[i], world.spawnQueue[j]] = [world.spawnQueue[j], world.spawnQueue[i]];
  }
  world.spawnTimer = 1.5;
  world.banner = `NIGHT ${world.day} — they come`;
  world.bannerT = 3.2;
  if (sfx) { sfx.night(); sfx.growl(); }
}

function spawnEnemy(world, kind) {
  const p = world.player;
  const angle = world.rng() * Math.PI * 2;
  const dist = range(world.rng, 520, 700);
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * dist));
  const base = ENEMIES[kind];
  world.enemies.push({
    kind, x, y, hp: base.hp, maxHp: base.hp,
    speed: base.speed * range(world.rng, 0.9, 1.1), damage: base.damage,
    radius: base.radius, hitT: 0, flashT: 0, wobble: world.rng() * Math.PI * 2,
    attackCd: 0, touchCd: 0,
  });
}

function swingAttack(world, sfx) {
  const p = world.player;
  if (p.swingCd > 0) return;
  p.swingCd = PLAYER.swingCooldown;
  p.swingT = 0.28;
  const dmg = p.axe ? PLAYER.axeDamage : PLAYER.baseDamage;
  let hitAny = false;
  for (const e of world.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > PLAYER.swingRange + e.radius) continue;
    const ang = Math.atan2(dy, dx);
    const facing = Math.atan2(p.faceY, p.faceX);
    let diff = Math.abs(ang - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.swingArc) continue;
    e.hp -= dmg;
    e.flashT = 0.15;
    const kb = 190;
    e.x += (dx / (d || 1)) * kb * 0.12;
    e.y += (dy / (d || 1)) * kb * 0.12;
    addFloater(world, e.x, e.y - e.radius - 8, `-${dmg}`, '#ffd166');
    burst(world, e.x, e.y, '#e8d8ff', 8, 90);
    hitAny = true;
  }
  if (sfx) sfx.hit();
  if (hitAny) world.shake = Math.max(world.shake, 4);
}

// One simulation step. `ctl` is { moveX, moveY, aimX, aimY, attack, gather, craftId, eatKind }.
export function update(world, ctl, dt, sfx) {
  if (world.state !== 'play') return;
  const p = world.player;
  world.elapsed += dt;
  world.tutorialT = Math.max(0, world.tutorialT - dt);
  if (world.bannerT > 0) world.bannerT -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // --- day / night clock ---
  const wasNight = isNight(world);
  const prevDay = world.day;
  world.dayTime += dt;
  if (world.dayTime >= TIME.dayLength) {
    world.dayTime -= TIME.dayLength;
    world.day += 1;
    if (world.day > TIME.winNight) {
      world.state = 'win';
      world.banner = 'DAWN — You survived!';
      if (sfx) sfx.win();
      return;
    }
    world.nightsSurvived += 1;
    world.score += 100;
    world.banner = `Day ${world.day} — You survived ${world.nightsSurvived} night${world.nightsSurvived > 1 ? 's' : ''}`;
    world.bannerT = 3.5;
    if (sfx) sfx.dawn();
  }
  if (!wasNight && isNight(world)) startNight(world, sfx);
  void prevDay;

  // --- hunger ---
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDps * dt;
    if (world.elapsed % 1 < dt) addFloater(world, p.x, p.y - 40, 'Starving!', '#ff8a8a');
  }

  // --- movement ---
  const mx = ctl.moveX || 0;
  const my = ctl.moveY || 0;
  if (mx !== 0 || my !== 0) {
    p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + mx * PLAYER.speed * dt));
    p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + my * PLAYER.speed * dt));
  }
  // Aim from the mouse (screen space -> world space via camera).
  const aimWX = world.cam.x + (ctl.aimX ?? 640);
  const aimWY = world.cam.y + (ctl.aimY ?? 360);
  const adx = aimWX - p.x;
  const ady = aimWY - p.y;
  if (Math.hypot(adx, ady) > 4) {
    const inv = 1 / Math.hypot(adx, ady);
    p.faceX = adx * inv;
    p.faceY = ady * inv;
  }

  // --- gather / craft / eat ---
  if (ctl.craftId) tryCraft(world, ctl.craftId, sfx);
  if (ctl.eatKind) eatFood(world, ctl.eatKind, sfx);
  if (ctl.gather) {
    const near = nearestNode(world, null, p.x, p.y);
    if (near && near.dist < PLAYER.gatherRadius + 26) gatherTick(world, near.node, dt, sfx);
    else p.chopT = 0;
  } else {
    p.chopT = 0;
  }
  if (ctl.attack) swingAttack(world, sfx);

  // --- node regrowth ---
  for (const n of world.nodes) {
    if (!n.alive && n.kind !== 'pond') {
      n.respawnT -= dt;
      if (n.respawnT <= 0) {
        n.alive = true;
        n.hp = n.maxHp;
        burst(world, n.x, n.y - 8, '#9be89b', 8, 50);
      }
    }
  }

  // --- night spawns trickle in ---
  if (world.spawnQueue.length > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      spawnEnemy(world, world.spawnQueue.shift());
      world.spawnTimer = Math.max(1.2, 5 - world.day * 0.4);
    }
  }

  // --- campfire burns wisps; shelter heals ---
  for (const s of world.structures) {
    if (s.kind === 'campfire') {
      for (const e of world.enemies) {
        if (e.kind === 'wisp' && Math.hypot(e.x - s.x, e.y - s.y) < LIGHT.campfireRadius * 0.85) {
          e.hp -= 7 * dt;
          e.flashT = Math.max(e.flashT, 0.05);
          if (world.rng() < dt * 6) burst(world, e.x, e.y, '#ffb347', 2, 40);
        }
      }
      if (world.rng() < dt * 8) {
        world.particles.push({
          x: s.x + range(world.rng, -8, 8), y: s.y - 6,
          vx: range(world.rng, -6, 6), vy: range(world.rng, -70, -40),
          life: range(world.rng, 0.5, 1), maxLife: 1, size: range(world.rng, 2, 4),
          color: world.rng() < 0.5 ? '#ffb347' : '#ff7b3d', grav: -40,
        });
      }
    }
    if (s.kind === 'shelter' && Math.hypot(p.x - s.x, p.y - s.y) < 150) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + 2.2 * dt);
    }
  }

  // --- enemies chase and bite ---
  for (const e of world.enemies) {
    if (e.flashT > 0) e.flashT -= dt;
    if (e.touchCd > 0) e.touchCd -= dt;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.wobble += dt * 3;
    const wob = e.kind === 'wisp' ? Math.sin(e.wobble) * 0.5 : 0;
    const nx = dx / d;
    const ny = dy / d;
    e.x += (nx + -ny * wob * 0.4) * e.speed * dt;
    e.y += (ny + nx * wob * 0.4) * e.speed * dt;
    e.x = Math.max(20, Math.min(WORLD.width - 20, e.x));
    e.y = Math.max(20, Math.min(WORLD.height - 20, e.y));
    if (d < e.radius + PLAYER.radius + 4 && e.touchCd <= 0) {
      e.touchCd = 0.9;
      p.hp -= e.damage;
      p.hurtT = 0.4;
      world.shake = Math.max(world.shake, 6);
      addFloater(world, p.x, p.y - 40, `-${e.damage}`, '#ff8a8a');
      if (sfx) sfx.hurt();
    }
  }
  // Remove the dead, drop the odd glowcap.
  const before = world.enemies.length;
  world.enemies = world.enemies.filter((e) => {
    if (e.hp > 0) return true;
    world.kills += 1;
    world.score += e.kind === 'wisp' ? ENEMIES.wisp.score : ENEMIES.thorn.score;
    burst(world, e.x, e.y, e.kind === 'wisp' ? '#b78cff' : '#a5d66d', 18, 130);
    addFloater(world, e.x, e.y - 20, `+${e.kind === 'wisp' ? 10 : 30}`, '#c9b8ff');
    if (world.rng() < 0.35) world.pickups.push({ kind: 'glowcap', x: e.x, y: e.y, life: 25 });
    if (sfx) sfx.enemyDie();
    return false;
  });
  void before;

  // --- pickups drift to the player ---
  for (const pk of world.pickups) {
    pk.life -= dt;
    const d = Math.hypot(p.x - pk.x, p.y - pk.y);
    if (d < 130) {
      pk.x += ((p.x - pk.x) / (d || 1)) * 260 * dt;
      pk.y += ((p.y - pk.y) / (d || 1)) * 260 * dt;
    }
    if (d < 30) {
      world.inv[pk.kind] = (world.inv[pk.kind] || 0) + 1;
      addFloater(world, p.x, p.y - 36, '+1 Glowcap', '#7fe7c8');
      if (sfx) sfx.pickup();
      pk.life = 0;
    }
  }
  world.pickups = world.pickups.filter((pk) => pk.life > 0);

  // --- particles / floaters / motes ---
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.grav || 0) * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const f of world.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const m of world.motes) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.phase += dt;
    if (m.y < 0) { m.y = WORLD.height; m.x = range(world.rng, 0, WORLD.width); }
    if (m.x < 0) m.x = WORLD.width;
    if (m.x > WORLD.width) m.x = 0;
  }

  // --- death ---
  if (p.hp <= 0) {
    p.hp = 0;
    world.state = 'over';
    burst(world, p.x, p.y, '#ff8a8a', 26, 150);
    if (sfx) sfx.lose();
  }

  // --- camera follows the player ---
  const tx = Math.max(0, Math.min(WORLD.width - WORLD.viewWidth, p.x - WORLD.viewWidth / 2));
  const ty = Math.max(0, Math.min(WORLD.height - WORLD.viewHeight, p.y - WORLD.viewHeight / 2));
  world.cam.x += (tx - world.cam.x) * Math.min(1, dt * 6);
  world.cam.y += (ty - world.cam.y) * Math.min(1, dt * 6);
}

// --- Autopilot: plays the real rules with no human, for staged screenshots. ---
// Moves to the nearest resource, gathers, crafts when affordable, and fights
// the nearest enemy at night. Deterministic for a fixed seed.
export function autopilotControl(world) {
  const p = world.player;
  const ctl = { moveX: 0, moveY: 0, aimX: 640, aimY: 360, attack: false, gather: false, craftId: null, eatKind: null };
  const near = nearestEnemy(world, p.x, p.y);
  if (isNight(world) && near && near.dist < 420) {
    const e = near.enemy;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    ctl.aimX = 640 + dx;
    ctl.aimY = 360 + dy;
    if (d > PLAYER.swingRange) {
      ctl.moveX = dx / d;
      ctl.moveY = dy / d;
    } else {
      ctl.attack = true;
    }
    return ctl;
  }
  // Craft in a sensible order when affordable (axe, then campfire, then shelter, then torch).
  if (!p.axe && world.inv.wood >= 2 && world.inv.stone >= 1) { ctl.craftId = 'axe'; return ctl; }
  if (!world.structures.some((s) => s.kind === 'campfire') && world.inv.wood >= 3 && world.inv.stone >= 2) { ctl.craftId = 'campfire'; return ctl; }
  if (!world.structures.some((s) => s.kind === 'shelter') && world.inv.wood >= 5 && world.inv.stone >= 1) { ctl.craftId = 'shelter'; return ctl; }
  if (!p.torch && world.inv.wood >= 1 && world.inv.glowcap >= 1) { ctl.craftId = 'torch'; return ctl; }
  if (p.hunger < 55 && world.inv.berry > 0) { ctl.eatKind = 'berry'; return ctl; }
  const target = nearestNode(world, null, p.x, p.y);
  if (!target) return ctl;
  const n = target.node;
  const dx = n.x - p.x;
  const dy = n.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  if (d > 52) {
    ctl.moveX = dx / d;
    ctl.moveY = dy / d;
  } else {
    ctl.gather = true;
    ctl.aimX = 640 + dx;
    ctl.aimY = 360 + dy;
  }
  return ctl;
}

export function autopilotStep(world, dt, sfx) {
  update(world, autopilotControl(world), dt, sfx);
}
