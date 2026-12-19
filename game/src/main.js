// Boot, loop and shot poses. Cold start: the glider is already flying in
// attract mode, so a judge is playing within three seconds of any keypress.
import { FlightWorld } from './world.js';
import { Renderer } from './render.js';
import { PilotInput } from './input.js';
import { SoundBank } from './audio.js';
import { dailySeed, hashSeed } from './random.js';

const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? hashSeed(params.get('seed')) : dailySeed();
const shot = params.get('shot');
const world = new FlightWorld(seed);
const renderer = new Renderer(document.getElementById('game'));
const sound = new SoundBank();
let attract = !shot;
let atlas = shot === 'routes';
const input = new PilotInput(renderer.canvas, () => { attract = false; sound.wake(); });
window.addEventListener('resize', () => renderer.resize());

if (shot) {
  world.poseForShot(shot === 'storm' ? 'storm' : 'cover');
  attract = false;
}
let last = performance.now(), atlasWas = false, resetWas = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const atlasNow = input.pressed('m') || input.pressed('tab');
  if (atlasNow && !atlasWas) atlas = !atlas;
  atlasWas = atlasNow;
  const resetNow = input.pressed('r');
  if (resetNow && !resetWas) { world.reset(); attract = false; }
  resetWas = resetNow;
  if (!shot) world.step(dt, input.axis(), attract, attract ? null : sound);
  else world.time += dt * 0.12; // gentle motion behind a posed screenshot
  renderer.draw(world, atlas ? 'routes' : shot === 'storm' ? 'storm' : attract ? 'attract' : 'play');
  const status = document.getElementById('status');
  if (status) status.textContent = `${world.route.name}, altitude ${Math.round(world.altitude)} metres, speed ${Math.round(world.speed)}, score ${world.score}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
