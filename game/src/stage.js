// stage.js — deterministic stagings for the four hand-in screenshots.
// Each one puts the real game into a real mid-voyage state (same code,
// same painter) so the cover shows what playing actually looks like.

import { CHARTER } from './atlas.js';

function setLog(state, entries) {
  state.log = entries.map(([sol, text, kind]) => ({ sol, text, kind }));
}

function revealNear(state, x, y, radius) {
  for (const site of [...state.sector.planets, ...state.sector.stations,
    ...state.sector.wrecks, ...state.sector.pods]) {
    if (Math.hypot(site.x - x, site.y - y) < radius) site.known = true;
  }
}

export function stageShot(state, shot) {
  const { ship, sector } = state;
  state.frozen = true;
  state.t = 14.6;

  if (shot === 'cover') {
    // Mid-voyage: under thrust toward a ringed giant, scan still expanding,
    // log full of the last few sols, charter half done.
    const giant = sector.planets.find((p) => p.ring && p.r > 70) || sector.planets[3];
    const neighbour = sector.planets
      .filter((p) => p !== giant)
      .sort((a, b) => Math.hypot(a.x - giant.x, a.y - giant.y) -
        Math.hypot(b.x - giant.x, b.y - giant.y))[0];
    ship.x = giant.x - 265;
    ship.y = giant.y + 105;
    ship.vx = 132;
    ship.vy = -74;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.flame = 1;
    ship.thrusting = true;
    ship.fuel = 62;
    ship.hull = 82;
    ship.scrap = 17;
    ship.data = 96;
    ship.charted = 5;
    ship.rescued = 1;
    state.sol = 37;
    state.mode = 'play';
    revealNear(state, ship.x, ship.y, 1900);
    giant.known = true;
    giant.charted = false;
    neighbour.known = true;
    const chartedList = sector.planets.filter((p) => p !== giant).slice(0, 5);
    chartedList.forEach((p) => { p.charted = true; p.known = true; });
    sector.pods[2].rescued = true;
    sector.pods[2].known = true;
    state.course = { x: giant.x, y: giant.y, label: giant.name };
    state.scan.active = true;
    state.scan.r = 255;
    setLog(state, [
      [31, `Charted ${chartedList[0].name}. Its weather writes brief silver maps.`, 'found'],
      [33, 'Cracked an ice rock: +9 fuel from the melt.', 'good'],
      [34, `Scan answers: ${giant.name}, a ringed giant.`, 'found'],
      [35, 'Rescued pod C-7 “Moth” (1/3 crews).', 'good'],
      [36, 'Salvaged the tug Little Argument: +11 scrap, and a chart naming Kettle Dock.', 'found'],
      [37, `Course laid for ${giant.name}. Fuel estimate holds.`, 'note'],
    ]);
    state.card = {
      title: `${chartedList[0].name} charted — 5/${CHARTER.worldsToChart}`,
      body: 'Its weather writes brief silver maps across the shallows. +14 data.',
      until: state.t + 30,
    };
    return;
  }

  if (shot === 'survey') {
    // Survey beams on a crystal world, progress ring two-thirds round,
    // a drift pod blinking its lantern in the same frame.
    const world = sector.planets.find((p) => p.kind === 'crystal') ||
      sector.planets.find((p) => p.kind === 'ocean') || sector.planets[0];
    ship.x = world.x - world.r - 190;
    ship.y = world.y + 90;
    ship.vx = 24;
    ship.vy = -10;
    ship.angle = Math.atan2(world.y - ship.y, world.x - ship.x);
    ship.flame = 0.35;
    ship.fuel = 48;
    ship.hull = 91;
    ship.scrap = 9;
    ship.data = 121;
    ship.charted = 6;
    ship.rescued = 2;
    state.sol = 48;
    state.mode = 'play';
    revealNear(state, ship.x, ship.y, 1600);
    world.known = true;
    sector.planets.filter((p) => p !== world).slice(0, 6)
      .forEach((p) => { p.charted = true; p.known = true; });
    sector.pods[1].rescued = true;
    sector.pods[2].rescued = true;
    const pod = sector.pods[0];
    pod.x = world.x + world.r + 170;
    pod.y = world.y + 235;
    pod.known = true;
    pod.rescued = false;
    state.survey.target = world;
    state.survey.progress = 0.68;
    state.prompt = { verb: 'survey', site: world, d: 190 };
    setLog(state, [
      [44, 'Scan answers: a faint pod signal — pod A-3 “Sparrow”.', 'found'],
      [46, `Charted ${sector.planets[2].name}. Spore lanterns drift up at night.`, 'found'],
      [47, `Holding station off ${world.name}; survey ear open.`, 'note'],
      [48, 'The crystal forests are chiming in chords.', 'found'],
    ]);
    return;
  }

  if (shot === 'chart') {
    // The full reef chart: wake, named worlds, docks, pods, fuel reach.
    const home = sector.stations[0];
    ship.x = sector.sun.x - 700;
    ship.y = sector.sun.y + 520;
    ship.angle = -0.6;
    ship.fuel = 53;
    ship.hull = 77;
    ship.scrap = 14;
    ship.data = 143;
    ship.charted = 7;
    ship.rescued = 2;
    state.sol = 55;
    state.mode = 'chart';
    revealNear(state, ship.x, ship.y, 2600);
    revealNear(state, home.x, home.y, 1500);
    sector.stations.forEach((s) => { s.known = true; });
    sector.planets.slice(0, 7).forEach((p) => { p.charted = true; p.known = true; });
    sector.pods.forEach((pod, i) => {
      pod.rescued = i < 2;
      pod.known = i < 4;
    });
    sector.wrecks[0].known = true;
    state.wake = [];
    // Order the visited worlds as a plausible route: always sail to the
    // nearest unvisited stop, the way a captain actually would.
    const remaining = sector.planets.slice(0, 6).slice();
    const stops = [home];
    while (remaining.length) {
      const from = stops[stops.length - 1];
      remaining.sort((a, b) =>
        Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
      stops.push(remaining.shift());
    }
    stops.push({ x: ship.x, y: ship.y });
    for (let i = 0; i < stops.length - 1; i++) {
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        state.wake.push({
          x: stops[i].x + (stops[i + 1].x - stops[i].x) * t +
            Math.sin(t * Math.PI) * 90,
          y: stops[i].y + (stops[i + 1].y - stops[i].y) * t -
            Math.sin(t * Math.PI) * 60,
        });
      }
    }
    setLog(state, [
      [55, 'Chart unrolled. Seven worlds named, two crews home.', 'note'],
    ]);
    return;
  }

  if (shot === 'dock') {
    // Lantern Port dockyard: prices, upgrade lines, charter nearly met.
    const home = sector.stations[0];
    ship.x = home.x + 90;
    ship.y = home.y + 40;
    ship.fuel = 35;
    ship.fuelMax = 124;
    ship.hull = 68;
    ship.hullMax = 130;
    ship.scrap = 23;
    ship.data = 88;
    ship.charted = 8;
    ship.rescued = 3;
    ship.up = { tank: 1, scan: 2, plate: 1, sail: 1 };
    state.sol = 61;
    state.mode = 'dock';
    state.dockStation = home;
    state.dockMessage = 'Wider survey ear fitted (level 2).';
    revealNear(state, ship.x, ship.y, 1700);
    sector.planets.slice(0, 8).forEach((p) => { p.charted = true; p.known = true; });
    sector.pods.forEach((pod, i) => {
      pod.rescued = i < 3;
      if (i >= 3) pod.known = false;
    });
    setLog(state, [
      [58, 'Rescued pod F-4 “Echo” (3/3 crews).', 'good'],
      [60, 'Docked at Lantern Port. The kettle is already on.', 'good'],
      [61, 'Wider survey ear fitted (level 2).', 'good'],
    ]);
  }
}
