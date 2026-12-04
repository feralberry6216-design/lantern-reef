// boot.js — the helm: builds a voyage, runs the frame loop, routes keys
// and clicks to the flight model, the actions and the panels, and keeps
// the camera on the moth. Start here to see how the game fits together.

import { CHARTER } from './atlas.js';
import { buildSector } from './sector.js';
import { updateFlight } from './flight.js';
import {
  fireScan, updateScan, updateInteract, dockBuy, checkEnding, handInChart,
} from './actions.js';
import { drawWorld } from './paint.js';
import {
  drawHud, drawLog, drawCharterStrip, drawPrompt, drawCard, drawMinimap,
  drawChart, drawDock, drawTitle, drawPause, drawEnding,
} from './panels.js';
import { attachInput, takePresses, thrustVector, boosting, interacting, mouse } from './keys.js';
import { wakeAudio, setThrust } from './sound.js';
import { stageShot } from './stage.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('reef');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 800 };

function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = view.w;
  canvas.height = view.h;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const startSeed = Number(params.get('seed')) || 20261204;
const shot = params.get('shot');

let state = newVoyage(startSeed);
if (shot) stageShot(state, shot);

function newVoyage(seed) {
  const sector = buildSector(seed);
  const home = sector.stations[0];
  const fresh = {
    seed,
    sector,
    mode: 'title',
    frozen: false,
    t: 0,
    sol: 1,
    solTimer: 0,
    heatWarn: 0,
    wakeTimer: 0,
    shake: 0,
    ship: {
      x: home.x + 120, y: home.y - 60,
      vx: 0, vy: 0, angle: -0.5,
      fuel: 84, fuelMax: 84,
      hull: 100, hullMax: 100,
      scrap: 4, data: 20,
      charted: 0, rescued: 0,
      up: { tank: 0, scan: 0, plate: 0, sail: 0 },
      thrusting: false, boosting: false, flame: 0, inHeat: false,
    },
    cam: { x: 0, y: 0 },
    course: null,
    autopilot: false,
    scan: { active: false, r: 0, hit: new Set() },
    survey: { target: null, progress: 0 },
    prompt: null,
    log: [],
    card: null,
    dockStation: null,
    dockMessage: '',
    dockButtons: [],
    mouseIn: { x: 0, y: 0 },
    wake: [],
    particles: [],
    ending: null,
    score: 0,
    pushLog(text, kind = 'note') {
      fresh.log.push({ sol: fresh.sol, text, kind });
      if (fresh.log.length > 40) fresh.log.shift();
    },
    burst(x, y, colour, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 130;
        fresh.particles.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0.9, max: 0.9,
          colour, size: 2 + Math.random() * 2.5,
        });
      }
    },
  };
  // The guild chart already names whatever circles Lantern Port.
  for (const planet of sector.planets) {
    if (Math.hypot(planet.x - home.x, planet.y - home.y) < 1050) planet.known = true;
  }
  fresh.pushLog('Cast off from Lantern Port. The reef is uncharted and listening.', 'note');
  fresh.pushLog(`Charter: chart ${CHARTER.worldsToChart} worlds, rescue ` +
    `${CHARTER.podsToRescue} crews, home in ${CHARTER.sols} sols.`, 'note');
  return fresh;
}

attachInput(canvas, wakeAudio);

function plotCourse(worldX, worldY) {
  const { sector } = state;
  let label = '';
  let best = 190;
  const sites = [...sector.planets, ...sector.stations, ...sector.pods, ...sector.wrecks];
  for (const site of sites) {
    if (!site.known) continue;
    const d = Math.hypot(site.x - worldX, site.y - worldY);
    if (d < best) {
      best = d;
      label = site.name.replace(/^the /, '');
      worldX = site.x;
      worldY = site.y;
    }
  }
  state.course = { x: worldX, y: worldY, label };
  state.pushLog(label ? `Course laid for ${label}.` : 'Course laid into the dark.', 'note');
}

function handlePresses() {
  for (const code of takePresses()) {
    if (state.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        state.mode = 'play';
        state.pushLog('The moth lifts. Ninety sols on the clock.', 'good');
      }
      continue;
    }
    if (state.mode === 'end') {
      if (code === 'KeyR' || code === 'Enter') {
        state = newVoyage(state.seed + 1);
        state.mode = 'play';
      }
      continue;
    }
    if (state.mode === 'pause') {
      if (code === 'KeyP' || code === 'Escape') state.mode = 'play';
      if (code === 'KeyR') { state = newVoyage(state.seed + 1); state.mode = 'play'; }
      continue;
    }
    if (state.mode === 'chart') {
      if (code === 'KeyM' || code === 'Escape') state.mode = 'play';
      continue;
    }
    if (state.mode === 'dock') {
      if (code === 'Escape') {
        state.mode = 'play';
        state.dockMessage = '';
        state.pushLog(`Undocked from ${state.dockStation.name}.`, 'note');
      } else if (code === 'Enter' && state.dockStation.home) {
        handInChart(state);
      } else if (/^Digit[1-6]$/.test(code)) {
        dockBuy(state, Number(code.slice(5)) - 1);
      }
      continue;
    }
    // play mode
    if (code === 'Space') fireScan(state);
    else if (code === 'KeyM') state.mode = 'chart';
    else if (code === 'KeyP' || code === 'Escape') state.mode = 'pause';
    else if (code === 'KeyG' && state.course) {
      state.autopilot = !state.autopilot;
      state.pushLog(state.autopilot ? 'Autopilot engaged. Tea, captain?'
        : 'Autopilot off. Hands on the helm.', 'note');
    }
  }
}

function handleClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  if (state.mode === 'play') {
    plotCourse(mouse.x + state.cam.x, mouse.y + state.cam.y);
  } else if (state.mode === 'chart') {
    // Clicking a known site on the chart plots straight to it.
    const { sector } = state;
    const pad = 70;
    const mapW = view.w - pad * 2;
    const mapH = view.h - pad * 2 - 40;
    const worldX = ((mouse.x - pad) / mapW) * sector.w;
    const worldY = ((mouse.y - pad - 30) / mapH) * sector.h;
    plotCourse(worldX, worldY);
    state.mode = 'play';
  } else if (state.mode === 'dock') {
    for (const button of state.dockButtons) {
      if (mouse.x > button.x && mouse.x < button.x + button.w &&
          mouse.y > button.y && mouse.y < button.y + button.h) {
        dockBuy(state, button.index);
      }
    }
  } else if (state.mode === 'title') {
    state.mode = 'play';
  }
}

function update(dt) {
  state.mouseIn = { x: mouse.x, y: mouse.y };
  handlePresses();
  handleClick();

  if (state.mode === 'play') {
    state.t += dt;
    state.solTimer += dt;
    if (state.solTimer >= 10) {
      state.solTimer -= 10;
      state.sol += 1;
      if (state.sol === CHARTER.sols - 9) {
        state.pushLog('Ten sols left on the charter. The guild kettle is watching.', 'warn');
      }
    }
    const input = thrustVector();
    updateFlight(state, dt, { x: input.x, y: input.y, boost: boosting() });
    updateScan(state, dt);
    updateInteract(state, dt, interacting());
    checkEnding(state);
  } else {
    setThrust(0);
    if (state.mode === 'title') state.t += dt;
  }

  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.shake = Math.max(0, state.shake - dt * 22);
}

function draw() {
  const { ship, sector } = state;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  state.cam.x = clamp(ship.x - view.w / 2 + shakeX, -160, sector.w - view.w + 160);
  state.cam.y = clamp(ship.y - view.h / 2 + shakeY, -160, sector.h - view.h + 160);

  drawWorld(ctx, state, view);
  if (state.mode !== 'title' && state.mode !== 'chart') {
    drawHud(ctx, state, view);
    drawLog(ctx, state, view);
    drawMinimap(ctx, state, view);
    drawCharterStrip(ctx, state, view);
    drawCard(ctx, state, view);
    drawPrompt(ctx, state, view);
  }
  if (state.mode === 'chart') drawChart(ctx, state, view);
  if (state.mode === 'dock') drawDock(ctx, state, view);
  if (state.mode === 'title') drawTitle(ctx, state, view);
  if (state.mode === 'pause') drawPause(ctx, view);
  if (state.mode === 'end') drawEnding(ctx, state, view);
}

let last = performance.now();
function frame(now) {
  const dt = state.frozen ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
