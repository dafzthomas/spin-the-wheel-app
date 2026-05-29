"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { WheelEntry, computeWeights } from "@/lib/weighting";
import { getSegmentColor, getTextColor } from "@/lib/colors";

interface SpinWheelProps {
  entries: WheelEntry[];
  onSpinEnd: (winner: WheelEntry) => void;
  spinning: boolean;
  onSpinStart: () => void;
  canSpin?: boolean;
}

const SPIN_DURATION = 6000;
const MIN_ROTATIONS = 5;
const MAX_ROTATIONS = 9;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export default function SpinWheel({
  entries,
  onSpinEnd,
  spinning,
  onSpinStart,
  canSpin = true,
}: SpinWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);
  const animRef = useRef<number>(0);
  const [hovering, setHovering] = useState(false);
  const [tickFlash, setTickFlash] = useState(false);
  const lastSegRef = useRef(-1);

  const entriesRef = useRef(entries);
  const onSpinEndRef = useRef(onSpinEnd);

  const weights = entries.length > 0 ? computeWeights(entries) : [];
  const weightsRef = useRef(weights);

  useEffect(() => {
    entriesRef.current = entries;
    onSpinEndRef.current = onSpinEnd;
    weightsRef.current = weights;
  });

  const drawWheel = useCallback(
    (ctx: CanvasRenderingContext2D, size: number, angle: number) => {
      const cx = size / 2;
      const cy = size / 2;
      const radius = size / 2 - 12;
      const currentEntries = entriesRef.current;
      const currentWeights = weightsRef.current;

      ctx.clearRect(0, 0, size, size);

      if (currentEntries.length === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#e5f1f8";
        ctx.fill();
        ctx.strokeStyle = "#0076b8";
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = "#0076b8";
        ctx.font = `650 ${size * 0.04}px 'Open Sans', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Add names to spin!", cx, cy);
        return;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      let startAngle = 0;
      for (let i = 0; i < currentEntries.length; i++) {
        const sweep = currentWeights[i] * Math.PI * 2;
        const color = getSegmentColor(i);
        const textColor = getTextColor(color);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, startAngle, startAngle + sweep);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        const midAngle = startAngle + sweep / 2;
        ctx.rotate(midAngle);

        const absoluteAngle = angle + midAngle;
        const normalizedAbs = ((absoluteAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const isFlipped = normalizedAbs > Math.PI / 2 && normalizedAbs < (Math.PI * 3) / 2;

        if (isFlipped) {
          ctx.rotate(Math.PI);
        }

        const maxTextWidth = radius * 0.45;
        const fontSize = Math.min(
          size * 0.033,
          Math.max(11, (sweep * radius * 0.35) / currentEntries[i].name.length)
        );
        ctx.font = `650 ${fontSize}px 'Open Sans', sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textBaseline = "middle";

        let displayName = currentEntries[i].name;
        while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
          displayName = displayName.slice(0, -1);
        }
        if (displayName !== currentEntries[i].name) displayName += "…";

        if (isFlipped) {
          ctx.textAlign = "left";
          ctx.fillText(displayName, -(radius - 24), 0);
        } else {
          ctx.textAlign = "right";
          ctx.fillText(displayName, radius - 24, 0);
        }
        ctx.restore();

        startAngle += sweep;
      }

      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = "#1d3e73";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = "#1d3e73";
      ctx.lineWidth = 4;
      ctx.stroke();

      const pointerH = size * 0.07;
      const pointerW = pointerH * 0.55;
      ctx.save();
      ctx.translate(cx + radius + 2, cy);
      ctx.beginPath();
      ctx.moveTo(-pointerH, 0);
      ctx.lineTo(pointerW * 0.3, -pointerW);
      ctx.lineTo(pointerW * 0.3, pointerW);
      ctx.closePath();
      ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = -2;
      ctx.fillStyle = "#e0004d";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.restore();
    },
    [] // stable — reads from refs
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const container = canvas.parentElement;
    if (!container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const size = Math.min(rect.width, rect.height, 600);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        drawWheel(ctx, size, angleRef.current);
      }
    };

    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(container);
    return () => obs.disconnect();
  }, [drawWheel]);

  // Redraw when entries change (but not during spin — spin loop handles drawing)
  useEffect(() => {
    if (spinning) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const size = canvas.width / dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWheel(ctx, size, angleRef.current);
    ctx.restore();
  }, [entries, spinning, drawWheel]);

  useEffect(() => {
    if (!spinning) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = canvas.width / dpr;

    const startAngle = angleRef.current;
    const totalRotation =
      (MIN_ROTATIONS + Math.random() * (MAX_ROTATIONS - MIN_ROTATIONS)) *
      Math.PI *
      2;
    const startTime = performance.now();
    const currentWeights = weightsRef.current;
    const currentEntries = entriesRef.current;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / SPIN_DURATION, 1);
      const eased = easeOutQuint(progress);

      const currentAngle = startAngle + totalRotation * eased;
      angleRef.current = currentAngle;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawWheel(ctx, size, currentAngle);
      ctx.restore();

      if (currentEntries.length > 1) {
        const norm =
          ((currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const pointerAngle = (Math.PI * 2 - norm) % (Math.PI * 2);
        let cumul = 0;
        let segIdx = 0;
        for (let i = 0; i < currentEntries.length; i++) {
          cumul += currentWeights[i] * Math.PI * 2;
          if (pointerAngle < cumul) {
            segIdx = i;
            break;
          }
        }
        if (segIdx !== lastSegRef.current) {
          lastSegRef.current = segIdx;
          setTickFlash(true);
          setTimeout(() => setTickFlash(false), 60);
        }
      }

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        const finalNorm =
          ((currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const pointerAngle = (Math.PI * 2 - finalNorm) % (Math.PI * 2);
        let cumul = 0;
        let winnerIdx = currentEntries.length - 1;
        for (let i = 0; i < currentEntries.length; i++) {
          cumul += currentWeights[i] * Math.PI * 2;
          if (pointerAngle < cumul) {
            winnerIdx = i;
            break;
          }
        }
        onSpinEndRef.current(currentEntries[winnerIdx]);
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, [spinning, drawWheel]);

  const handleSpin = () => {
    if (spinning || entries.length < 2 || !canSpin) return;
    lastSegRef.current = -1;
    onSpinStart();
  };

  return (
    <div className="relative flex items-center justify-center w-full aspect-square max-w-[600px]">
      <div
        className="w-full h-full flex items-center justify-center"
        style={{ perspective: "1000px" }}
      >
        <canvas
          ref={canvasRef}
          className={`transition-transform duration-200 ${
            hovering && !spinning ? "scale-[1.02]" : ""
          } ${tickFlash ? "brightness-105" : ""}`}
          style={{
            filter: spinning
              ? "drop-shadow(0 0 30px rgba(0,118,184,0.3))"
              : "drop-shadow(0 4px 20px rgba(29,62,115,0.15))",
            transition: "filter 0.3s ease, transform 0.2s cubic-bezier(0.25, 1, 0.5, 1)",
          }}
        />
      </div>

      <button
        onClick={handleSpin}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        disabled={spinning || entries.length < 2 || !canSpin}
        className={`
          absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
          w-[15%] h-[15%] rounded-full
          font-display font-bold text-white uppercase tracking-wider
          transition-all duration-200
          ${
            spinning
              ? "bg-haven-navy cursor-not-allowed opacity-70 scale-95"
              : entries.length < 2
              ? "bg-haven-rain cursor-not-allowed"
              : "bg-haven-navy hover:bg-haven-blue active:scale-90 cursor-pointer animate-pulse-glow"
          }
        `}
        style={{ fontSize: "clamp(10px, 1.5vw, 16px)" }}
      >
        {spinning ? "..." : "SPIN"}
      </button>
    </div>
  );
}
