import { useEffect, useRef } from "preact/hooks";
import { HAVEN_COLORS } from "../../shared/brand";

const COLORS = Object.values(HAVEN_COLORS);

type Particle = {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vRot: number;
  color: string; size: number;
  shape: "rect" | "circle" | "tri";
  life: number; maxLife: number;
};

export type ConfettiProps = { run: boolean; onDone: () => void };

export function Confetti({ run, onDone }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef(0);

  useEffect(() => {
    if (!run) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w / 2, cy = h / 2;
    const particles: Particle[] = [];
    for (let i = 0; i < 150; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 10;
      const maxLife = 2500 + Math.random() * 2000;
      const shape = (["rect", "circle", "tri"] as const)[Math.floor(Math.random() * 3)];
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 6 + Math.random() * 8,
        shape,
        life: 0,
        maxLife,
      });
    }

    const t0 = performance.now();
    let last = t0;

    function frame(now: number) {
      const dt = Math.min(50, now - last);
      last = now;
      ctx!.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        alive++;
        p.vy += 0.3 * (dt / 16.67);
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx * (dt / 16.67);
        p.y += p.vy * (dt / 16.67);
        p.rot += p.vRot * (dt / 16.67);
        const fade = 1 - p.life / p.maxLife;
        ctx!.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx!.fillStyle = p.color;
        ctx!.save();
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.rot);
        if (p.shape === "rect") {
          ctx!.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === "circle") {
          ctx!.beginPath();
          ctx!.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx!.fill();
        } else {
          ctx!.beginPath();
          ctx!.moveTo(0, -p.size / 2);
          ctx!.lineTo(p.size / 2, p.size / 2);
          ctx!.lineTo(-p.size / 2, p.size / 2);
          ctx!.closePath();
          ctx!.fill();
        }
        ctx!.restore();
      }
      ctx!.globalAlpha = 1;
      if (alive > 0 && now - t0 < 5000) {
        animRef.current = requestAnimationFrame(frame);
      } else {
        onDone();
      }
    }

    animRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animRef.current);
  }, [run, onDone]);

  if (!run) return null;
  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-40"
    />
  );
}
