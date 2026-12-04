// paint.js — drawing the reef itself: veils, stars, the sun, worlds with
// weather, docks, wrecks, pods, rocks and the little moth of a ship.
// Everything is canvas paths and gradients; no image files anywhere.

import { INK, KINDS } from './atlas.js';
import { makeRng, clamp, dist } from './rng.js';

export function drawWorld(ctx, state, view) {
  const { sector, ship, cam } = state;
  ctx.fillStyle = INK.deep;
  ctx.fillRect(0, 0, view.w, view.h);

  // Nebula veils drift at half camera speed.
  for (const veil of sector.veils) {
    const x = veil.x - cam.x * 0.45;
    const y = veil.y - cam.y * 0.45;
    if (x < -veil.r || y < -veil.r || x > view.w + veil.r || y > view.h + veil.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, veil.r);
    g.addColorStop(0, veil.colour + veil.alpha + ')');
    g.addColorStop(1, veil.colour + '0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, veil.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars, three depths of parallax, each with its own slow twinkle.
  for (const star of sector.stars) {
    const x = star.x - cam.x * star.depth;
    const y = star.y - cam.y * star.depth;
    if (x < -4 || y < -4 || x > view.w + 4 || y > view.h + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.t * 1.7 + star.tw);
    ctx.globalAlpha = tw * (0.35 + star.depth * 0.6);
    ctx.fillStyle = star.depth > 0.7 ? '#ffffff' : '#bcd6f2';
    ctx.beginPath();
    ctx.arc(x, y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const toScreen = (x, y) => ({ x: x - cam.x, y: y - cam.y });
  const onScreen = (x, y, pad) =>
    x > -pad && y > -pad && x < view.w + pad && y < view.h + pad;

  drawSun(ctx, state, toScreen(sector.sun.x, sector.sun.y));

  for (const rock of sector.rocks) {
    if (rock.cracked) continue;
    const p = toScreen(rock.x, rock.y);
    if (onScreen(p.x, p.y, 60)) drawRock(ctx, rock, p, state.t);
  }
  for (const wreck of sector.wrecks) {
    const p = toScreen(wreck.x, wreck.y);
    if (onScreen(p.x, p.y, 140)) drawWreck(ctx, wreck, p, state.t);
  }
  for (const pod of sector.pods) {
    if (pod.rescued) continue;
    const p = toScreen(pod.x, pod.y);
    if (onScreen(p.x, p.y, 120)) drawPod(ctx, pod, p, state.t);
  }
  for (const planet of sector.planets) {
    const p = toScreen(planet.x, planet.y);
    if (onScreen(p.x, p.y, 260)) drawPlanet(ctx, planet, p, state.t);
  }
  for (const station of sector.stations) {
    const p = toScreen(station.x, station.y);
    if (onScreen(p.x, p.y, 180)) drawStation(ctx, station, p, state.t);
  }

  drawCourse(ctx, state, toScreen);
  drawScanRing(ctx, state, toScreen(ship.x, ship.y));
  drawSurveyBeams(ctx, state, toScreen);
  drawParticles(ctx, state, toScreen);
  drawShip(ctx, ship, toScreen(ship.x, ship.y), state.t);

  // A soft vignette keeps the eye on the moth.
  const v = ctx.createRadialGradient(
    view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,6,14,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, view.w, view.h);
}

function drawSun(ctx, state, p) {
  const sun = state.sector.sun;
  // Heat line: the dashed ring every captain learns to respect.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,157,122,0.4)';
  ctx.setLineDash([10, 12]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, sun.heatR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (p.x > -sun.heatR && p.y > -sun.heatR) {
    ctx.fillStyle = 'rgba(255,190,150,0.75)';
    ctx.font = '600 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('heat line', p.x, p.y - sun.heatR - 8);
  }
  const corona = ctx.createRadialGradient(p.x, p.y, sun.r * 0.4, p.x, p.y, sun.r * 3.4);
  corona.addColorStop(0, 'rgba(255,214,140,0.85)');
  corona.addColorStop(0.35, 'rgba(255,170,90,0.28)');
  corona.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(p.x, p.y, sun.r * 3.4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(
    p.x - sun.r * 0.3, p.y - sun.r * 0.3, sun.r * 0.1, p.x, p.y, sun.r);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffd98a');
  body.addColorStop(1, '#f08c3c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, sun.r, 0, Math.PI * 2);
  ctx.fill();
  // Slow granulation so the sun feels alive in a still frame.
  const rng = makeRng(4242);
  ctx.fillStyle = 'rgba(240,140,60,0.35)';
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, Math.PI * 2) + state.t * 0.01;
    const d = rng.range(0, sun.r * 0.82);
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, rng.range(4, 13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlanet(ctx, planet, p, t) {
  const kind = KINDS[planet.kind];
  const r = planet.r;
  ctx.save();

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.55);
  glow.addColorStop(0, kind.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Ring behind the world first, then the lit face, then the ring's front.
  if (planet.ring) drawRing(ctx, p, r, Math.PI, Math.PI * 2);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  const bands = kind.bands;
  const bandH = (r * 2) / bands.length;
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(p.x - r, p.y - r + i * bandH, r * 2, bandH + 1);
  }
  // Weather: seeded spots and swirls that make each world a place.
  const rng = makeRng(planet.seed);
  for (let i = 0; i < 9; i++) {
    const sx = p.x + rng.range(-r * 0.85, r * 0.85);
    const sy = p.y + rng.range(-r * 0.8, r * 0.8);
    const sr = rng.range(r * 0.08, r * 0.3);
    ctx.globalAlpha = rng.range(0.12, 0.34);
    ctx.fillStyle = rng.chance(0.6) ? kind.spot : bands[3];
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * rng.range(0.35, 0.7), rng.range(-0.4, 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Terminator shading: light falls from the upper left.
  const shade = ctx.createRadialGradient(
    p.x - r * 0.55, p.y - r * 0.55, r * 0.2, p.x, p.y, r * 1.25);
  shade.addColorStop(0, 'rgba(255,255,255,0.20)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,6,18,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();

  if (planet.ring) drawRing(ctx, p, r, 0, Math.PI);

  // Moons on slow orbits.
  for (let i = 0; i < planet.moons; i++) {
    const orbit = r * (1.7 + i * 0.55);
    const a = planet.spin + t * (0.05 + i * 0.03) + i * 2.4;
    const mx = p.x + Math.cos(a) * orbit;
    const my = p.y + Math.sin(a) * orbit * 0.42;
    ctx.fillStyle = '#cfd8e4';
    ctx.beginPath();
    ctx.arc(mx, my, 5 + i * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.45)';
    ctx.beginPath();
    ctx.arc(mx + 2, my + 1, 4 + i * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Name plate: known worlds are named, charted ones carry a tick.
  ctx.textAlign = 'center';
  if (planet.known) {
    ctx.font = '600 15px Georgia, serif';
    ctx.fillStyle = 'rgba(4,10,22,0.55)';
    const label = planet.charted ? `✓ ${planet.name}` : planet.name;
    const w = ctx.measureText(label).width + 16;
    roundRect(ctx, p.x - w / 2, p.y - r - 34, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = planet.charted ? INK.teal : INK.parchment;
    ctx.fillText(label, p.x, p.y - r - 19);
  } else {
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillStyle = 'rgba(157,180,200,0.85)';
    ctx.fillText('unresolved signal', p.x, p.y - r - 16);
  }
}

function drawRing(ctx, p, r, from, to) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.32);
  ctx.scale(1, 0.34);
  for (const [radius, width, alpha] of [[1.45, 7, 0.5], [1.68, 4, 0.35], [1.86, 2.5, 0.25]]) {
    ctx.strokeStyle = `rgba(230,220,200,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r * radius, from, to);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStation(ctx, station, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Docking ring with lit windows, slowly turning.
  ctx.rotate(t * 0.05);
  ctx.strokeStyle = '#8fb8d4';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,231,210,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, station.r + 7, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.fillStyle = i % 3 === 0 ? INK.amber : '#dff6ff';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * station.r, Math.sin(a) * station.r, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-t * 0.05);
  // Hub and spokes.
  ctx.strokeStyle = '#6d8aa6';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = i * (Math.PI * 2 / 3) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * station.r, Math.sin(a) * station.r);
    ctx.stroke();
  }
  const hub = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
  hub.addColorStop(0, '#ffe9b0');
  hub.addColorStop(1, '#c98a3c');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (station.known) {
    ctx.textAlign = 'center';
    ctx.font = '600 14px Georgia, serif';
    ctx.fillStyle = 'rgba(4,10,22,0.55)';
    const label = station.home ? `⚓ ${station.name}` : station.name;
    const w = ctx.measureText(label).width + 16;
    roundRect(ctx, p.x - w / 2, p.y - station.r - 36, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = INK.amber;
    ctx.fillText(label, p.x, p.y - station.r - 21);
  }
}

function drawWreck(ctx, wreck, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(wreck.spin + Math.sin(t * 0.2) * 0.04);
  ctx.globalAlpha = wreck.salvaged ? 0.45 : 0.95;
  // A broken hull: two arcs that no longer meet, spars adrift.
  ctx.strokeStyle = '#a8b4c2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0.4, 2.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(6, 4, 18, 3.4, 5.6);
  ctx.stroke();
  ctx.strokeStyle = '#7d8b9c';
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of [[-20, -8, -38, -20], [14, 12, 34, 22], [-6, 18, -16, 36]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  if (!wreck.salvaged) {
    const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2));
    ctx.globalAlpha = blink;
    ctx.fillStyle = INK.coral;
    ctx.beginPath();
    ctx.arc(0, -6, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (wreck.known && !wreck.salvaged) {
    ctx.textAlign = 'center';
    ctx.font = 'italic 12px Georgia, serif';
    ctx.fillStyle = 'rgba(200,212,226,0.9)';
    ctx.fillText('wreck — salvage', p.x, p.y - 40);
  }
}

function drawPod(ctx, pod, p, t) {
  const bob = Math.sin(t * 1.4 + pod.drift) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // The pod's little lantern pulses so a rescue reads at a glance.
  const pulse = 0.5 + 0.5 * Math.sin(t * 3 + pod.drift);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34 + pulse * 16);
  halo.addColorStop(0, `rgba(255,217,138,${0.35 + pulse * 0.3})`);
  halo.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34 + pulse * 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(pod.drift + t * 0.08);
  ctx.fillStyle = '#e8e2d2';
  roundRect(ctx, -13, -9, 26, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#3d63b8';
  ctx.beginPath();
  ctx.arc(4, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK.amber;
  ctx.beginPath();
  ctx.arc(-9, -7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (pod.known) {
    ctx.textAlign = 'center';
    ctx.font = '600 12px Georgia, serif';
    ctx.fillStyle = INK.amber;
    ctx.fillText('drift pod — rescue', p.x, p.y - 30 + bob);
  }
}

function drawRock(ctx, rock, p, t) {
  const rng = makeRng(rock.seed);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rock.spin + t * 0.02);
  ctx.beginPath();
  const points = 8;
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = rock.r * rng.range(0.68, 1.08);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = rock.ice ? '#7dabc4' : '#525c6b';
  ctx.fill();
  ctx.strokeStyle = rock.ice ? 'rgba(223,246,255,0.8)' : 'rgba(20,26,38,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = rock.ice ? 'rgba(255,255,255,0.65)' : 'rgba(30,38,52,0.55)';
  ctx.beginPath();
  ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCourse(ctx, state, toScreen) {
  if (!state.course) return;
  const ship = state.ship;
  const a = toScreen(ship.x, ship.y);
  const b = toScreen(state.course.x, state.course.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(127,231,210,0.75)';
  ctx.setLineDash([7, 9]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrival ring with a slow rotating tick.
  ctx.strokeStyle = INK.teal;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 16, 0, Math.PI * 2);
  ctx.stroke();
  const tick = state.t * 1.6;
  ctx.beginPath();
  ctx.moveTo(b.x + Math.cos(tick) * 16, b.y + Math.sin(tick) * 16);
  ctx.lineTo(b.x + Math.cos(tick) * 24, b.y + Math.sin(tick) * 24);
  ctx.stroke();
  if (state.course.label) {
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = INK.teal;
    ctx.fillText(state.course.label, b.x, b.y - 26);
  }
  ctx.restore();
}

function drawScanRing(ctx, state, p) {
  if (!state.scan.active) return;
  const r = state.scan.r;
  ctx.save();
  for (const [rr, alpha, width] of [[r, 0.8, 3], [r * 0.82, 0.35, 2], [r * 0.6, 0.18, 2]]) {
    ctx.strokeStyle = `rgba(127,231,210,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSurveyBeams(ctx, state, toScreen) {
  const { survey, ship } = state;
  if (!survey.target || survey.progress <= 0) return;
  const planet = survey.target;
  const a = toScreen(ship.x, ship.y);
  const b = toScreen(planet.x, planet.y);
  ctx.save();
  for (const spread of [-0.5, 0, 0.5]) {
    const ang = Math.atan2(b.y - a.y, b.x - a.x) + spread * 0.35;
    const ex = b.x + Math.cos(ang + Math.PI / 2) * planet.r * spread;
    const ey = b.y + Math.sin(ang + Math.PI / 2) * planet.r * spread;
    const grad = ctx.createLinearGradient(a.x, a.y, ex, ey);
    grad.addColorStop(0, 'rgba(127,231,210,0.85)');
    grad.addColorStop(1, 'rgba(127,231,210,0.05)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  // Progress ring around the world being charted.
  ctx.strokeStyle = 'rgba(127,231,210,0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(b.x, b.y, planet.r + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = INK.teal;
  ctx.beginPath();
  ctx.arc(b.x, b.y, planet.r + 16, -Math.PI / 2,
    -Math.PI / 2 + survey.progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, state, toScreen) {
  for (const particle of state.particles) {
    const p = toScreen(particle.x, particle.y);
    const life = clamp(particle.life / particle.max, 0, 1);
    ctx.globalAlpha = life;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size * life + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawShip(ctx, ship, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);

  // Engine flame first, so the hull overlaps its root.
  if (ship.flame > 0.03) {
    const len = (26 + Math.sin(t * 40) * 6) * ship.flame * (ship.boosting ? 1.7 : 1);
    const flame = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    flame.addColorStop(0, 'rgba(255,246,216,0.95)');
    flame.addColorStop(0.4, 'rgba(255,180,90,0.8)');
    flame.addColorStop(1, 'rgba(255,110,60,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Moth wings: broad survey sails with teal trim.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(2, side * 4);
    ctx.quadraticCurveTo(-16, side * 30, -26, side * 34);
    ctx.quadraticCurveTo(-12, side * 14, -14, side * 5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(38,80,110,0.92)';
    ctx.fill();
    ctx.strokeStyle = INK.teal;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = INK.amber;
    ctx.beginPath();
    ctx.arc(-22, side * 30, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hull: a teardrop with a brass lantern dome.
  const hull = ctx.createLinearGradient(0, -11, 0, 11);
  hull.addColorStop(0, '#f2e8d2');
  hull.addColorStop(0.55, '#c9b18a');
  hull.addColorStop(1, '#8a6f4d');
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(10, -11, -8, -9);
  ctx.quadraticCurveTo(-17, -6, -17, 0);
  ctx.quadraticCurveTo(-17, 6, -8, 9);
  ctx.quadraticCurveTo(10, 11, 24, 0);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,44,26,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Lantern dome and the survey eye.
  const dome = ctx.createRadialGradient(6, -3, 1, 7, 0, 8);
  dome.addColorStop(0, '#fff6d8');
  dome.addColorStop(1, '#e8a84c');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(7, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c5a2e';
  ctx.stroke();
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.arc(17, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  // Heat shimmer warning tint while inside the line.
  if (ship.inHeat) {
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 9);
    ctx.fillStyle = '#ff9d7a';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function siteDistance(state, site) {
  return dist(state.ship.x, state.ship.y, site.x, site.y);
}
