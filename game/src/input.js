// Keyboard, mouse and touch all steer the same glider. Any input ends attract mode.
export class PilotInput {
  constructor(canvas, onFirstTouch) {
    this.keys = new Set(); this.mouseX = null; this.mouseY = null; this.touched = false;
    this.onFirstTouch = onFirstTouch;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase()); this.wake();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => { this.mouseX = e.clientX / innerWidth; this.mouseY = e.clientY / innerHeight; });
    canvas.addEventListener('pointerdown', (e) => { this.mouseX = e.clientX / innerWidth; this.mouseY = e.clientY / innerHeight; this.keys.add(' '); this.wake(); });
    canvas.addEventListener('pointerup', () => this.keys.delete(' '));
  }
  wake() { if (!this.touched) { this.touched = true; this.onFirstTouch(); } }
  axis() {
    let x = 0, y = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) x -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) x += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) y -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) y += 1;
    if (x === 0 && this.mouseX !== null && this.touched) x = (this.mouseX - 0.5) * 2.2;
    if (y === 0 && this.mouseY !== null && this.touched) y = (this.mouseY - 0.45) * 2.0;
    return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)),
      boost: this.keys.has(' ') || this.keys.has('shift'),
      brake: this.keys.has('b') || this.keys.has('control') };
  }
  pressed(key) { return this.keys.has(key); }
}
