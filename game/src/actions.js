// actions.js — what exploring actually does: scan pulses that answer,
// surveys that chart worlds, rescues, salvage, dockyard trade, and the
// charter's win and lose conditions.

import { CHARTER, KINDS, UPGRADES } from './atlas.js';
import { dist, clamp } from './rng.js';
import { sfx } from './sound.js';

export function scanRadius(ship) {
  return 950 + ship.up.scan * 220;
}

export function fireScan(state) {
  if (state.scan.active) return;
  state.scan.active = true;
  state.scan.r = 30;
  state.scan.hit = new Set();
  sfx.scan();
}

export function updateScan(state, dt) {
  const scan = state.scan;
  if (!scan.active) return;
  scan.r += dt * 900;
  const { ship, sector } = state;
  const reach = scanRadius(ship);
  const reveal = (site, label) => {
    if (site.known || scan.hit.has(site)) return;
    if (dist(ship.x, ship.y, site.x, site.y) <= scan.r) {
      site.known = true;
      scan.hit.add(site);
      state.pushLog(`Scan answers: ${label}.`, 'found');
      sfx.found();
      state.burst(site.x, site.y, '#7fe7d2', 10);
    }
  };
  for (const p of sector.planets) reveal(p, `${p.name}, a ${KINDS[p.kind].label}`);
  for (const s of sector.stations) reveal(s, `${s.name} dock`);
  for (const w of sector.wrecks) reveal(w, `wreck of ${w.name}`);
  for (const pod of sector.pods) {
    if (!pod.rescued) reveal(pod, `a faint pod signal — ${pod.name}`);
  }
  if (scan.r >= reach) {
    scan.active = false;
    if (scan.hit.size === 0) state.pushLog('Scan fades. Nothing answers out here.', 'note');
  }
}

// The nearest thing E can act on right now, with the verb for the prompt.
export function nearestAction(state) {
  const { ship, sector } = state;
  let best = null;
  const consider = (site, range, verb) => {
    const d = dist(ship.x, ship.y, site.x, site.y);
    if (d < range + site.r && (!best || d < best.d)) best = { site, d, verb };
  };
  for (const s of sector.stations) consider(s, 120, 'dock');
  for (const p of sector.planets) if (!p.charted) consider(p, 150, 'survey');
  for (const pod of sector.pods) if (!pod.rescued) consider(pod, 90, 'rescue');
  for (const w of sector.wrecks) if (!w.salvaged) consider(w, 100, 'salvage');
  return best;
}

export function updateInteract(state, dt, holding) {
  const action = nearestAction(state);
  state.prompt = action;
  if (!action || !holding) {
    state.survey.progress = Math.max(0, state.survey.progress - dt * 0.5);
    return;
  }
  const { ship } = state;
  const speed = Math.hypot(ship.vx, ship.vy);

  if (action.verb === 'dock') {
    if (speed > 130) {
      state.pushLog('Too fast to dock — bleed speed first.', 'warn');
      return;
    }
    state.mode = 'dock';
    state.dockStation = action.site;
    action.site.known = true;
    ship.vx = 0;
    ship.vy = 0;
    sfx.dock();
    state.pushLog(`Docked at ${action.site.name}. The kettle is already on.`, 'good');
    return;
  }

  if (action.verb === 'survey') {
    const planet = action.site;
    if (state.survey.target !== planet) {
      state.survey.target = planet;
      state.survey.progress = 0;
    }
    state.survey.progress += dt / 3.2;
    if (Math.random() < dt * 8) {
      state.burst(planet.x, planet.y - planet.r, '#7fe7d2', 2);
    }
    if (state.survey.progress >= 1) chartWorld(state, planet);
    return;
  }

  if (action.verb === 'rescue') {
    const pod = action.site;
    pod.rescued = true;
    pod.known = true;
    ship.rescued += 1;
    ship.data += 8;
    sfx.rescue();
    state.card = {
      title: `Crew rescued — ${pod.name}`,
      body: 'They come aboard blinking, clutching a thermos and a hand-drawn ' +
        'map of everywhere the current took them. +8 data.',
      until: state.t + 6,
    };
    state.pushLog(`Rescued ${pod.name} (${ship.rescued}/${CHARTER.podsToRescue} crews).`, 'good');
    return;
  }

  if (action.verb === 'salvage') {
    const wreck = action.site;
    wreck.salvaged = true;
    wreck.known = true;
    const scrap = 7 + Math.floor(Math.random() * 7);
    ship.scrap += scrap;
    // Old charts sometimes name a dock the guild never told you about.
    const hidden = state.sector.stations.find((s) => !s.known);
    if (hidden && Math.random() < 0.75) {
      hidden.known = true;
      state.pushLog(`Salvaged ${wreck.name}: +${scrap} scrap, and a chart naming ${hidden.name}.`, 'found');
    } else {
      ship.data += 6;
      state.pushLog(`Salvaged ${wreck.name}: +${scrap} scrap, +6 data from the logbooks.`, 'found');
    }
    sfx.salvage();
    state.burst(wreck.x, wreck.y, '#ffd98a', 18);
  }
}

function chartWorld(state, planet) {
  const { ship } = state;
  planet.charted = true;
  planet.known = true;
  ship.charted += 1;
  const kind = KINDS[planet.kind];
  const gained = kind.yieldData;
  ship.data += gained;
  const finding = kind.findings[planet.id % kind.findings.length];
  let extra = '';
  if (planet.cache === 'fuel') {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + 26);
    extra = ' A fuel cache in orbit tops the tank (+26).';
  } else if (planet.cache === 'scrap') {
    ship.scrap += 8;
    extra = ' Survey drones strip a derelict buoy (+8 scrap).';
  } else if (planet.cache === 'data') {
    ship.data += 10;
    extra = ' An old probe still whispers its archive (+10 data).';
  }
  state.card = {
    title: `${planet.name} charted — ${ship.charted}/${CHARTER.worldsToChart}`,
    body: `${finding} +${gained} data.${extra}`,
    until: state.t + 7,
  };
  state.pushLog(`Charted ${planet.name} (${kind.label}). ${finding}`, 'found');
  state.survey.progress = 0;
  state.survey.target = null;
  sfx.charted();
  state.burst(planet.x, planet.y, '#ffd98a', 26);
}

// --- dockyard ---------------------------------------------------------------

export function upgradeCost(ship, upgrade) {
  return upgrade.base + ship.up[upgrade.id] * 4;
}

export function dockBuy(state, index) {
  const { ship } = state;
  if (index === 0) { // refuel, paid in data the guild buys back
    const missing = ship.fuelMax - ship.fuel;
    const cost = Math.ceil(missing / 4);
    if (missing < 2) return deny(state, 'Tank already brimming.');
    if (ship.data < cost) return deny(state, `Refuel needs ${cost} data; you hold ${Math.floor(ship.data)}.`);
    ship.data -= cost;
    ship.fuel = ship.fuelMax;
    return accept(state, `Refuelled for ${cost} data. The ion smells of rain.`);
  }
  if (index === 1) { // patch hull with scrap
    const missing = ship.hullMax - ship.hull;
    const cost = Math.ceil(missing / 5);
    if (missing < 2) return deny(state, 'Hull already sound.');
    if (ship.scrap < cost) return deny(state, `Patching needs ${cost} scrap; you hold ${ship.scrap}.`);
    ship.scrap -= cost;
    ship.hull = ship.hullMax;
    return accept(state, `Hull patched for ${cost} scrap. Good as gossip.`);
  }
  const upgrade = UPGRADES[index - 2];
  if (!upgrade) return;
  if (ship.up[upgrade.id] >= 3) return deny(state, `${upgrade.name} is already guild-best.`);
  const cost = upgradeCost(ship, upgrade);
  if (ship.scrap < cost) return deny(state, `${upgrade.name} needs ${cost} scrap; you hold ${ship.scrap}.`);
  ship.scrap -= cost;
  ship.up[upgrade.id] += 1;
  if (upgrade.id === 'tank') { ship.fuelMax += 40; ship.fuel += 40; }
  if (upgrade.id === 'plate') { ship.hullMax += 30; ship.hull += 30; }
  return accept(state, `${upgrade.name} fitted (level ${ship.up[upgrade.id]}).`);
}

function deny(state, text) {
  state.dockMessage = text;
  sfx.denied();
}
function accept(state, text) {
  state.dockMessage = text;
  state.pushLog(text, 'good');
  sfx.buy();
}

// --- charter ----------------------------------------------------------------

export function charterMet(ship) {
  return ship.charted >= CHARTER.worldsToChart && ship.rescued >= CHARTER.podsToRescue;
}

export function checkEnding(state) {
  const { ship } = state;
  if (state.mode === 'end') return;
  if (ship.hull <= 0) return endVoyage(state, false, 'The Bright Argument came apart among the rocks. The reef keeps its secrets a while longer.');
  if (state.sol > CHARTER.sols) return endVoyage(state, false, 'The 90-sol window closed. The guild stamps the chart “incomplete” and pours another kettle.');
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 14) {
    const nearDock = state.sector.stations.some(
      (s) => dist(ship.x, ship.y, s.x, s.y) < 260);
    if (!nearDock) return endVoyage(state, false, 'Out of fuel, out of reach. The moth drifts, and the lanterns go on without her.');
  }
}

export function handInChart(state) {
  if (!charterMet(state.ship)) return false;
  endVoyage(state, true,
    'The finished chart unrolls across the guild table: ten worlds named, ' +
    'three crews home for tea. The Lantern Reef is on the map at last — ' +
    'and your name is in the margin, in pencil, where it belongs.');
  return true;
}

function endVoyage(state, won, text) {
  const { ship } = state;
  state.mode = 'end';
  state.ending = { won, text };
  state.score = Math.round(
    ship.charted * 220 + ship.rescued * 260 + ship.data * 4 +
    ship.scrap * 6 + clamp(CHARTER.sols - state.sol, 0, 90) * 9 +
    (won ? 1500 : 0));
  if (won) sfx.win(); else sfx.lose();
}
