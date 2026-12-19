// Bright chase-view renderer: sky, terrain, runway, thermals, rings, kites,
// storm boss, the glider with its kite train, and a flown-instrument HUD.
import { clamp, lerp, TAU } from './random.js';
import { COUNTS } from './catalog.js';

const INK = '#12314a';
export class Renderer {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.resize(); }
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  project(world, e) {
    const scale = 430 / (Math.max(30, e.z) + 190);
    return { x: this.w / 2 + (e.x - world.vx * 0.35) * this.w * 0.42 * scale,
             y: this.h * 0.46 + (-e.y - world.pitch * 0.3) * this.h * 0.42 * scale, scale };
  }
  draw(world, view) {
    const { ctx, w, h } = this;
    const pal = world.sky.palette;
    ctx.save();
    if (world.shake > 0) ctx.translate((Math.random() - 0.5) * world.shake * 14, (Math.random() - 0.5) * world.shake * 10);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal[0]); grad.addColorStop(0.55, pal[1]); grad.addColorStop(1, '#fff7dd');
    ctx.fillStyle = grad; ctx.fillRect(-20, -20, w + 40, h + 40);
    this.drawSun(world, pal); this.drawClouds(world, 0.35, 0.75);
    this.drawTerrain(world, pal); this.drawRunway(world);
    const sorted = [...world.entities].sort((a, b) => b.z - a.z);
    for (const e of sorted) this.drawEntity(world, e);
    if (world.bossActive || view === 'storm') this.drawStormBoss(world);
    this.drawClouds(world, 1, 0.35);
    this.drawTrail(world); this.drawGlider(world); this.drawKiteTrain(world);
    this.drawParticles(world);
    ctx.restore();
    if (world.flash > 0) { ctx.fillStyle = `rgba(255,255,240,${world.flash * 0.55})`; ctx.fillRect(0, 0, w, h); }
    this.drawHud(world, view);
    if (view === 'routes') this.drawRouteAtlas(world);
    if (world.finished) this.drawFinish(world);
  }
  drawSun(world, pal) {
    const { ctx, w, h } = this;
    const x = w * world.sky.sun, y = h * 0.16;
    const g = ctx.createRadialGradient(x, y, 8, x, y, 190);
    g.addColorStop(0, 'rgba(255,246,180,0.95)'); g.addColorStop(0.25, 'rgba(255,214,90,0.55)'); g.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 200, y - 200, 400, 400);
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y, 42, 0, TAU); ctx.fill();
    ctx.strokeStyle = pal[2]; ctx.lineWidth = 5; ctx.stroke();
  }
  cloud(x, y, s, alpha) {
    const { ctx } = this; ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#ffffff';
    for (const [dx, dy, r] of [[0, 0, 34], [-36, 8, 24], [38, 9, 27], [4, -16, 26]]) {
      ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.35, r * s * 0.62, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  drawClouds(world, depth, alpha) {
    for (let i = 0; i < 11; i++) {
      const speed = depth * (6 + i * 2);
      const x = ((i * 317 + world.time * speed * 4 - world.heading * 3) % (this.w + 360)) - 180;
      const y = 46 + (i * 83) % Math.max(120, this.h * 0.42);
      this.cloud(x, y, (0.55 + (i % 4) * 0.22) * depth + 0.3, alpha);
    }
  }
  ridge(baseY, amp, color, phase, world) {
    const { ctx, w } = this; ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-20, this.h + 20);
    for (let x = -20; x <= w + 20; x += 26) {
      const t = x / w * 6 + phase + world.distance * 2 + world.heading * 0.012;
      ctx.lineTo(x, baseY - Math.abs(Math.sin(t)) * amp - Math.sin(t * 2.7) * amp * 0.28);
    }
    ctx.lineTo(w + 20, this.h + 20); ctx.closePath(); ctx.fill();
  }
  drawTerrain(world, pal) {
    const horizon = this.h * (0.62 - clamp(world.altitude / 1500, 0, 1) * 0.1);
    this.ridge(horizon + 26, 92, '#8fd0a8', 1.2, world);
    this.ridge(horizon + 86, 76, pal[3], 3.6, world);
    // river ribbon + patchwork fields in the near ground
    const { ctx, w, h } = this;
    ctx.save(); ctx.beginPath(); ctx.rect(0, horizon + 70, w, h); ctx.clip();
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = ['#b7e4a8', '#ffe29a', '#95d5b2', '#ffd6a5'][i % 4];
      const fx = (i * 173 - world.distance * 900) % (w + 240) - 120;
      ctx.fillRect(fx, horizon + 96 + (i % 5) * 44, 150, 38);
    }
    ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.beginPath();
    for (let x = -30; x <= w + 30; x += 40) {
      const y = horizon + 150 + Math.sin(x / 210 + world.distance * 3) * 34;
      x === -30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.restore();
    // little houses and trees, recognisable terrain at a glance
    for (let i = 0; i < 14; i++) {
      const x = (i * 211 - world.distance * 1400) % (w + 160) - 80;
      const y = horizon + 128 + (i % 4) * 42;
      ctx.fillStyle = '#fff8e7'; ctx.fillRect(x, y, 30, 20);
      ctx.fillStyle = '#e76f51'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 15, y - 15); ctx.lineTo(x + 34, y); ctx.fill();
      ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.arc(x + 52, y + 4, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7f5539'; ctx.fillRect(x + 49, y + 12, 6, 14);
    }
  }
  drawRunway(world) {
    const { ctx, w, h } = this;
    const cx = w / 2 - world.vx * w * 0.12, top = h * 0.7, bottom = h + 30;
    ctx.fillStyle = '#5a6573';
    ctx.beginPath(); ctx.moveTo(cx - 26, top); ctx.lineTo(cx + 26, top);
    ctx.lineTo(cx + w * 0.17, bottom); ctx.lineTo(cx - w * 0.17, bottom); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.setLineDash([26, 22]);
    ctx.beginPath(); ctx.moveTo(cx, top + 8); ctx.lineTo(cx, bottom); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px Verdana, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('RUNWAY · land slow & level', cx + 150, top + 26);
  }
  drawEntity(world, e) {
    if (e.done && e.kind !== 'thermal') return;
    const p = this.project(world, e); if (p.x < -220 || p.x > this.w + 220) return;
    const s = p.scale;
    if (e.kind === 'ring') this.drawRing(p, e, world);
    else if (e.kind === 'kite') this.drawKite(p.x, p.y + Math.sin(world.time * 2.4 + e.seed) * 12 * s, 72 * s, e.design, world.time + e.seed);
    else if (e.kind === 'thermal') this.drawThermal(p, e, world);
    else this.drawBird(p, e, world);
  }
  drawRing(p, e, world) {
    const { ctx } = this; const r = 275 * p.scale * e.radius;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.strokeStyle = 'rgba(255,150,40,0.35)'; ctx.lineWidth = 22 * p.scale + 4;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ff9f1c'; ctx.lineWidth = 10 * p.scale + 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#fff3b0'; ctx.setLineDash([14, 12]); ctx.lineDashOffset = -world.time * 60;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + world.time;
      ctx.fillStyle = i % 2 ? '#ff5964' : '#ffd23f';
      ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 6 * p.scale + 2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  drawKite(x, y, size, design, t) {
    const { ctx } = this; if (!design) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.8) * 0.22);
    const c1 = `hsl(${design.hue} 95% 60%)`, c2 = `hsl(${(design.hue + 55) % 360} 95% 66%)`;
    ctx.fillStyle = c1; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.beginPath();
    if (design.shape === 'box') ctx.rect(-size * 0.42, -size * 0.55, size * 0.84, size * 1.1);
    else if (design.shape === 'moon') ctx.arc(0, 0, size * 0.42, Math.PI * 0.3, Math.PI * 1.7);
    else { ctx.moveTo(0, -size * 0.75); ctx.lineTo(size * 0.62, 0); ctx.lineTo(0, size * 0.85); ctx.lineTo(-size * 0.62, 0); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = c2; ctx.beginPath();
    ctx.moveTo(0, -size * 0.75); ctx.lineTo(size * 0.62, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(18,49,74,0.75)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(0, size * 0.8);
    for (let i = 1; i <= 5; i++) ctx.lineTo(Math.sin(t * 3 + i) * size * 0.16, size * 0.8 + i * size * 0.24);
    ctx.stroke();
    for (let i = 1; i <= 4; i++) {
      ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff5964';
      ctx.beginPath(); ctx.arc(Math.sin(t * 3 + i) * size * 0.16, size * 0.8 + i * size * 0.24, size * 0.09, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  drawThermal(p, e, world) {
    const { ctx } = this;
    ctx.save(); ctx.translate(p.x, p.y);
    for (let i = 0; i < 5; i++) {
      const yy = 130 * p.scale - ((world.time * 90 + i * 62 + e.seed * 40) % 300) * p.scale;
      const rr = (26 + i * 13) * p.scale;
      ctx.strokeStyle = `rgba(255,255,255,${0.75 - i * 0.1})`; ctx.lineWidth = 5 * p.scale + 1.5;
      ctx.beginPath(); ctx.ellipse(Math.sin(world.time * 2 + i) * 14 * p.scale, yy, rr, rr * 0.34, 0, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = '#0b6e8c'; ctx.font = `bold ${Math.max(11, 20 * p.scale)}px Verdana, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText('THERMAL ↑', 0, -150 * p.scale);
    ctx.restore();
  }
  drawBird(p, e, world) {
    const { ctx } = this; const flap = Math.sin(world.time * 9 + e.seed) * 16 * p.scale;
    ctx.strokeStyle = INK; ctx.lineWidth = 4 * p.scale + 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x - 34 * p.scale, p.y - flap);
    ctx.quadraticCurveTo(p.x, p.y + 10 * p.scale, p.x + 34 * p.scale, p.y - flap); ctx.stroke();
  }
  drawStormBoss(world) {
    const { ctx, w } = this;
    const x = w * 0.73 + Math.sin(world.time * 0.9) * 30, y = this.h * 0.37;
    const s = clamp(760 / Math.max(420, world.bossZ), 0.55, 1.12);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = `hsl(${world.boss.hue} 38% 34%)`;
    for (const [dx, dy, r] of [[0, 0, 86], [-78, 18, 58], [80, 16, 62], [-28, -44, 62], [42, -38, 56]]) {
      ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.3, r * 0.72, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffd23f';
    for (const dx of [-34, 34]) { ctx.beginPath(); ctx.arc(dx, -8, 13, 0, TAU); ctx.fill(); }
    ctx.fillStyle = INK;
    for (const dx of [-34, 34]) { ctx.beginPath(); ctx.arc(dx - world.roll * 6, -8, 6, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath();
    ctx.moveTo(-44, 38); ctx.lineTo(-18, 24); ctx.lineTo(4, 40); ctx.lineTo(28, 24); ctx.lineTo(48, 38); ctx.stroke();
    ctx.fillStyle = '#ffe45e'; ctx.beginPath();
    ctx.moveTo(6, 62); ctx.lineTo(-18, 128); ctx.lineTo(4, 124); ctx.lineTo(-12, 178); ctx.lineTo(30, 104); ctx.lineTo(8, 108); ctx.lineTo(30, 62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px Verdana, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,25,80,0.85)';
    ctx.strokeText(`⛈ ${world.boss.name} · fury ${world.boss.fury}`, 0, -82);
    ctx.fillText(`⛈ ${world.boss.name} · fury ${world.boss.fury}`, 0, -82);
    ctx.restore();
  }
  drawTrail(world) {
    const { ctx, w, h } = this;
    world.trail.forEach((t, i) => {
      if (i % 2) return;
      const a = 1 - i / world.trail.length;
      ctx.fillStyle = `rgba(255,255,255,${a * 0.55})`;
      ctx.beginPath(); ctx.ellipse(w / 2 - t.roll * 30 - i * 3, h * 0.66 + i * 5, 26 * a + 4, 9 * a + 2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,89,100,${a * 0.5})`;
      ctx.beginPath(); ctx.arc(w / 2 - 118 - i * 4, h * 0.64 + i * 5, 5 * a + 1, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2 + 118 - i * 4, h * 0.64 + i * 5, 5 * a + 1, 0, TAU); ctx.fill();
    });
  }
  drawGlider(world) {
    const { ctx, w, h } = this;
    const x = w / 2, y = h * 0.63 - world.pitch * 26;
    ctx.save(); ctx.translate(x, y); ctx.rotate(world.roll * 0.42);
    const wing = 178 + Math.abs(world.roll) * 18;
    // coral wings with cream stripes — built, not a triangle
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ff5964'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(side * wing, 26 + world.roll * side * 16);
      ctx.lineTo(side * (wing - 34), 48); ctx.lineTo(0, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3d6'; ctx.beginPath();
      ctx.moveTo(side * 58, 6); ctx.lineTo(side * 112, 18); ctx.lineTo(side * 104, 34); ctx.lineTo(side * 52, 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(side * (wing - 8), 30, 9, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // fuselage, canopy, tail, pilot scarf
    ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 8, 30, 66, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#35a7ff'; ctx.beginPath(); ctx.ellipse(0, -22, 20, 30, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-7, -34, 7, 14, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.arc(0, -16, 11, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ff5964'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(6, -6); ctx.quadraticCurveTo(38 + Math.sin(world.time * 7) * 8, 12, 58, 4 + Math.cos(world.time * 6) * 9); ctx.stroke();
    ctx.fillStyle = '#35a7ff'; ctx.beginPath();
    ctx.moveTo(0, 58); ctx.lineTo(-52, 92); ctx.lineTo(-14, 92); ctx.lineTo(0, 74);
    ctx.lineTo(14, 92); ctx.lineTo(52, 92); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  drawKiteTrain(world) {
    const { ctx, w, h } = this;
    const gx = w / 2, gy = h * 0.6;
    world.caught.slice(-12).forEach((design, i) => {
      const t = world.time * 1.6 + i * 0.85;
      const x = gx + Math.sin(t) * (86 + i * 30) - world.roll * (40 + i * 16);
      const y = gy - 92 - i * 27 + Math.cos(t * 1.3) * 16;
      ctx.strokeStyle = 'rgba(18,49,74,0.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(gx, gy - 30);
      ctx.quadraticCurveTo((gx + x) / 2, (gy + y) / 2 + 26, x, y + 22); ctx.stroke();
      this.drawKite(x, y, 33 - i * 1.1, design, t);
    });
  }
  drawParticles(world) {
    const { ctx, w, h } = this;
    for (const p of world.particles) {
      ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(w / 2 + p.x * w * 0.5, h * 0.55 + p.y * h * 0.45, p.size, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    world.popups.forEach((p, i) => {
      ctx.save(); ctx.globalAlpha = 1 - p.t / 1.6;
      ctx.font = '900 30px Verdana, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 6; ctx.strokeStyle = INK;
      const y = h * 0.34 - p.t * 44 + i * 36;
      ctx.strokeText(p.text, w / 2, y); ctx.fillStyle = p.color; ctx.fillText(p.text, w / 2, y);
      ctx.restore();
    });
  }
  pill(x, y, w, h, fill = 'rgba(255,255,255,0.88)') {
    const { ctx } = this; ctx.fillStyle = fill; ctx.strokeStyle = 'rgba(18,49,74,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  }
  bar(x, y, w, frac, color, label) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(18,49,74,0.16)'; ctx.beginPath(); ctx.roundRect(x, y, w, 13, 7); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * clamp(frac, 0, 1)), 13, 7); ctx.fill();
    ctx.fillStyle = INK; ctx.font = 'bold 12px Verdana, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(label, x, y - 5);
  }
  drawHud(world, view) {
    const { ctx, w, h } = this;
    // title + route, top-left
    this.pill(16, 14, 430, 92);
    ctx.fillStyle = '#e63950'; ctx.font = '900 34px Verdana, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('GUST & GLIDE', 32, 52);
    ctx.fillStyle = INK; ctx.font = 'bold 14.5px Verdana, sans-serif';
    ctx.fillText(`Route ${world.routeIndex + 1}/144 · ${world.route.name}`, 32, 76);
    ctx.font = '13px Verdana, sans-serif'; ctx.fillStyle = '#40617d';
    ctx.fillText(`every thermal is a stranger's lost kite — catch it, fly higher`, 32, 96);
    // instruments, top-right: altitude / speed / heading big and lit
    this.pill(w - 452, 14, 436, 92, 'rgba(18,49,74,0.88)');
    const gauges = [[`ALT`, `${Math.round(world.altitude)} m`], ['SPD', `${Math.round(world.speed)} km/h`], ['HDG', `${String(Math.round(world.heading)).padStart(3, '0')}°`]];
    gauges.forEach(([label, value], i) => {
      const x = w - 424 + i * 146;
      ctx.fillStyle = '#8fe3ff'; ctx.font = 'bold 13px Verdana, sans-serif'; ctx.fillText(label, x, 42);
      ctx.fillStyle = '#ffffff'; ctx.font = '900 31px Verdana, sans-serif'; ctx.fillText(value, x, 80);
    });
    // compass tape
    this.pill(w / 2 - 198, 14, 396, 58, 'rgba(255,255,255,0.72)');
    ctx.fillStyle = INK; ctx.font = 'bold 13px Verdana, sans-serif'; ctx.textAlign = 'center';
    const dirs = ['N','NE','E','SE','S','SW','W','NW'];
    for (let i = -4; i <= 4; i++) {
      const deg = Math.round((world.heading + i * 15 + 360) % 360);
      const label = deg % 45 === 0 ? dirs[(deg / 45) % 8] : `${deg}`;
      ctx.fillText(label, w / 2 + i * 44, 34);
      ctx.fillRect(w / 2 + i * 44 - 1, 40, 2, i === 0 ? 14 : 8);
    }
    ctx.fillStyle = '#e63950'; ctx.beginPath();
    ctx.moveTo(w / 2 - 8, 58); ctx.lineTo(w / 2 + 8, 58); ctx.lineTo(w / 2, 70); ctx.fill();
    // left progress panel: the content counts, live
    this.pill(16, 120, 252, 212);
    ctx.fillStyle = INK; ctx.font = '900 15px Verdana, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('FLIGHT LOG', 32, 146);
    this.bar(32, 172, 218, world.ringsHit / world.route.rings, '#ff9f1c', `◉ Rings ${world.ringsHit}/${world.route.rings}`);
    this.bar(32, 208, 218, world.caught.length / world.route.kites, '#ff5964', `🪁 Kites ${world.caught.length}/${world.route.kites} · pull ${world.pull.toFixed(1)}`);
    this.bar(32, 244, 218, world.energy / 100, '#35a7ff', `⚡ Energy ${Math.round(world.energy)}`);
    this.bar(32, 280, 218, world.hull / 100, world.hull > 40 ? '#2ec4b6' : '#e63950', `♥ Hull ${Math.round(world.hull)}`);
    ctx.font = 'bold 12.5px Verdana, sans-serif'; ctx.fillStyle = '#40617d';
    ctx.fillText(`144 routes · 16 skies · 120 kites`, 32, 312);
    ctx.fillText(`36 winds · 24 storm bosses · daily seed`, 32, 329 - 7);
    // right mission card
    this.pill(w - 300, 120, 284, 118);
    ctx.fillStyle = INK; ctx.font = '900 15px Verdana, sans-serif';
    ctx.fillText(`★ SCORE ${world.score}`, w - 282, 148);
    ctx.font = 'bold 13.5px Verdana, sans-serif'; ctx.fillStyle = '#40617d';
    ctx.fillText(`Sky: ${world.sky.name}`, w - 282, 172);
    ctx.fillText(`Wind: ${world.wind.name}`, w - 282, 192);
    ctx.fillText(`Boss: ${world.boss.name} (fury ${world.boss.fury})`, w - 282, 212);
    ctx.fillText(`Distance ${world.distance.toFixed(1)} / ${world.route.distanceKm} km`, w - 282, 232);
    // message banner + controls
    if (world.messageT > 0) {
      ctx.font = '900 25px Verdana, sans-serif'; ctx.textAlign = 'center';
      const tw = ctx.measureText(world.message).width + 44;
      this.pill(w / 2 - tw / 2, h - 112, tw, 46, 'rgba(255,243,176,0.94)');
      ctx.fillStyle = INK; ctx.fillText(world.message, w / 2, h - 80);
    }
    this.pill(w / 2 - 380, h - 54, 760, 40, 'rgba(18,49,74,0.82)');
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px Verdana, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(view === 'attract'
      ? '▶ AUTO-DEMO flying — press any key / click to take the stick · ←→↑↓ or mouse · SPACE boost'
      : '←→ bank · ↑ climb · ↓ dive · SPACE boost · B brake · M route atlas · R new route · land slow on the runway',
      w / 2, h - 28);
    // artificial horizon, bottom-right instrument
    const hx = w - 92, hy = h - 118;
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, 52, 0, TAU); ctx.clip();
    ctx.translate(hx, hy); ctx.rotate(-world.roll * 0.6);
    ctx.fillStyle = '#4cc9f0'; ctx.fillRect(-60, -60 + world.pitch * 26, 120, 62);
    ctx.fillStyle = '#c98a4b'; ctx.fillRect(-60, 2 + world.pitch * 26, 120, 60);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-60, 2 + world.pitch * 26); ctx.lineTo(60, 2 + world.pitch * 26); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(hx, hy, 52, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.beginPath();
    ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 8); ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy); ctx.stroke();
  }
  drawRouteAtlas(world) {
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(10,32,52,0.55)'; ctx.fillRect(0, 0, w, h);
    const pw = Math.min(1060, w - 60), ph = Math.min(620, h - 70);
    const x0 = (w - pw) / 2, y0 = (h - ph) / 2;
    this.pill(x0, y0, pw, ph, 'rgba(255,252,240,0.97)');
    ctx.fillStyle = '#e63950'; ctx.font = '900 25px Verdana, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('ROUTE ATLAS — 144 routes · 16 skies · 120 kites · 36 winds · 24 storm bosses', x0 + 26, y0 + 46);
    ctx.fillStyle = INK; ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(`Now flying Route ${world.routeIndex + 1}: ${world.route.name} · ${world.route.rings} rings · ${world.route.kites} kites · boss ${world.boss.name} · wind ${world.wind.name} · daily seed`, x0 + 26, y0 + 74);
    const cols = 16, rows = 9, cw = (pw - 52) / cols, ch = (ph - 150) / rows;
    for (const route of world.catalog.routes) {
      const cx = x0 + 26 + (route.id % cols) * cw, cy = y0 + 92 + Math.floor(route.id / cols) * ch;
      const pal = world.catalog.skies[route.sky].palette;
      ctx.fillStyle = pal[0]; ctx.strokeStyle = route.id === world.routeIndex ? '#e63950' : 'rgba(18,49,74,0.25)';
      ctx.lineWidth = route.id === world.routeIndex ? 4 : 1.5;
      ctx.beginPath(); ctx.roundRect(cx + 2, cy + 2, cw - 4, ch - 4, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal[2]; ctx.beginPath(); ctx.arc(cx + cw - 13, cy + 13, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = INK; ctx.font = '900 13px Verdana, sans-serif'; ctx.fillText(`${route.id + 1}`, cx + 7, cy + 19);
      ctx.font = '10px Verdana, sans-serif'; ctx.fillText(route.kind.split(' ')[0], cx + 7, cy + ch - 8);
    }
    ctx.fillStyle = '#40617d'; ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('Each tile is a real route: its own sky, wind, boss, rings and kite quota. Press M to return to the cockpit.', x0 + 26, y0 + ph - 22);
  }
  drawFinish(world) {
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(10,32,52,0.45)'; ctx.fillRect(0, 0, w, h);
    this.pill(w / 2 - 320, h / 2 - 130, 640, 260, 'rgba(255,252,240,0.97)');
    ctx.textAlign = 'center'; ctx.fillStyle = '#e63950'; ctx.font = '900 40px Verdana, sans-serif';
    ctx.fillText(world.landed ? '✈ LANDED!' : world.hull <= 0 ? 'GLIDER DOWN' : '★ ROUTE COMPLETE!', w / 2, h / 2 - 62);
    ctx.fillStyle = INK; ctx.font = 'bold 21px Verdana, sans-serif';
    ctx.fillText(`Score ${world.score} · Rings ${world.ringsHit}/${world.route.rings} · Kites ${world.caught.length} · Thermals ${world.thermalsRidden}`, w / 2, h / 2 - 14);
    ctx.font = '17px Verdana, sans-serif'; ctx.fillStyle = '#40617d';
    ctx.fillText(`${world.route.name} · ${world.distance.toFixed(1)} km · hull ${Math.max(0, Math.round(world.hull))}`, w / 2, h / 2 + 24);
    ctx.font = '900 20px Verdana, sans-serif'; ctx.fillStyle = INK;
    ctx.fillText('Press R for the next of 144 routes', w / 2, h / 2 + 78);
  }
}
export { COUNTS };
