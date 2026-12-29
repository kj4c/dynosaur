"use client";

import { useEffect, useRef } from "react";

import type { InspoStroke } from "@/lib/vault/annotation-types";

type InspoMarkupProps = {
  src: string;
  alt: string;
  strokes: InspoStroke[];
  drawing: boolean;
  color: string;
  className?: string;
  imageClassName?: string;
  onStrokeEnd?: (stroke: InspoStroke) => void;
  onClick?: () => void;
};

function drawStrokes(
  canvas: HTMLCanvasElement,
  strokes: InspoStroke[],
  live?: InspoStroke | null,
) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  const all = live ? [...strokes, live] : strokes;
  for (const stroke of all) {
    if (stroke.points.length === 0) {
      continue;
    }
    context.strokeStyle = stroke.color;
    context.lineWidth = Math.max(2, stroke.width * Math.min(width, height));
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    stroke.points.forEach((point, index) => {
      const x = point.x * width;
      const y = point.y * height;
      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    });
    context.stroke();
  }
}

export function InspoMarkup({
  src,
  alt,
  strokes,
  drawing,
  color,
  className,
  imageClassName,
  onStrokeEnd,
  onClick,
}: InspoMarkupProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<InspoStroke | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) {
      return;
    }

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width));
      canvas.height = Math.max(1, Math.round(rect.height));
      drawStrokes(canvas, strokes, liveRef.current);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [strokes]);

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  function finishStroke() {
    if (!drawing || !liveRef.current) {
      return;
    }
    const finished = liveRef.current;
    liveRef.current = null;
    if (finished.points.length > 1) {
      onStrokeEnd?.(finished);
    } else {
      const canvas = canvasRef.current;
      if (canvas) {
        drawStrokes(canvas, strokes);
      }
    }
  }

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className={imageClassName} draggable={false} />
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full touch-none ${
          drawing ? "cursor-crosshair" : "cursor-zoom-in"
        }`}
        onClick={() => {
          if (!drawing) {
            onClick?.();
          }
        }}
        onPointerDown={(event) => {
          if (!drawing) {
            return;
          }
          const point = pointFromEvent(event);
          if (!point) {
            return;
          }
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Synthetic or already-released pointers can skip capture.
          }
          liveRef.current = { color, width: 0.012, points: [point] };
          const canvas = canvasRef.current;
          if (canvas) {
            drawStrokes(canvas, strokes, liveRef.current);
          }
        }}
        onPointerMove={(event) => {
          if (!drawing || !liveRef.current) {
            return;
          }
          const point = pointFromEvent(event);
          if (!point) {
            return;
          }
          liveRef.current = {
            ...liveRef.current,
            points: [...liveRef.current.points, point],
          };
          const canvas = canvasRef.current;
          if (canvas) {
            drawStrokes(canvas, strokes, liveRef.current);
          }
        }}
        onPointerUp={() => {
          finishStroke();
        }}
        onPointerCancel={() => {
          finishStroke();
        }}
      />
    </div>
  );
}
