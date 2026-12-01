// Glowcap Hollow — main.js
// Game loop, screens (title / play / game over / victory) and the ?shot=
// staged-screenshot mode: with ?shot=<name> it stages one scene and draws a
// single frame, with no loop, so screenshots are exact renders of the code.

import { createWorld, update, tryCraft, eatFood, objectiveText } from './world.js';
import { drawWorld } from './render.js';
import { createInput, axis, endFrame } from './input.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261130;

// --- Staged screenshot mode: one deterministic frame, then stop. ---
if (shotName) {
  const world = stageShot(shotName);
  drawWorld(ctx, world, 12.4);
  document.title = `Glowcap Hollow — shot ${shotName}`;
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  let world = createWorld(seed);
  let screen = 'title'; // title | play | over | win
  let t = 0;
  let last = performance.now();

  function restart() {
    world = createWorld(seed + Math.floor(Math.random() * 100000));
    screen = 'play';
  }

  function drawTitle() {
    ctx.fillStyle = '#12291a';
    ctx.fillRect(0, 0, 1280, 720);
    // A glowing mushroom grove behind the title.
    for (let i = 0; i < 26; i++) {
      const x = (i * 173) % 1280;
      const y = 470 + ((i * 97) % 220);
      const g = ctx.createRadialGradient(x, y - 20, 2, x, y - 20, 70);
      g.addColorStop(0, 'rgba(90,255,200,0.28)');
      g.addColorStop(1, 'rgba(90,255,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - 20, 70, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#39d0b4';
      ctx.beginPath(); ctx.arc(x, y - 22, 16, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8f4e4';
      ctx.fillRect(x - 3, y - 22, 6, 24);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8ffd9';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('Glowcap Hollow', 640, 210);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '28px sans-serif';
    ctx.fillText('Survive 5 nights in the glowing mushroom forest', 640, 262);
    ctx.fillStyle = '#e8f5d8';
    ctx.font = '20px sans-serif';
    ctx.fillText('WASD move  •  E gather  •  Click attack  •  1–4 craft', 640, 330);
    ctx.fillText('Q eat berry  •  F eat glowcap  •  M mute  •  R restart', 640, 364);
    ctx.fillStyle = '#9be89b';
    ctx.font = 'bold 24px sans-serif';
    const pulse = 0.7 + Math.sin(t * 3) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('Click to start', 640, 450);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#b9c9b9';
    ctx.font = '17px sans-serif';
    ctx.fillText('Gather by day. Craft an axe, a campfire and a shelter.', 640, 510);
    ctx.fillText('When night falls the wisps and thornbeasts come.', 640, 536);
    ctx.textAlign = 'left';
  }

  function drawEnd(title, lines, accent) {
    ctx.fillStyle = 'rgba(10,18,12,0.82)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(title, 640, 250);
    ctx.fillStyle = '#e8f5d8';
    ctx.font = '24px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, 640, 320 + i * 40));
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 22px sans-serif';
    const pulse = 0.7 + Math.sin(t * 3) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R to play again', 640, 520);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    // Global keys.
    if (input.pressed.has('m')) toggleMute();
    if (input.pressed.has('r') && (screen === 'over' || screen === 'win')) restart();
    if (input.mouseClicked || input.pressed.size > 0) unlockAudio();

    if (screen === 'title') {
      drawTitle();
      if (input.mouseClicked || input.pressed.has('enter') || input.pressed.has(' ')) {
        screen = 'play';
        unlockAudio();
      }
    } else if (screen === 'play') {
      const mv = axis(input);
      const ctl = {
        moveX: mv.x, moveY: mv.y,
        aimX: input.mouseX, aimY: input.mouseY,
        attack: input.mouseDown,
        gather: input.keys.has('e'),
        craftId: null, eatKind: null,
      };
      for (const k of ['1', '2', '3', '4']) {
        if (input.pressed.has(k)) ctl.craftId = ['axe', 'campfire', 'shelter', 'torch'][Number(k) - 1];
      }
      if (input.pressed.has('q')) ctl.eatKind = 'berry';
      if (input.pressed.has('f')) ctl.eatKind = 'glowcap';
      if (input.pressed.has('r')) restart();
      update(world, ctl, dt, sfx);
      drawWorld(ctx, world, t);
      if (world.state === 'over') screen = 'over';
      if (world.state === 'win') screen = 'win';
    } else if (screen === 'over') {
      drawWorld(ctx, world, t);
      drawEnd('The hollow claims you', [
        `You survived ${world.nightsSurvived} night${world.nightsSurvived === 1 ? '' : 's'}  •  Score ${world.score}`,
        `Gathered ${world.stats.gathered} times  •  Crafted ${world.stats.crafted} things  •  ${world.kills} creatures felled`,
      ], '#ff8a8a');
    } else if (screen === 'win') {
      drawWorld(ctx, world, t);
      drawEnd('Dawn breaks — you survived!', [
        `All 5 nights survived  •  Score ${world.score}`,
        `${world.kills} creatures felled  •  The hollow is yours now`,
      ], '#ffe9a8');
    }
    void objectiveText;
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
