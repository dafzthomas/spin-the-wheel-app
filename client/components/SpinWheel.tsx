import { useEffect, useRef, useState } from "preact/hooks";
import { computeWeights, pickWinnerByAngle, type WheelEntry } from "../../shared/weighting";
import { getSegmentColor, getTextColor } from "../../shared/brand";

const SPIN_DURATION = 6000;
const MIN_ROTATIONS = 5;
const MAX_ROTATIONS = 9;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export type SpinWheelProps = {
  entries: WheelEntry[];
  spinning: boolean;
  onSpinStart: () => void;
  onSpinEnd: (winner: WheelEntry) => void;
  canSpin: boolean;
};

export function SpinWheel({ entries, spinning, onSpinStart, onSpinEnd, canSpin }: SpinWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);
  const animRef = useRef(0);
  const entriesRef = useRef(entries);
  const onEndRef = useRef(onSpinEnd);
  const weightsRef = useRef<number[]>(entries.length ? computeWeights(entries) : []);
  const [size, setSize] = useState(400);

  useEffect(() => {
    entriesRef.current = entries;
    onEndRef.current = onSpinEnd;
    weightsRef.current = entries.length ? computeWeights(entries) : [];
  });

  function draw(ctx: CanvasRenderingContext2D, s: number, angle: number) {
    const cx = s / 2, cy = s / 2, radius = s / 2 - 12;
    const list = entriesRef.current;
    const weights = weightsRef.current;
    ctx.clearRect(0, 0, s, s);

    if (list.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#e5f1f8";
      ctx.fill();
      ctx.strokeStyle = "#0076b8";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0076b8";
      ctx.font = `650 ${s * 0.04}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add names to spin!", cx, cy);
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    let start = 0;
    for (let i = 0; i < list.length; i++) {
      const sweep = weights[i] * Math.PI * 2;
      const color = getSegmentColor(i);
      const tcolor = getTextColor(color);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, start + sweep);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      const mid = start + sweep / 2;
      ctx.rotate(mid);
      const abs = angle + mid;
      const norm = ((abs % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const flipped = norm > Math.PI / 2 && norm < (Math.PI * 3) / 2;
      if (flipped) ctx.rotate(Math.PI);
      const fontSize = Math.min(s * 0.033, Math.max(11, (sweep * radius * 0.35) / list[i].name.length));
      ctx.font = `650 ${fontSize}px sans-serif`;
      ctx.fillStyle = tcolor;
      ctx.textBaseline = "middle";
      let name = list[i].name;
      const maxW = radius * 0.45;
      while (ctx.measureText(name).width > maxW && name.length > 3) name = name.slice(0, -1);
      if (name !== list[i].name) name += "…";
      if (flipped) {
        ctx.textAlign = "left";
        ctx.fillText(name, -(radius - 24), 0);
      } else {
        ctx.textAlign = "right";
        ctx.fillText(name, radius - 24, 0);
      }
      ctx.restore();
      start += sweep;
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#1d3e73";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#1d3e73";
    ctx.lineWidth = 4;
    ctx.stroke();

    const pointerH = s * 0.07;
    const pointerW = pointerH * 0.55;
    ctx.save();
    ctx.translate(cx + radius + 2, cy);
    ctx.beginPath();
    ctx.moveTo(-pointerH, 0);
    ctx.lineTo(pointerW * 0.3, -pointerW);
    ctx.lineTo(pointerW * 0.3, pointerW);
    ctx.closePath();
    ctx.fillStyle = "#e0004d";
    ctx.fill();
    ctx.restore();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;
    const update = () => {
      const rect = container.getBoundingClientRect();
      const s = Math.min(rect.width, rect.height || rect.width, 600);
      setSize(s);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = s * dpr;
      canvas.height = s * dpr;
      canvas.style.width = `${s}px`;
      canvas.style.height = `${s}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(ctx, s, angleRef.current);
      }
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(container);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (spinning) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, size, angleRef.current);
  }, [entries, size, spinning]);

  function spin() {
    if (spinning || !canSpin || entries.length === 0) return;
    onSpinStart();
    const weights = weightsRef.current;
    const target = Math.random();
    let cum = 0;
    let winnerIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      cum += weights[i];
      if (target < cum) { winnerIdx = i; break; }
    }

    let segStart = 0;
    for (let i = 0; i < winnerIdx; i++) segStart += weights[i] * Math.PI * 2;
    const sweep = weights[winnerIdx] * Math.PI * 2;
    const segMid = segStart + sweep / 2;
    const rotations = MIN_ROTATIONS + Math.random() * (MAX_ROTATIONS - MIN_ROTATIONS);
    const startAngle = angleRef.current;
    const finalAngle = rotations * Math.PI * 2 + (Math.PI * 2 - segMid);
    const totalDelta = finalAngle - (startAngle % (Math.PI * 2));

    const t0 = performance.now();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;

    function step(now: number) {
      const t = Math.min(1, (now - t0) / SPIN_DURATION);
      const eased = easeOutQuint(t);
      const angle = startAngle + totalDelta * eased;
      angleRef.current = angle;
      draw(ctx!, size, angle);
      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        const idx = pickWinnerByAngle(weightsRef.current, angle);
        onEndRef.current(entriesRef.current[idx]);
      }
    }
    animRef.current = requestAnimationFrame(step);
  }

  useEffect(() => () => cancelAnimationFrame(animRef.current), []);

  return (
    <div className="w-full aspect-square max-w-[600px] mx-auto relative select-none">
      <canvas
        ref={canvasRef}
        onClick={spin}
        className={canSpin && !spinning && entries.length > 0 ? "cursor-pointer" : "cursor-default"}
      />
    </div>
  );
}
