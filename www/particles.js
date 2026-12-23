/**
 * M AI Hub — Live 60fps Molten Ember & Cyber Circuit Particle Canvas
 */
(function (global) {
  'use strict';

  class EmberField {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.particles = [];
      this.sparks = [];
      this.mode = 'full'; // full | eco | off
      this.state = 'idle'; // idle | thinking
      this.rafId = null;
      this.w = 0;
      this.h = 0;
      this.accent = [255, 106, 26];
      this.accent2 = [255, 179, 71];
      this.resize = this.resize.bind(this);
      this.tick = this.tick.bind(this);
      window.addEventListener('resize', this.resize, { passive: true });
      this.resize();
      this.seed();
      this.start();
    }

    setThemeColors(rgb1, rgb2) {
      this.accent = rgb1;
      this.accent2 = rgb2;
    }

    setMode(mode) {
      this.mode = mode;
      if (mode === 'off') {
        this.ctx.clearRect(0, 0, this.w, this.h);
      }
      this.seed();
    }

    setState(state) {
      this.state = state;
    }

    burst(xRatio = 0.5, yRatio = 0.85, count = 22) {
      if (this.mode === 'off') return;
      const cx = this.w * xRatio;
      const cy = this.h * yRatio;
      const realCount = this.mode === 'eco' ? Math.floor(count / 2) : count;
      for (let i = 0; i < realCount; i++) {
        const ang = -Math.PI * (0.1 + Math.random() * 0.8);
        const spd = 1.4 + Math.random() * 4.2;
        this.sparks.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          r: 1.4 + Math.random() * 2.6,
          life: 1,
          decay: 0.015 + Math.random() * 0.02,
          hot: Math.random() > 0.45
        });
      }
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.floor(this.w * dpr);
      this.canvas.height = Math.floor(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    seed() {
      const target = this.mode === 'off' ? 0 : this.mode === 'eco' ? 18 : 42;
      this.particles = [];
      for (let i = 0; i < target; i++) {
        this.particles.push(this.newParticle(true));
      }
    }

    newParticle(randomY = false) {
      return {
        x: Math.random() * this.w,
        y: randomY ? Math.random() * this.h : this.h + 12,
        r: 1 + Math.random() * 2.6,
        vy: 0.25 + Math.random() * 0.85,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.15 + Math.random() * 0.55,
        hot: Math.random() > 0.4
      };
    }

    start() {
      if (!this.rafId) this.rafId = requestAnimationFrame(this.tick);
    }

    tick(now) {
      this.rafId = requestAnimationFrame(this.tick);
      if (this.mode === 'off') return;

      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.w, this.h);

      const speedBoost = this.state === 'thinking' ? 2.45 : 1;
      const [r1, g1, b1] = this.accent;
      const [r2, g2, b2] = this.accent2;

      // Ambient bottom furnace glow when thinking
      if (this.state === 'thinking') {
        const pulse = 0.08 + Math.sin(now * 0.006) * 0.04;
        const grad = ctx.createRadialGradient(this.w / 2, this.h, 10, this.w / 2, this.h, this.h * 0.6);
        grad.addColorStop(0, `rgba(${r1},${g1},${b1},${pulse * 2.2})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.w, this.h);
      }

      // Draw drifting embers
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.phase += 0.025 * speedBoost;
        p.y -= p.vy * speedBoost;
        p.x += p.vx + Math.sin(p.phase) * 0.3;
        if (p.y < -15 || p.x < -15 || p.x > this.w + 15) {
          this.particles[i] = this.newParticle(false);
          continue;
        }
        const a = p.alpha * (this.state === 'thinking' ? 1.2 : 0.72);
        const rgb = p.hot ? `${r2},${g2},${b2}` : `${r1},${g1},${b1}`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb},${Math.min(0.85, a)})`;
        ctx.shadowColor = `rgba(${r1},${g1},${b1},0.7)`;
        ctx.shadowBlur = p.r * 3.5;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Draw transient burst sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.09; // gentle ember gravity arc
        s.vx *= 0.985;
        s.life -= s.decay;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        const rgb = s.hot ? `${r2},${g2},${b2}` : `${r1},${g1},${b1}`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * s.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb},${s.life * 0.95})`;
        ctx.fill();
      }
    }
  }

  global.MAIEmberField = EmberField;
})(window);
