// flight.js — how the Bright Argument moves: thrust against drift, gravity
// wells worth slingshotting, a sun that bites, and rocks that bite back.
// Fuel is the clock you can see; hull is the one you feel.

import { clamp, dist, angleDelta } from './rng.js';
import { sfx, setThrust } from './sound.js';

const THRUST = 210;          // px/s^2 at full burn
const BOOST_MULT = 1.9;
const DRAG = 0.12;           // gentle, space should mostly keep your speed
const MAX_SPEED = 460;
const BURN = 4.6;            // fuel per second of thrust
const HEAT_DPS = 4.5;

export function fuelBurnRate(ship, boosting) {
  const sailDiscount = Math.pow(0.75, ship.up.sail);
  return BURN * (boosting ? 2.1 : 1) * sailDiscount;
}

// Rough fuel to cross a distance at cruising speed, for course estimates.
// Calibrated against autopilot crossings: burn, brake, and a margin.
export function estimateFuel(ship, distance) {
  return distance * 0.014 * Math.pow(0.75, ship.up.sail);
}

export function updateFlight(state, dt, input) {
  const { ship, sector } = state;
  ship.thrusting = false;
  ship.boosting = false;

  // --- thrust -------------------------------------------------------------
  let tx = input.x;
  let ty = input.y;
  let wantBoost = input.boost;

  if (state.autopilot && state.course) {
    const dx = state.course.x - ship.x;
    const dy = state.course.y - ship.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < 60 && speed < 70) {
      state.autopilot = false;
      state.pushLog('Course complete. Drifting on station.', 'note');
    } else {
      // Aim at the course point, braking as the arrival ring closes in.
      const desired = clamp(d * 0.55, 40, 330);
      const dvx = (dx / d) * desired - ship.vx;
      const dvy = (dy / d) * desired - ship.vy;
      const dv = Math.hypot(dvx, dvy);
      if (dv > 24) {
        tx = dvx / dv;
        ty = dvy / dv;
        wantBoost = dv > 260 && d > 900;
      } else {
        tx = 0; ty = 0;
      }
    }
  }

  const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  if (thrusting) {
    const power = THRUST * (wantBoost ? BOOST_MULT : 1);
    ship.vx += tx * power * dt;
    ship.vy += ty * power * dt;
    ship.fuel = Math.max(0, ship.fuel - fuelBurnRate(ship, wantBoost) * dt);
    ship.thrusting = true;
    ship.boosting = wantBoost;
    ship.flame = Math.min(1, ship.flame + dt * 6);
    const targetAngle = Math.atan2(ty, tx);
    ship.angle += angleDelta(ship.angle, targetAngle) * Math.min(1, dt * 7);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 5);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 12) {
      const targetAngle = Math.atan2(ship.vy, ship.vx);
      ship.angle += angleDelta(ship.angle, targetAngle) * Math.min(1, dt * 2.2);
    }
  }
  setThrust(ship.thrusting ? (ship.boosting ? 1 : 0.55) : 0);

  // --- gravity: the sun pulls hard, giants tug, small worlds whisper ------
  const pull = (body, strength, reach) => {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < reach && d > 1) {
      const f = strength / Math.max(90, d) ;
      ship.vx += (dx / d) * f * dt * 60;
      ship.vy += (dy / d) * f * dt * 60;
    }
    return d;
  };
  const sunDist = pull(sector.sun, 26, 1500);
  for (const planet of sector.planets) {
    if (planet.r > 70) pull(planet, 7, 620);
  }

  // --- integrate ----------------------------------------------------------
  const dragFactor = Math.exp(-DRAG * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The reef has edges; the guild chart simply stops, and so do you.
  const margin = 60;
  if (ship.x < margin || ship.x > sector.w - margin) {
    ship.x = clamp(ship.x, margin, sector.w - margin);
    ship.vx *= -0.4;
  }
  if (ship.y < margin || ship.y > sector.h - margin) {
    ship.y = clamp(ship.y, margin, sector.h - margin);
    ship.vy *= -0.4;
  }

  // --- sun heat -----------------------------------------------------------
  ship.inHeat = sunDist < sector.sun.heatR;
  if (ship.inHeat) {
    ship.hull -= HEAT_DPS * dt;
    state.heatWarn -= dt;
    if (state.heatWarn <= 0) {
      state.heatWarn = 4;
      state.pushLog('Hull singing in the heat line — climb out, captain.', 'warn');
      sfx.alarm();
    }
  }

  // --- rocks --------------------------------------------------------------
  for (const rock of sector.rocks) {
    if (rock.cracked) continue;
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.r + 13) {
      const impact = Math.hypot(ship.vx, ship.vy);
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.r + 14);
      ship.y = rock.y + ny * (rock.r + 14);
      ship.vx = nx * impact * 0.45;
      ship.vy = ny * impact * 0.45;
      if (rock.ice && impact > 90) {
        rock.cracked = true;
        const gained = Math.min(ship.fuelMax - ship.fuel, 9);
        ship.fuel += gained;
        state.pushLog(`Cracked an ice rock: +${gained.toFixed(0)} fuel from the melt.`, 'good');
        sfx.salvage();
        state.burst(rock.x, rock.y, '#bfe9ff', 16);
      } else if (impact > 120) {
        const damage = (impact - 110) * 0.045 * Math.pow(0.8, ship.up.plate);
        ship.hull -= damage;
        state.pushLog(`Rock strike! Hull −${damage.toFixed(0)}.`, 'warn');
        sfx.bump();
        state.shake = Math.min(10, damage * 0.7);
        state.burst(ship.x, ship.y, '#ffd98a', 12);
      }
    }
  }

  // --- wake trail for the chart ------------------------------------------
  state.wakeTimer -= dt;
  if (state.wakeTimer <= 0) {
    state.wakeTimer = 0.7;
    state.wake.push({ x: ship.x, y: ship.y });
    if (state.wake.length > 900) state.wake.shift();
  }
}
