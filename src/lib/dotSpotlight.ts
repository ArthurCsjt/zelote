// Bolinhas do fundo que se afastam, crescem e ganham sombra em volta do mouse (efeito 3D).
// Um ouvinte para a página inteira; o desenho só roda enquanto algo está se mexendo.
import '@/styles/zelote-bolinhas.css';

const GAP = 22; // mesmo espaçamento do fundo em CSS
const RADIUS = 120;
const PUSH = 11;

type Dot = { x: number; y: number; z: number; vz: number; dx: number; dy: number; vx: number; vy: number };

function attach(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'zl-bolinhas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  host.appendChild(canvas);
  host.dataset.bolinhas = 'on';

  let dots: Dot[] = [];
  let width = 0;
  let height = 0;
  let mouse: { x: number; y: number } | null = null;
  let frame = 0;

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (w === width && h === height) return;
    width = w;
    height = h;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dots = [];
    for (let y = GAP / 2; y < h; y += GAP)
      for (let x = GAP / 2; x < w; x += GAP) dots.push({ x, y, z: 0, vz: 0, dx: 0, dy: 0, vx: 0, vy: 0 });
  };

  const draw = () => {
    frame = 0;
    resize();
    const style = getComputedStyle(host);
    const base = style.getPropertyValue('--ponto').trim() || 'rgba(100,116,139,.3)';
    const lift = style.getPropertyValue('--ponto-alto').trim() || '#4c6ff5';
    const shade = style.getPropertyValue('--ponto-sombra').trim() || 'rgba(15,23,42,.25)';
    ctx.clearRect(0, 0, width, height);
    let moving = false;
    for (const d of dots) {
      let tz = 0;
      let tx = 0;
      let ty = 0;
      if (mouse) {
        const ox = d.x - mouse.x;
        const oy = d.y - mouse.y;
        const dist = Math.hypot(ox, oy);
        if (dist < RADIUS) {
          const force = (1 - dist / RADIUS) ** 2;
          tz = force;
          // afasta do cursor, sem deslocar quem está bem embaixo dele
          const push = Math.sin((dist / RADIUS) * Math.PI) * PUSH;
          tx = dist ? (ox / dist) * push : 0;
          ty = dist ? (oy / dist) * push : 0;
        }
      }
      // mola: passa um pouco do ponto e volta
      d.vz = (d.vz + (tz - d.z) * 0.16) * 0.74;
      d.vx = (d.vx + (tx - d.dx) * 0.16) * 0.74;
      d.vy = (d.vy + (ty - d.dy) * 0.16) * 0.74;
      d.z += d.vz;
      d.dx += d.vx;
      d.dy += d.vy;
      if (Math.abs(d.vz) > 0.002 || Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02) moving = true;

      const x = d.x + d.dx;
      const y = d.y + d.dy;
      const z = Math.max(0, d.z);
      const r = 1 + z * 3;
      if (z > 0.04) {
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(x + z * 4, y + z * 7, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (z > 0.04) {
        ctx.globalAlpha = Math.min(1, z * 1.6);
        ctx.fillStyle = lift;
        ctx.fill();
        // brilho no alto da esfera
        ctx.fillStyle = 'rgba(255,255,255,.65)';
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    if (moving) frame = requestAnimationFrame(draw);
    else if (!mouse) {
      canvas.remove();
      delete host.dataset.bolinhas;
      active.delete(host);
    }
  };

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  return {
    move(x: number, y: number) {
      mouse = { x, y };
      wake();
    },
    leave() {
      mouse = null;
      wake();
    },
  };
}

const active = new Map<HTMLElement, NonNullable<ReturnType<typeof attach>>>();

if (typeof document !== 'undefined') {
  let current: HTMLElement | null = null;
  const release = () => {
    if (current) active.get(current)?.leave();
    current = null;
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const host = (e.target as Element | null)?.closest?.<HTMLElement>('.stitch-dot-canvas') ?? null;
      if (host !== current) release();
      if (!host) return;
      let field = active.get(host);
      if (!field) {
        const created = attach(host);
        if (!created) return;
        field = created;
        active.set(host, field);
      }
      current = host;
      const box = host.getBoundingClientRect();
      field.move(e.clientX - box.left, e.clientY - box.top);
    },
    { passive: true }
  );
  document.documentElement.addEventListener('pointerleave', release);
}
