import type { Throwable } from '../store/throwables';

/**
 * Canvas tabanlı basit parçacık fiziği: yerçekimi, sürtünme, sekme ve
 * istakaya yapışma. Yapışan parçalar bir süre kalıp solar.
 */

type Shape =
  | 'blob'
  | 'chunk'
  | 'wedge'
  | 'rind'
  | 'seed'
  | 'shell'
  | 'crust'
  | 'confetti'
  | 'petal'
  | 'emoji'
  | 'ring'
  | 'dust'
  | 'spark'
  | 'heart';

interface Particle {
  shape: Shape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  color2?: string;
  gravity: number;
  drag: number;
  /** ms; Infinity = yapışana / ekrandan çıkana kadar */
  life: number;
  age: number;
  /** Yapışma zemini (istaka yüzeyi) */
  floorY: number;
  minX: number;
  maxX: number;
  bounce: number;
  sticky: boolean;
  stuck: boolean;
  stuckAt: number;
  /** Yapıştıktan sonra kalma süresi */
  hold: number;
  drip: number;
  dripMax: number;
  flutter: number;
  phase: number;
  emoji?: string;
  poly?: number[];
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function jaggedPoly(n: number, irregular = 0.45): number[] {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
    const r = 1 - Math.random() * irregular;
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return pts;
}

const CONFETTI = ['#ffd54a', '#ff5c8a', '#4fc3f7', '#7ee081', '#b388ff', '#ff9f43', '#ffffff'];

export class SplatEngine {
  private ctx: CanvasRenderingContext2D;
  private parts: Particle[] = [];
  private raf = 0;
  private last = 0;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * this.dpr);
    this.canvas.height = Math.round(window.innerHeight * this.dpr);
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.parts = [];
  }

  private base(
    shape: Shape,
    x: number,
    y: number,
    rack: Rect | null,
    over: Partial<Particle> = {},
  ): Particle {
    const floorY = rack
      ? rack.top + rack.height * rand(0.12, 0.88)
      : y + rand(60, 110);
    return {
      shape,
      x,
      y,
      vx: 0,
      vy: 0,
      rot: rand(0, Math.PI * 2),
      vr: rand(-0.012, 0.012),
      size: 6,
      color: '#fff',
      gravity: 0.0019,
      drag: 0.998,
      life: Infinity,
      age: 0,
      floorY,
      minX: rack ? rack.left + 4 : x - 90,
      maxX: rack ? rack.left + rack.width - 4 : x + 90,
      bounce: 0,
      sticky: true,
      stuck: false,
      stuckAt: 0,
      hold: rand(3800, 5200),
      drip: 0,
      dripMax: 0,
      flutter: 0,
      phase: rand(0, Math.PI * 2),
      ...over,
    };
  }

  /** Yüzde çarpma + istakaya dökülen parçalar */
  burst(item: Throwable, x: number, y: number, rack: Rect | null) {
    const add = (p: Particle) => this.parts.push(p);
    const spray = (speed: [number, number], up = 0.35) => {
      const a = rand(-Math.PI, 0) * (1 - up) + rand(-Math.PI, Math.PI) * up;
      const s = rand(speed[0], speed[1]);
      return { vx: Math.cos(a) * s, vy: Math.sin(a) * s };
    };

    // Çarpma halkası + kıvılcımlar
    add(this.base('ring', x, y, rack, { size: 8, life: 420, sticky: false, gravity: 0, color: '#fff' }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rand(-0.2, 0.2);
      const s = rand(0.35, 0.6);
      add(
        this.base('spark', x, y, rack, {
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: rand(180, 300),
          sticky: false,
          gravity: 0,
          size: rand(6, 11),
          color: item.kind === 'confetti' ? '#fff6b0' : '#ffffff',
        }),
      );
    }

    switch (item.id) {
      case 'domates': {
        for (let i = 0; i < 26; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.15, 0.55]), size: rand(3, 8), color: pick(['#d92b20', '#c41f16', '#e8432f']), dripMax: rand(6, 22) }));
        for (let i = 0; i < 6; i++)
          add(this.base('chunk', x, y, rack, { ...spray([0.2, 0.45]), size: rand(6, 10), color: '#c9261b', color2: '#f05a3f', vr: rand(-0.02, 0.02), poly: jaggedPoly(7), bounce: 0.25 }));
        for (let i = 0; i < 14; i++)
          add(this.base('seed', x, y, rack, { ...spray([0.15, 0.5]), size: rand(2, 3), color: '#f0dc78' }));
        break;
      }
      case 'yumurta': {
        for (let i = 0; i < 8; i++)
          add(this.base('shell', x, y, rack, { ...spray([0.2, 0.5], 0.6), size: rand(5, 9), color: '#f5eee0', color2: '#d8c9a8', poly: jaggedPoly(5, 0.6), bounce: 0.35, vr: rand(-0.03, 0.03) }));
        for (let i = 0; i < 10; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.12, 0.4]), size: rand(4, 8), color: '#f4b223', dripMax: rand(8, 20) }));
        for (let i = 0; i < 16; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.12, 0.45]), size: rand(3, 7), color: 'rgba(255,253,236,0.85)', dripMax: rand(10, 26) }));
        break;
      }
      case 'pasta': {
        for (let i = 0; i < 10; i++)
          add(this.base('crust', x, y, rack, { ...spray([0.2, 0.45]), size: rand(5, 9), color: '#d49a52', color2: '#a86d2c', poly: jaggedPoly(6), bounce: 0.2, vr: rand(-0.02, 0.02) }));
        for (let i = 0; i < 24; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.12, 0.45]), size: rand(4, 9), color: pick(['#fffaf0', '#fff3dc', '#ffe9ef']), dripMax: rand(5, 14) }));
        for (let i = 0; i < 4; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.2, 0.4]), size: rand(4, 5), color: '#c3102a', bounce: 0.3 }));
        break;
      }
      case 'karpuz': {
        for (let i = 0; i < 7; i++)
          add(this.base('wedge', x, y, rack, { ...spray([0.25, 0.6], 0.5), size: rand(10, 16), color: '#e8445a', color2: '#2f8f3a', vr: rand(-0.025, 0.025), bounce: 0.3 }));
        for (let i = 0; i < 4; i++)
          add(this.base('rind', x, y, rack, { ...spray([0.25, 0.55], 0.5), size: rand(9, 14), color: '#2f8f3a', vr: rand(-0.03, 0.03), bounce: 0.35 }));
        for (let i = 0; i < 30; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.15, 0.6]), size: rand(2.5, 6), color: pick(['#e8445a', '#f0606f', '#d6334b']), dripMax: rand(4, 16) }));
        for (let i = 0; i < 26; i++)
          add(this.base('seed', x, y, rack, { ...spray([0.15, 0.6]), size: rand(2, 3.2), color: '#1a1210' }));
        break;
      }
      case 'ayakkabi':
      case 'terlik': {
        add(
          this.base('emoji', x, y, rack, {
            emoji: item.emoji,
            size: 34,
            vx: rand(-0.12, 0.12) || 0.08,
            vy: -0.55,
            vr: rand(0.012, 0.02) * (Math.random() < 0.5 ? -1 : 1),
            bounce: 0.42,
            hold: 5200,
            floorY: rack ? rack.top + rack.height * 0.55 : y + 90,
            minX: rack ? rack.left + 14 : x - 90,
            maxX: rack ? rack.left + rack.width - 14 : x + 90,
          }),
        );
        for (let i = 0; i < 10; i++)
          add(this.base('dust', x, y + 8, rack, { vx: rand(-0.12, 0.12), vy: rand(-0.08, 0.02), size: rand(6, 12), life: rand(500, 800), sticky: false, gravity: 0, color: 'rgba(235,225,205,0.7)' }));
        break;
      }
      case 'cicek':
      case 'gul': {
        add(
          this.base('emoji', x, y, rack, {
            emoji: item.emoji,
            size: 32,
            vx: rand(-0.05, 0.05),
            vy: -0.25,
            gravity: 0.0008,
            vr: rand(-0.006, 0.006),
            bounce: 0.15,
            hold: 5400,
            floorY: rack ? rack.top + rack.height * 0.5 : y + 90,
          }),
        );
        for (let i = 0; i < 22; i++)
          add(this.base('petal', x, y, rack, { ...spray([0.08, 0.3], 0.8), size: rand(4, 7), color: pick([item.color, item.color, '#ffffff']), gravity: 0.0005, flutter: rand(0.04, 0.09), vr: rand(-0.01, 0.01) }));
        for (let i = 0; i < 6; i++)
          add(this.base('heart', x + rand(-20, 20), y, rack, { vx: rand(-0.04, 0.04), vy: rand(-0.12, -0.06), size: rand(9, 14), gravity: -0.00004, life: rand(1400, 2000), sticky: false, color: '#ff4d6d', flutter: 0.05 }));
        break;
      }
      case 'konfeti': {
        for (let i = 0; i < 90; i++) {
          const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
          const s = rand(0.25, 0.75);
          add(
            this.base('confetti', x, y, rack, {
              vx: Math.cos(a) * s,
              vy: Math.sin(a) * s,
              size: rand(5, 9),
              color: pick(CONFETTI),
              gravity: 0.0009,
              drag: 0.985,
              flutter: rand(0.05, 0.12),
              vr: rand(-0.03, 0.03),
            }),
          );
        }
        break;
      }
      default: {
        for (let i = 0; i < 20; i++)
          add(this.base('blob', x, y, rack, { ...spray([0.15, 0.5]), size: rand(3, 7), color: item.color }));
      }
    }

    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    const dt = Math.min(34, now - this.last);
    this.last = now;
    this.update(dt);
    this.draw();
    if (this.parts.length > 0) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.raf = 0;
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  };

  private update(dt: number) {
    const H = window.innerHeight;
    const keep: Particle[] = [];
    for (const p of this.parts) {
      p.age += dt;
      if (p.age > p.life) continue;

      if (p.stuck) {
        if (p.drip < p.dripMax) p.drip = Math.min(p.dripMax, p.drip + dt * 0.006);
        if (p.age - p.stuckAt > p.hold + 900) continue;
        keep.push(p);
        continue;
      }

      p.vy += p.gravity * dt;
      if (p.flutter) {
        p.vx += Math.sin(p.age * 0.006 + p.phase) * p.flutter * 0.02;
        if (p.vy > 0.12) p.vy = 0.12 + (p.vy - 0.12) * 0.9;
      }
      const drag = Math.pow(p.drag, dt / 16);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      if (p.shape === 'ring' || p.shape === 'dust') p.size += dt * (p.shape === 'ring' ? 0.16 : 0.03);

      if (
        p.sticky &&
        p.vy > 0 &&
        p.y >= p.floorY &&
        p.x >= p.minX &&
        p.x <= p.maxX
      ) {
        if (p.bounce > 0 && p.vy > 0.12) {
          p.y = p.floorY;
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.6;
          p.vr *= 0.5;
          if (p.shape === 'emoji') p.bounce *= 0.6;
        } else {
          p.y = p.floorY;
          p.stuck = true;
          p.stuckAt = p.age;
          p.vx = p.vy = 0;
          if (p.shape === 'blob') {
            p.poly = jaggedPoly(10, 0.35);
            p.rot = rand(-0.3, 0.3);
            // Yalnız bazı lekeler aşağı akar
            p.dripMax = Math.random() < 0.3 ? Math.min(p.dripMax, p.size * 2.2) : 0;
          }
          if (p.shape === 'emoji') p.rot = rand(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI * 0.1);
        }
      }

      if (p.y > H + 60) continue;
      keep.push(p);
    }
    this.parts = keep;
  }

  private alpha(p: Particle): number {
    if (p.stuck) {
      const t = p.age - p.stuckAt - p.hold;
      return t > 0 ? Math.max(0, 1 - t / 900) : 1;
    }
    if (p.life !== Infinity) return Math.max(0, 1 - p.age / p.life);
    return 1;
  }

  private draw() {
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Önce yapışmış izler (altta), sonra uçanlar
    for (const pass of [true, false]) {
      for (const p of this.parts) {
        if (p.stuck !== pass) continue;
        const a = this.alpha(p);
        if (a <= 0) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        this.drawParticle(p);
        ctx.restore();
      }
    }
  }

  private poly(pts: number[], s: number) {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i] * s;
      const y = pts[i + 1] * s;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  private drawParticle(p: Particle) {
    const { ctx } = this;
    switch (p.shape) {
      case 'blob': {
        if (p.stuck) {
          ctx.fillStyle = p.color;
          if (p.drip > 1) {
            const w = Math.max(1, p.size * 0.22);
            ctx.beginPath();
            ctx.moveTo(-w, 0);
            ctx.quadraticCurveTo(-w * 0.4, p.drip * 0.6, -w * 0.5, p.drip);
            ctx.arc(0, p.drip, w * 0.6, Math.PI, 0, true);
            ctx.quadraticCurveTo(w * 0.4, p.drip * 0.6, w, 0);
            ctx.fill();
          }
          ctx.save();
          ctx.rotate(p.rot);
          ctx.scale(1.5, 0.62);
          this.poly(p.poly ?? jaggedPoly(10, 0.35), p.size);
          ctx.fill();
          ctx.restore();
          ctx.beginPath();
          ctx.arc(p.size * 1.3, p.size * 0.2, p.size * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-p.size * 1.45, -p.size * 0.1, p.size * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.ellipse(-p.size * 0.5, -p.size * 0.2, p.size * 0.45, p.size * 0.16, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const speed = Math.hypot(p.vx, p.vy);
          const stretch = 1 + Math.min(1.6, speed * 2.4);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * stretch, p.size / Math.sqrt(stretch), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(p.size * 0.3, -p.size * 0.3, p.size * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'chunk':
      case 'crust':
      case 'shell': {
        ctx.rotate(p.rot);
        this.poly(p.poly ?? jaggedPoly(6), p.size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = p.color2 ?? 'rgba(0,0,0,0.2)';
        ctx.stroke();
        if (p.shape === 'chunk') {
          ctx.fillStyle = '#f0dc78';
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.ellipse((i - 1) * p.size * 0.35, p.size * 0.1, 1.2, 0.8, 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case 'wedge': {
        ctx.rotate(p.rot);
        const r = p.size;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, -0.55, 0.55);
        ctx.closePath();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.55, 0.55);
        ctx.lineWidth = r * 0.22;
        ctx.strokeStyle = p.color2 ?? '#2f8f3a';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.84, -0.5, 0.5);
        ctx.lineWidth = r * 0.08;
        ctx.strokeStyle = '#f4f1d0';
        ctx.stroke();
        ctx.fillStyle = '#1a1210';
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(r * 0.55, i * r * 0.16, 1.1, 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'rind': {
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0.2, Math.PI - 0.2);
        ctx.lineWidth = 3.4;
        ctx.strokeStyle = p.color;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, p.size - 2.4, 0.25, Math.PI - 0.25);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#f4f1d0';
        ctx.stroke();
        break;
      }
      case 'seed': {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'confetti': {
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.age * 0.012 + p.phase));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        break;
      }
      case 'petal': {
        ctx.rotate(p.rot);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.age * 0.008 + p.phase)));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.8, 0);
        ctx.lineTo(p.size * 0.8, 0);
        ctx.stroke();
        break;
      }
      case 'emoji': {
        ctx.rotate(p.rot);
        ctx.font = `${p.size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
        ctx.fillText(p.emoji ?? '?', 0, 0);
        break;
      }
      case 'heart': {
        ctx.font = `${p.size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❤️', 0, 0);
        break;
      }
      case 'ring': {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * (1 - p.age / p.life) + 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'dust': {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(235,225,205,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'spark': {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        break;
      }
    }
  }
}
