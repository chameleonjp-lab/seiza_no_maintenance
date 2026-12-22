// 片手操作: どこでもドラッグで移動、短くタップでジャンプ。キーボードも同時に使える。
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
const RADIUS = 46; // この距離(画面上のpx)で全速

export class Input {
  constructor(el, stick) {
    this.el = el; this.stick = stick; this.knob = stick.firstElementChild;
    this.keys = new Set(); this.id = null; this.x = 0; this.y = 0; this.jump = false; this.keepT = 0; this.lastX = this.lastY = 0; this.lastT = -1e9; this.active = false; this.enabled = false;
    this.used = { move: false, jump: false };
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => this.up(e, n));
    addEventListener('keydown', (e) => {
      const k = KEYS[e.code];
      if (!this.enabled) return;
      if (k) { this.keys.add(k); this.used.move = true; e.preventDefault(); }
      if (e.code === 'Space') { if (!e.repeat) this.doJump(); e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.keys.delete(k); });
    addEventListener('blur', () => this.reset());
  }
  doJump() { this.jump = true; this.used.jump = true; }
  down(e) {
    if (!this.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    if (this.id !== null) { this.doJump(); return; } // 2本目の指でもジャンプ
    this.id = e.pointerId; this.sx = this.cx = e.clientX; this.sy = this.cy = e.clientY; this.t0 = performance.now(); this.far = 0; this.active = false;
    try { this.el.setPointerCapture(e.pointerId); } catch { /* 取得できなくても遊べる */ }
  }
  move(e) {
    if (e.pointerId !== this.id) return;
    this.cx = e.clientX; this.cy = e.clientY;
    let dx = this.cx - this.sx, dy = this.cy - this.sy;
    const d = Math.hypot(dx, dy);
    this.far = Math.max(this.far, d);
    if (!this.active && d < 9) return;
    this.active = true; this.used.move = true;
    // 指が離れすぎたら基準点がついてくる。切り返しがすぐ効く。
    if (d > RADIUS * 1.35) { const k = (d - RADIUS * 1.35) / d; this.sx += dx * k; this.sy += dy * k; dx *= 1 - k; dy *= 1 - k; }
    const m = Math.min(1, Math.hypot(dx, dy) / RADIUS), l = Math.hypot(dx, dy) || 1;
    const s = m < 0.16 ? 0 : Math.min(1, (m - 0.16) / 0.6);
    this.x = (dx / l) * s; this.y = (dy / l) * s;
    this.stick.style.transform = `translate(${this.sx}px,${this.sy}px)`; this.stick.classList.add('on');
    this.knob.style.transform = `translate(${(dx / l) * m * RADIUS}px,${(dy / l) * m * RADIUS}px)`;
  }
  up(e, type) {
    if (e.pointerId !== this.id) return;
    const now = performance.now(), dragged = this.active;
    this.id = null; this.active = false; this.stick.classList.remove('on');
    if (dragged) { this.lastX = this.x; this.lastY = this.y; this.lastT = now; this.keepT = 0.05; }
    if (type === 'pointerup' && !(dragged && e.pointerType === 'mouse') && now - this.t0 < 260 && this.far < 14) {
      this.doJump();
      // 走っていた指を離してすぐタップしたら、同じ向きへ跳ぶ
      if (now - this.lastT < 480) { this.x = this.lastX; this.y = this.lastY; this.keepT = 0.42; }
    }
  }
  reset() { this.keys.clear(); this.id = null; this.x = this.y = 0; this.jump = this.active = false; this.keepT = 0; this.lastT = -1e9; this.stick.classList.remove('on'); }
  read(dt) {
    if (this.id === null || !this.active) { this.keepT -= dt; if (this.keepT <= 0) { this.x = 0; this.y = 0; } }
    let x = this.x, y = this.y;
    const kx = (this.keys.has('r') ? 1 : 0) - (this.keys.has('l') ? 1 : 0), ky = (this.keys.has('d') ? 1 : 0) - (this.keys.has('u') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    const jump = this.jump; this.jump = false;
    return { x, y, jump };
  }
}
