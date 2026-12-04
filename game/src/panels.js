// panels.js — everything the captain reads: resource figures up top, the
// expedition log down the left, charter progress along the bottom, the
// full reef chart, the dockyard ledger, and the title and ending screens.

import { CHARTER, INK, KINDS, UPGRADES, STORY } from './atlas.js';
import { clamp, commas, dist } from './rng.js';
import { roundRect } from './paint.js';
import { estimateFuel } from './flight.js';
import { upgradeCost, charterMet } from './actions.js';

const SERIF = 'Georgia, "Times New Roman", serif';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,20,38,${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = INK.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawHud(ctx, state, view) {
  const { ship } = state;
  panel(ctx, 12, 10, view.w - 24, 52, 0.78);

  ctx.textAlign = 'left';
  ctx.font = `700 19px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText('✦ Lantern Reef', 26, 36);
  ctx.font = `italic 12px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('survey moth Bright Argument', 26, 52);

  const gauges = [
    { label: 'FUEL', value: ship.fuel, max: ship.fuelMax, colour: '#ffb37a',
      text: `${Math.ceil(ship.fuel)} / ${ship.fuelMax}` },
    { label: 'HULL', value: ship.hull, max: ship.hullMax, colour: '#9fe8a8',
      text: `${Math.max(0, Math.ceil(ship.hull))} / ${ship.hullMax}` },
  ];
  let gx = 268;
  for (const gauge of gauges) {
    ctx.font = `700 11px ${SERIF}`;
    ctx.fillStyle = INK.dim;
    ctx.fillText(gauge.label, gx, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, gx, 34, 150, 12, 6);
    ctx.fill();
    const frac = clamp(gauge.value / gauge.max, 0, 1);
    ctx.fillStyle = frac < 0.22 ? INK.bad : gauge.colour;
    if (frac > 0) {
      roundRect(ctx, gx, 34, Math.max(10, 150 * frac), 12, 6);
      ctx.fill();
    }
    ctx.font = `700 13px ${SERIF}`;
    ctx.fillStyle = INK.parchment;
    ctx.fillText(gauge.text, gx + 158, 45);
    gx += 268;
  }

  const figures = [
    ['SCRAP', commas(ship.scrap), INK.amber],
    ['DATA', commas(ship.data), INK.teal],
    ['SOL', `${Math.min(state.sol, CHARTER.sols)} / ${CHARTER.sols}`,
      state.sol > CHARTER.sols - 12 ? INK.bad : INK.parchment],
  ];
  for (const [label, value, colour] of figures) {
    ctx.font = `700 11px ${SERIF}`;
    ctx.fillStyle = INK.dim;
    ctx.fillText(label, gx, 28);
    ctx.font = `700 19px ${SERIF}`;
    ctx.fillStyle = colour;
    ctx.fillText(value, gx, 50);
    gx += label === 'SOL' ? 96 : 82;
  }
}

export function drawLog(ctx, state, view) {
  const x = 14;
  const y = 74;
  const w = 338;
  // The panel hugs its entries: short early logs stay compact, long ones cap.
  ctx.font = `13px ${SERIF}`;
  const recent = state.log.slice(-8);
  let needed = 66;
  for (const entry of recent) {
    needed += Math.min(3, wrap(ctx, entry.text, w - 78).length) * 17 + 7;
  }
  const h = Math.min(needed, 356, view.h - 210);
  panel(ctx, x, y, w, h, 0.72);
  ctx.textAlign = 'left';
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText('Expedition Log', x + 16, y + 26);
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 36);
  ctx.lineTo(x + w - 16, y + 36);
  ctx.stroke();

  ctx.font = `13px ${SERIF}`;
  const colours = { note: INK.dim, found: INK.teal, good: INK.good, warn: INK.coral };
  let cy = y + 58;
  for (const entry of recent) {
    const lines = wrap(ctx, entry.text, w - 78);
    ctx.fillStyle = INK.dim;
    ctx.font = `700 11px ${SERIF}`;
    ctx.fillText(`sol ${entry.sol}`, x + 16, cy);
    ctx.font = `13px ${SERIF}`;
    ctx.fillStyle = colours[entry.kind] || INK.parchment;
    for (const line of lines.slice(0, 3)) {
      ctx.fillText(line, x + 64, cy);
      cy += 17;
    }
    cy += 7;
    if (cy > y + h - 24) break;
  }
}

export function drawCharterStrip(ctx, state, view) {
  const { ship } = state;
  const h = 54;
  panel(ctx, 12, view.h - h - 10, view.w - 24, h, 0.78);
  const y = view.h - h + 12;
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('CHARTER', 26, y);
  ctx.font = `600 15px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  ctx.fillText(
    `Worlds charted ${ship.charted}/${CHARTER.worldsToChart}   ·   ` +
    `Crews rescued ${ship.rescued}/${CHARTER.podsToRescue}   ·   ` +
    (charterMet(ship) ? 'Return to Lantern Port and hand in the chart!'
      : 'Then dock at Lantern Port'), 26, y + 24);

  // Course readout on the right: distance and an honest fuel estimate.
  ctx.textAlign = 'right';
  if (state.course) {
    const d = dist(ship.x, ship.y, state.course.x, state.course.y);
    const fuel = estimateFuel(ship, d);
    ctx.font = `600 14px ${SERIF}`;
    ctx.fillStyle = fuel > ship.fuel ? INK.bad : INK.teal;
    ctx.fillText(
      `Course ${state.course.label || ''} — ${commas(d)} leagues · ≈${fuel.toFixed(0)} fuel` +
      (state.autopilot ? ' · autopilot (G)' : ' · G for autopilot'),
      view.w - 26, y + 10);
  } else {
    ctx.font = `italic 13px ${SERIF}`;
    ctx.fillStyle = INK.dim;
    ctx.fillText('Click the reef to plot a course', view.w - 26, y + 10);
  }
  ctx.font = `12px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('WASD thrust · Shift boost · Space scan · E survey/dock · M chart · P pause',
    view.w - 26, y + 30);
}

export function drawPrompt(ctx, state, view) {
  if (!state.prompt || state.mode !== 'play') return;
  const { verb, site } = state.prompt;
  const verbs = {
    dock: `Hold E to dock at ${site.name}`,
    survey: `Hold E to survey ${site.name}`,
    rescue: `Press E to rescue ${site.name}`,
    salvage: `Press E to salvage ${site.name}`,
  };
  const text = verbs[verb];
  ctx.font = `600 16px ${SERIF}`;
  const w = ctx.measureText(text).width + 36;
  const x = view.w / 2 - w / 2;
  const y = view.h - 128;
  panel(ctx, x, y, w, 38, 0.85);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.parchment;
  ctx.fillText(text, view.w / 2, y + 25);
  if (verb === 'survey' && state.survey.progress > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, x + 14, y + 30, w - 28, 5, 3);
    ctx.fill();
    ctx.fillStyle = INK.teal;
    roundRect(ctx, x + 14, y + 30, (w - 28) * state.survey.progress, 5, 3);
    ctx.fill();
  }
}

export function drawCard(ctx, state, view) {
  if (!state.card || state.t > state.card.until) return;
  const w = 520;
  ctx.font = `14px ${SERIF}`;
  const lines = wrap(ctx, state.card.body, w - 44);
  const h = 58 + lines.length * 19;
  const x = view.w / 2 - w / 2;
  const y = 76;
  panel(ctx, x, y, w, h, 0.9);
  ctx.textAlign = 'center';
  ctx.font = `700 18px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText(state.card.title, view.w / 2, y + 30);
  ctx.font = `14px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 54 + i * 19));
}

export function drawMinimap(ctx, state, view) {
  const { sector, ship } = state;
  const w = 216;
  const h = 152;
  const x = view.w - w - 14;
  const y = 74;
  panel(ctx, x, y, w, h, 0.72);
  ctx.textAlign = 'left';
  ctx.font = `700 11px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('REEF CHART · M', x + 12, y + 18);
  const sx = (wx) => x + 10 + (wx / sector.w) * (w - 20);
  const sy = (wy) => y + 26 + (wy / sector.h) * (h - 36);
  ctx.fillStyle = INK.amber;
  ctx.beginPath();
  ctx.arc(sx(sector.sun.x), sy(sector.sun.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const p of sector.planets) {
    if (!p.known) continue;
    ctx.fillStyle = p.charted ? INK.teal : '#cfe3f2';
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.charted ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of sector.stations) {
    if (!s.known) continue;
    ctx.fillStyle = INK.amber;
    ctx.fillRect(sx(s.x) - 3, sy(s.y) - 3, 6, 6);
  }
  for (const pod of sector.pods) {
    if (!pod.known || pod.rescued) continue;
    ctx.fillStyle = INK.rose;
    ctx.beginPath();
    ctx.arc(sx(pod.x), sy(pod.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // The moth herself, a bright diamond with a heading tick.
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawChart(ctx, state, view) {
  const { sector, ship } = state;
  ctx.fillStyle = 'rgba(4,10,22,0.88)';
  ctx.fillRect(0, 0, view.w, view.h);
  const pad = 70;
  const mapW = view.w - pad * 2;
  const mapH = view.h - pad * 2 - 40;
  const sx = (wx) => pad + (wx / sector.w) * mapW;
  const sy = (wy) => pad + 30 + (wy / sector.h) * mapH;

  ctx.textAlign = 'center';
  ctx.font = `700 26px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText('Chart of the Lantern Reef', view.w / 2, 48);
  ctx.font = `italic 13px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('M or Esc to return to the helm · click a known site to plot a course',
    view.w / 2, view.h - 24);

  panel(ctx, pad - 14, pad + 16, mapW + 28, mapH + 28, 0.55);

  // The wake: everywhere the moth has actually been.
  ctx.strokeStyle = 'rgba(127,231,210,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  state.wake.forEach((point, i) => {
    if (i === 0) ctx.moveTo(sx(point.x), sy(point.y));
    else ctx.lineTo(sx(point.x), sy(point.y));
  });
  ctx.stroke();

  // Honest fuel reach: how far the tank plausibly takes you.
  const reach = ship.fuel * 62;
  ctx.strokeStyle = 'rgba(255,179,122,0.55)';
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.ellipse(sx(ship.x), sy(ship.y),
    (reach / sector.w) * mapW, (reach / sector.h) * mapH, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `italic 12px ${SERIF}`;
  ctx.fillStyle = 'rgba(255,190,150,0.9)';
  ctx.fillText('fuel reach', sx(ship.x), sy(ship.y) - (reach / sector.h) * mapH - 8);

  // Sun and its heat line.
  ctx.fillStyle = INK.amber;
  ctx.beginPath();
  ctx.arc(sx(sector.sun.x), sy(sector.sun.y), 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,157,122,0.5)';
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.ellipse(sx(sector.sun.x), sy(sector.sun.y),
    (sector.sun.heatR / sector.w) * mapW, (sector.sun.heatR / sector.h) * mapH,
    0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const planet of sector.planets) {
    const x = sx(planet.x);
    const y = sy(planet.y);
    if (!planet.known) {
      ctx.fillStyle = 'rgba(157,180,200,0.5)';
      ctx.font = `13px ${SERIF}`;
      ctx.fillText('?', x, y + 4);
      continue;
    }
    ctx.fillStyle = KINDS[planet.kind].bands[1];
    ctx.beginPath();
    ctx.arc(x, y, Math.max(5, planet.r * 0.14), 0, Math.PI * 2);
    ctx.fill();
    if (planet.charted) {
      ctx.strokeStyle = INK.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(8, planet.r * 0.14 + 3), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `600 12px ${SERIF}`;
    ctx.fillStyle = planet.charted ? INK.teal : INK.parchment;
    ctx.fillText(planet.name, x, y - Math.max(10, planet.r * 0.14 + 6));
  }
  for (const station of sector.stations) {
    if (!station.known) continue;
    ctx.fillStyle = INK.amber;
    ctx.fillRect(sx(station.x) - 5, sy(station.y) - 5, 10, 10);
    ctx.font = `700 12px ${SERIF}`;
    ctx.fillText(station.name, sx(station.x), sy(station.y) - 12);
  }
  for (const pod of sector.pods) {
    if (!pod.known || pod.rescued) continue;
    ctx.fillStyle = INK.rose;
    ctx.save();
    ctx.translate(sx(pod.x), sy(pod.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  for (const wreck of sector.wrecks) {
    if (!wreck.known || wreck.salvaged) continue;
    ctx.fillStyle = '#a8b4c2';
    ctx.font = `13px ${SERIF}`;
    ctx.fillText('✕', sx(wreck.x), sy(wreck.y) + 4);
  }

  // Ship marker last, on top of everything.
  ctx.save();
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawDock(ctx, state, view) {
  const { ship, dockStation } = state;
  ctx.fillStyle = 'rgba(4,10,22,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 600;
  const h = 486;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.94);

  ctx.textAlign = 'center';
  ctx.font = `700 26px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText(`⚓ ${dockStation.name}`, view.w / 2, y + 44);
  ctx.font = `italic 13px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText(dockStation.home
    ? 'Home dock. The guild buys data, sells ion, and judges charts.'
    : 'An outlying dock. Same prices, stronger tea.', view.w / 2, y + 68);

  ctx.font = `600 15px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  ctx.fillText(
    `Fuel ${Math.ceil(ship.fuel)}/${ship.fuelMax} · Hull ${Math.ceil(ship.hull)}/${ship.hullMax}` +
    ` · Scrap ${ship.scrap} · Data ${Math.floor(ship.data)} · Sol ${state.sol}/${CHARTER.sols}`,
    view.w / 2, y + 96);

  const rows = [
    { name: 'Refuel the ion tank', detail: 'full tank, paid in data (1 per 4 fuel)',
      price: `${Math.ceil((ship.fuelMax - ship.fuel) / 4)} data` },
    { name: 'Patch the hull', detail: 'full repair, paid in scrap (1 per 5 hull)',
      price: `${Math.ceil((ship.hullMax - ship.hull) / 5)} scrap` },
    ...UPGRADES.map((upgrade) => ({
      name: `${upgrade.name} ${'●'.repeat(ship.up[upgrade.id])}${'○'.repeat(3 - ship.up[upgrade.id])}`,
      detail: upgrade.blurb,
      price: ship.up[upgrade.id] >= 3 ? 'guild-best' : `${upgradeCost(ship, upgrade)} scrap`,
    })),
  ];

  state.dockButtons = [];
  rows.forEach((row, i) => {
    const ry = y + 116 + i * 52;
    const hovered = state.mouseIn &&
      state.mouseIn.x > x + 28 && state.mouseIn.x < x + w - 28 &&
      state.mouseIn.y > ry && state.mouseIn.y < ry + 44;
    ctx.fillStyle = hovered ? 'rgba(127,231,210,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 28, ry, w - 56, 44, 10);
    ctx.fill();
    ctx.strokeStyle = hovered ? INK.teal : 'rgba(157,180,200,0.3)';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${SERIF}`;
    ctx.fillStyle = INK.parchment;
    ctx.fillText(`${i + 1}. ${row.name}`, x + 46, ry + 20);
    ctx.font = `italic 12px ${SERIF}`;
    ctx.fillStyle = INK.dim;
    ctx.fillText(row.detail, x + 46, ry + 37);
    ctx.textAlign = 'right';
    ctx.font = `700 14px ${SERIF}`;
    ctx.fillStyle = INK.amber;
    ctx.fillText(row.price, x + w - 46, ry + 28);
    state.dockButtons.push({ x: x + 28, y: ry, w: w - 56, h: 44, index: i });
  });

  ctx.textAlign = 'center';
  if (state.dockMessage) {
    ctx.font = `italic 14px ${SERIF}`;
    ctx.fillStyle = INK.teal;
    ctx.fillText(state.dockMessage, view.w / 2, y + h - 52);
  }
  ctx.font = `600 14px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  ctx.fillText(dockStation.home && charterMet(ship)
    ? 'Press Enter to hand in the finished chart · Esc to undock'
    : 'Click a row or press 1–6 · Esc to undock', view.w / 2, y + h - 24);
}

export function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(4,10,22,0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 680;
  const h = 470;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.9);
  ctx.textAlign = 'center';
  ctx.font = `700 54px ${SERIF}`;
  ctx.fillStyle = INK.amber;
  ctx.fillText('✦ Lantern Reef ✦', view.w / 2, y + 78);
  ctx.font = `italic 16px ${SERIF}`;
  ctx.fillStyle = INK.teal;
  ctx.fillText('a survey voyage in ninety sols', view.w / 2, y + 108);

  ctx.font = `16px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  STORY.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 148 + i * 24));

  ctx.font = `600 14px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  const controls = [
    'WASD / arrows — thrust with drift      Shift — boost',
    'Space — scan pulse      E — survey · rescue · salvage · dock',
    'Click — plot a course      G — autopilot      M — reef chart',
  ];
  controls.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 348 + i * 24));

  const pulse = 0.65 + 0.35 * Math.sin(state.t * 3);
  ctx.globalAlpha = pulse;
  ctx.font = `700 20px ${SERIF}`;
  ctx.fillStyle = INK.teal;
  ctx.fillText('Press Enter to cast off', view.w / 2, y + h - 34);
  ctx.globalAlpha = 1;
}

export function drawPause(ctx, view) {
  ctx.fillStyle = 'rgba(4,10,22,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.font = `700 40px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  ctx.fillText('Drifting — paused', view.w / 2, view.h / 2 - 10);
  ctx.font = `italic 15px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('P or Esc to resume · R for a new voyage', view.w / 2, view.h / 2 + 26);
}

export function drawEnding(ctx, state, view) {
  const { ship, ending } = state;
  ctx.fillStyle = 'rgba(4,10,22,0.6)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 640;
  const h = 430;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'center';
  ctx.font = `700 38px ${SERIF}`;
  ctx.fillStyle = ending.won ? INK.amber : INK.coral;
  ctx.fillText(ending.won ? '✦ The Chart Is Finished ✦' : 'The Voyage Ends',
    view.w / 2, y + 62);

  ctx.font = `15px ${SERIF}`;
  ctx.fillStyle = INK.parchment;
  wrap(ctx, ending.text, w - 90).forEach((line, i) =>
    ctx.fillText(line, view.w / 2, y + 102 + i * 22));

  const rows = [
    ['Worlds charted', `${ship.charted} / ${CHARTER.worldsToChart}`],
    ['Crews rescued', `${ship.rescued} / ${CHARTER.podsToRescue}`],
    ['Data gathered', commas(ship.data)],
    ['Scrap in hold', commas(ship.scrap)],
    ['Sols used', `${Math.min(state.sol, CHARTER.sols)} / ${CHARTER.sols}`],
  ];
  ctx.font = `600 16px ${SERIF}`;
  rows.forEach(([label, value], i) => {
    const ry = y + 212 + i * 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = INK.dim;
    ctx.fillText(label, x + 120, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = INK.parchment;
    ctx.fillText(value, x + w - 120, ry);
  });

  ctx.textAlign = 'center';
  ctx.font = `700 22px ${SERIF}`;
  ctx.fillStyle = INK.teal;
  ctx.fillText(`Expedition score ${commas(state.score)}`, view.w / 2, y + h - 58);
  ctx.font = `italic 14px ${SERIF}`;
  ctx.fillStyle = INK.dim;
  ctx.fillText('Press R to sail a new reef', view.w / 2, y + h - 30);
}
