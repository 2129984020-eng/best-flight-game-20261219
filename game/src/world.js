// Flight model and world state. The strange rule, made real:
// every thermal you ride is a stranger's lost kite — catch it and it pulls
// you higher and faster, but a fat kite train is exactly what a storm grabs.
import { buildCatalog } from './catalog.js';
import { makeRng, clamp, TAU } from './random.js';

export class FlightWorld {
  constructor(seed) {
    this.seed = seed;
    this.catalog = buildCatalog(seed);
    this.routeIndex = seed % 144;
    this.reset(true);
  }
  get route() { return this.catalog.routes[this.routeIndex]; }
  get sky() { return this.catalog.skies[this.route.sky]; }
  get wind() { return this.catalog.winds[this.route.wind]; }
  get boss() { return this.catalog.bosses[this.route.boss]; }
  reset(keepRoute = false) {
    if (!keepRoute) this.routeIndex = (this.routeIndex + 1) % 144;
    this.rng = makeRng(this.seed + this.routeIndex * 7919);
    this.time = 0; this.distance = 0; this.score = 0;
    this.altitude = 420; this.speed = 74; this.heading = 42;
    this.roll = 0; this.pitch = 0; this.vy = 0; this.vx = 0;
    this.energy = 82; this.hull = 100; this.shake = 0; this.flash = 0;
    this.caught = []; this.ringsHit = 0; this.thermalsRidden = 0;
    this.message = 'Ride a thermal — catch its lost kite!';
    this.messageT = 4; this.finished = false; this.landed = false;
    this.entities = [];
    for (let i = 0; i < 26; i++) this.spawn(120 + i * 95);
    this.particles = []; this.trail = []; this.popups = [];
    this.bossZ = 2600; this.bossActive = false; this.stormPull = 0;
  }
  spawn(z) {
    const r = this.rng;
    const roll = r();
    const kind = roll < 0.34 ? 'kite' : roll < 0.58 ? 'ring' : roll < 0.8 ? 'thermal' : 'bird';
    const e = { kind, z, x: (r() - 0.5) * 1.5, y: (r() - 0.5) * 1.1, seed: r() * TAU, done: false };
    if (kind === 'kite') e.design = this.catalog.kites[Math.floor(r() * 120)];
    if (kind === 'ring') e.radius = 0.34 + r() * 0.16;
    this.entities.push(e);
  }
  say(text) { this.message = text; this.messageT = 3.2; }
  popup(text, color = '#fff') { this.popups.push({ text, color, t: 0 }); }
  burst(x, y, color, n = 18) {
    for (let i = 0; i < n; i++) this.particles.push({
      x, y, vx: (this.rng() - 0.5) * 0.7, vy: (this.rng() - 0.5) * 0.7,
      t: 0, life: 0.5 + this.rng() * 0.7, color, size: 2 + this.rng() * 5 });
  }
  get pull() { return this.caught.reduce((s, k) => s + k.pull, 0); }
  step(dt, axis, attract, sound) {
    if (this.finished) { this.time += dt; return; }
    this.time += dt; this.messageT = Math.max(0, this.messageT - dt);
    let ax = axis.x, ay = axis.y;
    if (attract) { // auto-demo: chase the nearest ring, weave through thermals
      const target = this.entities.filter(e => !e.done && e.z > 60).sort((a, b) => a.z - b.z)[0];
      ax = target ? clamp(target.x * 1.6, -1, 1) : Math.sin(this.time * 0.5);
      ay = target ? clamp(target.y * 1.6, -1, 1) : Math.cos(this.time * 0.4) * 0.5;
    }
    const greed = Math.max(0, this.caught.length - 7);
    this.bossZ -= dt * (this.speed * 2.2);
    this.bossActive = this.bossZ < 1500 && this.bossZ > -500;
    if (this.bossZ < -500) { this.bossZ = 3400 + this.rng() * 1600; this.say(`Storm boss ${this.boss.name} blown past — +300`); this.score += 300; }
    this.stormPull = this.bossActive ? Math.sin(this.time * 1.7) * (0.25 + greed * 0.16) * this.boss.gust : greed * 0.03 * Math.sin(this.time * 2.3);
    if (this.bossActive && Math.random() < dt * 0.35) { this.flash = 0.35; this.shake = Math.max(this.shake, 0.5); sound?.thunder(); }
    const targetRoll = clamp(ax + this.stormPull, -1.25, 1.25);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 5);
    this.pitch += ((-ay) - this.pitch) * Math.min(1, dt * 4);
    this.heading = (this.heading + this.roll * dt * 34 + 360) % 360;
    const boost = axis.boost && this.energy > 1 ? 26 : 0;
    if (boost) this.energy = Math.max(0, this.energy - dt * 16);
    const cruise = 62 + this.pull * 4.5 + boost - (axis.brake ? 24 : 0) - Math.max(0, this.pitch) * 14 + Math.max(0, -this.pitch) * 18;
    this.speed += (clamp(cruise, 34, 168) - this.speed) * Math.min(1, dt * 1.6);
    this.vy = this.pitch * 26 + this.pull * 1.15 - 3.2;
    this.altitude = clamp(this.altitude + this.vy * dt * 2.4, 0, 1500);
    this.vx = this.roll;
    this.distance += this.speed * dt / 3600;
    this.energy = clamp(this.energy + dt * (this.altitude > 300 ? 1.1 : -0.6), 0, 100);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    // entities stream toward the glider
    const dz = dt * (this.speed * 2.6);
    for (const e of this.entities) {
      e.z -= dz;
      if (!e.done && e.z < 46 && e.z > 0) this.checkPass(e, sound);
    }
    this.entities = this.entities.filter(e => e.z > -80);
    while (this.entities.length < 26) this.spawn(2400 + this.rng() * 500);
    // ground, runway landing, crash
    if (this.altitude <= 2) {
      if (this.speed < 58 && Math.abs(this.roll) < 0.35) {
        this.landed = true; this.finished = true; this.score += 500 + this.caught.length * 60;
        this.say('Clean runway landing!'); sound?.fanfare();
      } else {
        this.hull -= 34; this.altitude = 90; this.shake = 1; sound?.crash();
        this.say(this.hull > 0 ? 'Hard bounce! Climb, climb!' : 'Glider down — press R to fly again');
        if (this.hull <= 0) this.finished = true;
      }
    }
    if (this.ringsHit >= this.route.rings && this.caught.length >= this.route.kites && !this.finished) {
      this.finished = true; this.score += 800; this.say(`Route complete: ${this.route.name}!`); sound?.fanfare();
    }
    for (const p of this.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt - dt * 0.12; }
    this.particles = this.particles.filter(p => p.t < p.life);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter(p => p.t < 1.6);
    this.trail.unshift({ roll: this.roll, pitch: this.pitch, t: this.time });
    if (this.trail.length > 42) this.trail.pop();
    if (sound) sound.setWind(this.speed, this.bossActive ? 1 : 0);
  }
  checkPass(e, sound) {
    const dx = e.x - this.vx * 0.55, dy = e.y + this.pitch * 0.5;
    const near = Math.hypot(dx, dy);
    if (e.kind === 'kite' && near < 0.42) {
      e.done = true; this.caught.push(e.design); this.score += 120;
      this.energy = clamp(this.energy + 9, 0, 100);
      this.burst(0, 0, `hsl(${e.design.hue} 95% 62%)`, 22);
      this.popup(`+KITE ${this.caught.length} · pull +${e.design.pull.toFixed(1)}`, '#ffe45e');
      this.say(this.caught.length > 7 ? 'Fat kite train — the storm can grab you now!' : 'Caught! It pulls you higher.');
      sound?.kite(this.caught.length);
    } else if (e.kind === 'ring' && near < e.radius + 0.18) {
      e.done = true; this.ringsHit++; this.score += 200;
      this.burst(0, 0, '#ffd23f', 26); this.popup(`RING ${this.ringsHit}/${this.route.rings} +200`, '#ffd23f');
      sound?.ring();
    } else if (e.kind === 'thermal' && near < 0.55) {
      e.done = true; this.thermalsRidden++; this.altitude = clamp(this.altitude + 150, 0, 1500);
      this.energy = clamp(this.energy + 22, 0, 100); this.score += 90;
      this.burst(0, 0.1, '#ffffff', 30); this.popup('THERMAL LIFT +150m', '#bffcff');
      this.say('That thermal was a lost kite\'s string — follow it!');
      sound?.thermal();
    } else if (e.kind === 'bird' && near < 0.24) {
      e.done = true; this.hull -= 7; this.shake = Math.max(this.shake, 0.55);
      this.popup('BIRD STRIKE -7 hull', '#ff8fa3'); sound?.crash();
    }
    if (e.z < 8) e.done = true;
  }
  // Deterministic busy scene for screenshots: real state, posed mid-flight.
  poseForShot(kind) {
    const good = this.catalog.routes.findIndex(r => r.kites >= 12 && r.rings >= 6);
    if (good >= 0) this.routeIndex = good;
    this.caught = this.catalog.kites.slice(3, kind === 'storm' ? 15 : 12);
    this.ringsHit = Math.min(4, this.route.rings);
    this.thermalsRidden = 3; this.score = 2480; this.altitude = kind === 'storm' ? 610 : 520;
    this.speed = kind === 'storm' ? 118 : 96; this.heading = 128; this.roll = kind === 'storm' ? -0.42 : 0.3;
    this.pitch = 0.28; this.energy = 76; this.hull = kind === 'storm' ? 71 : 94;
    this.message = kind === 'storm' ? `Storm boss ${this.boss.name} grabs your kite train!` : 'Caught! It pulls you higher.';
    this.messageT = 9; this.time = 7.4;
    if (kind === 'storm') { this.bossZ = 620; this.bossActive = true; this.flash = 0.22; }
    const spots = [
      ['ring', 0.08, -0.05, 420], ['kite', -0.55, 0.32, 300], ['thermal', 0.62, 0.1, 560],
      ['kite', 0.45, -0.38, 240], ['ring', -0.3, 0.22, 760], ['bird', -0.72, -0.3, 380],
      ['kite', -0.38, 0.5, 300], ['thermal', -0.85, 0.05, 900], ['ring', 0.55, 0.35, 1050],
    ];
    this.entities = spots.map(([k, x, y, z], i) => ({
      kind: k, x, y, z, seed: i * 1.7, done: false,
      design: this.catalog.kites[(i * 13 + 5) % 120], radius: 0.42 }));
    for (let i = 0; i < 46; i++) this.particles.push({
      x: (this.rng() - 0.5) * 0.9, y: (this.rng() - 0.5) * 0.7,
      vx: 0, vy: 0.1, t: this.rng() * 0.5, life: 1.4,
      color: ['#ffd23f', '#ff5964', '#7fe7dc', '#ffffff'][i % 4], size: 3 + this.rng() * 5 });
    this.popups = [{ text: kind === 'storm' ? 'STORM PULL!' : '+KITE 9 · pull +1.8', color: '#ffe45e', t: 0.25 }];
  }
}
