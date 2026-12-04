// sector.js — builds one Lantern Reef from a seed: the sun, eighteen named
// worlds, three docks, five wrecks, six drift pods and the rock fields
// between them. Placement keeps every site reachable and worth the fuel.

import { CHARTER, KINDS, WORLD_NAMES, STATION_NAMES, WRECK_NAMES, POD_NAMES } from './atlas.js';
import { makeRng, dist } from './rng.js';

const KIND_KEYS = Object.keys(KINDS);

function farEnough(x, y, placed, gap) {
  return placed.every((p) => dist(x, y, p.x, p.y) > gap + (p.r || 0));
}

export function buildSector(seed) {
  const rng = makeRng(seed);
  const W = CHARTER.sectorW;
  const H = CHARTER.sectorH;
  const sun = { x: W * 0.52, y: H * 0.46, r: 120, heatR: 430 };
  const placed = [{ x: sun.x, y: sun.y, r: sun.r }];

  // Lantern Port, home dock, sits in the calm south-west shallows.
  const stations = [{
    id: 0, name: STATION_NAMES[0], home: true,
    x: W * 0.16, y: H * 0.78, r: 34, known: true,
  }];
  placed.push(stations[0]);

  // Eighteen worlds in loose rings around the sun, never crowding each other.
  const names = rng.shuffle(WORLD_NAMES);
  const planets = [];
  let guard = 0;
  while (planets.length < 18 && guard++ < 4000) {
    const ring = planets.length / 18;
    const ang = rng.range(0, Math.PI * 2);
    const rad = 620 + ring * 1750 + rng.range(-160, 220);
    const x = sun.x + Math.cos(ang) * rad * 1.18;
    const y = sun.y + Math.sin(ang) * rad * 0.82;
    if (x < 240 || x > W - 240 || y < 240 || y > H - 240) continue;
    if (!farEnough(x, y, placed, 330)) continue;
    const giant = rng.chance(0.22);
    const kind = giant ? rng.pick(['violet', 'rose']) : rng.pick(KIND_KEYS);
    const planet = {
      id: planets.length,
      name: names[planets.length],
      kind,
      x, y,
      r: giant ? rng.range(74, 96) : rng.range(38, 64),
      known: false,
      charted: false,
      ring: giant || rng.chance(0.18),
      moons: rng.int(0, 2),
      spin: rng.range(0, Math.PI * 2),
      seed: rng.int(1, 99999),
      cache: rng.chance(0.3) ? rng.pick(['fuel', 'scrap', 'data']) : null,
    };
    planets.push(planet);
    placed.push(planet);
  }

  // Two outlying docks, far enough out to make route planning matter.
  for (let i = 1; i < 3; i++) {
    let spot = null;
    for (let tries = 0; tries < 600 && !spot; tries++) {
      const x = rng.range(W * 0.2, W * 0.92);
      const y = rng.range(H * 0.1, H * 0.9);
      if (farEnough(x, y, placed, 520)) spot = { x, y };
    }
    const station = {
      id: i, name: STATION_NAMES[i], home: false,
      x: spot.x, y: spot.y, r: 30, known: false,
    };
    stations.push(station);
    placed.push(station);
  }

  // Wrecks: salvage and old charts, tucked between the worlds.
  const wrecks = [];
  for (let i = 0; i < WRECK_NAMES.length; i++) {
    let spot = null;
    for (let tries = 0; tries < 600 && !spot; tries++) {
      const x = rng.range(300, W - 300);
      const y = rng.range(300, H - 300);
      if (farEnough(x, y, placed, 300)) spot = { x, y };
    }
    const wreck = {
      id: i, name: WRECK_NAMES[i], x: spot.x, y: spot.y, r: 26,
      known: false, salvaged: false, spin: rng.range(0, Math.PI * 2),
    };
    wrecks.push(wreck);
    placed.push(wreck);
  }

  // Drift pods: faint signals, mostly out where the chart runs thin.
  const pods = [];
  for (let i = 0; i < POD_NAMES.length; i++) {
    let spot = null;
    for (let tries = 0; tries < 800 && !spot; tries++) {
      const ang = rng.range(0, Math.PI * 2);
      const rad = rng.range(900, 2300);
      const x = sun.x + Math.cos(ang) * rad * 1.15;
      const y = sun.y + Math.sin(ang) * rad * 0.8;
      if (x < 200 || x > W - 200 || y < 200 || y > H - 200) continue;
      if (farEnough(x, y, placed, 260)) spot = { x, y };
    }
    const pod = {
      id: i, name: POD_NAMES[i], x: spot.x, y: spot.y, r: 14,
      known: false, rescued: false, drift: rng.range(0, Math.PI * 2),
    };
    pods.push(pod);
    placed.push(pod);
  }

  // Rock fields: clustered ice and iron; cracking ice tops up the tank.
  const rocks = [];
  for (let field = 0; field < 9; field++) {
    const cx = rng.range(400, W - 400);
    const cy = rng.range(400, H - 400);
    if (dist(cx, cy, sun.x, sun.y) < 700) continue;
    const count = rng.int(9, 16);
    for (let i = 0; i < count; i++) {
      rocks.push({
        x: cx + rng.range(-260, 260),
        y: cy + rng.range(-190, 190),
        r: rng.range(10, 30),
        ice: rng.chance(0.45),
        spin: rng.range(0, Math.PI * 2),
        seed: rng.int(1, 9999),
        cracked: false,
      });
    }
  }

  // Background stars in three parallax depths, fixed for the voyage.
  const stars = [];
  for (let i = 0; i < 1700; i++) {
    stars.push({
      x: rng.range(-400, W + 400),
      y: rng.range(-400, H + 400),
      depth: rng.pick([0.25, 0.5, 0.8]),
      size: rng.range(0.6, 2.1),
      tw: rng.range(0, Math.PI * 2),
    });
  }

  // Nebula veils: big soft colour washes the painter lays under everything.
  const veils = [];
  const veilColours = ['rgba(38,90,140,', 'rgba(90,50,140,', 'rgba(20,110,110,', 'rgba(140,70,60,'];
  for (let i = 0; i < 14; i++) {
    veils.push({
      x: rng.range(0, W), y: rng.range(0, H),
      r: rng.range(420, 980),
      colour: veilColours[i % veilColours.length],
      alpha: rng.range(0.08, 0.16),
    });
  }

  return { w: W, h: H, sun, planets, stations, wrecks, pods, rocks, stars, veils };
}
