"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  BLANK_STYLE_LABELS,
  INK_TINT_SWATCHES,
  PLACEMENT_LABELS,
  TEE_COLOR_SWATCHES,
  blankImageUrl,
  blankViewForPlacement,
  colorsForBlankStyle,
} from "@/lib/vault/colorway-catalog";
import {
  BLANK_STYLES,
  COLORWAY_OFFSET_X_MAX,
  COLORWAY_OFFSET_X_MIN,
  COLORWAY_OFFSET_Y_MAX,
  COLORWAY_OFFSET_Y_MIN,
  COLORWAY_PLACEMENTS,
  COLORWAY_SCALE_MAX,
  COLORWAY_SCALE_MIN,
  INK_TINTS,
  MAX_COLORWAY_PRESETS,
  colorwayPresetId,
  type BlankStyle,
  type ColorwayPlacement,
  type ColorwayPreset,
  type InkTint,
  type TeeColor,
} from "@/lib/vault/schema";

import { updateColorwayPresetsAction } from "./actions";
import { previewArtworkUrl } from "./artwork-preview";

type ColorwayMatrixProps = {
  slug: string;
  currentExport: string | null;
  presets: ColorwayPreset[];
  disabled?: boolean;
};

const PLACEMENT_LAYOUT: Record<
  ColorwayPlacement,
  { top: number; width: number }
> = {
  chest: { top: 30, width: 18 },
  center: { top: 34, width: 36 },
  back: { top: 30, width: 44 },
};

const OFFSET_X_MIN = COLORWAY_OFFSET_X_MIN;
const OFFSET_X_MAX = COLORWAY_OFFSET_X_MAX;
const OFFSET_Y_MIN = COLORWAY_OFFSET_Y_MIN;
const OFFSET_Y_MAX = COLORWAY_OFFSET_Y_MAX;
const SCALE_MIN = COLORWAY_SCALE_MIN;
const SCALE_MAX = COLORWAY_SCALE_MAX;

function roundPrint(value: number) {
  return Math.round(value * 10) / 10;
}

function exportUrl(slug: string, filename: string) {
  return `/api/garments/${slug}/exports/${encodeURIComponent(filename)}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function ArtworkOverlay({
  src,
  alt,
  tint,
  placement,
  offsetX,
  offsetY,
  scale,
}: {
  src: string;
  alt: string;
  tint: InkTint;
  placement: ColorwayPlacement;
  offsetX: number;
  offsetY: number;
  scale: number;
}) {
  const layout = PLACEMENT_LAYOUT[placement];
  const width = `${layout.width * (scale / 100)}%`;
  const tintHex = INK_TINT_SWATCHES[tint].hex;
  const boxStyle = {
    top: `${layout.top + offsetY}%`,
    width,
    height: width,
    left: `${50 + offsetX}%`,
    transform: "translateX(-50%)",
  } as const;

  if (!tintHex) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="pointer-events-none absolute object-contain"
        style={boxStyle}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className="pointer-events-none absolute"
      style={{
        ...boxStyle,
        backgroundColor: tintHex,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
        WebkitMaskSize: "contain",
        maskSize: "contain",
      }}
    />
  );
}

function MockupStage({
  style,
  tee,
  view,
  artworkSrc,
  currentExport,
  tint,
  placement,
  offsetX,
  offsetY,
  scale,
  className,
  onOffset,
  onOpen,
}: {
  style: BlankStyle;
  tee: TeeColor;
  view: "front" | "back";
  artworkSrc: string | null;
  currentExport: string;
  tint: InkTint;
  placement: ColorwayPlacement;
  offsetX: number;
  offsetY: number;
  scale: number;
  className: string;
  onOffset: (next: { x: number; y: number }) => void;
  onOpen?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
    moved: boolean;
  } | null>(null);
  const swatch = TEE_COLOR_SWATCHES[tee];

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
      moved: false,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !stage) {
      return;
    }
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      drag.moved = true;
    }
    if (!drag.moved) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
    onOffset({
      x: clamp(drag.startOffsetX + (deltaX / width) * 100, OFFSET_X_MIN, OFFSET_X_MAX),
      y: clamp(drag.startOffsetY + (deltaY / height) * 100, OFFSET_Y_MIN, OFFSET_Y_MAX),
    });
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    if (!drag.moved) {
      onOpen?.();
    }
  }

  return (
    <div
      ref={stageRef}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={
        onOpen
          ? `Open ${BLANK_STYLE_LABELS[style]} ${swatch.label} full screen`
          : undefined
      }
      className={`relative overflow-hidden rounded-xl bg-stone-200 touch-none ${className}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onKeyDown={(event) => {
        if (!onOpen) {
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={blankImageUrl(style, tee, view)}
        alt={`${BLANK_STYLE_LABELS[style]} ${swatch.label} ${view}`}
        draggable={false}
        className="pointer-events-none h-full w-full object-contain"
      />
      {artworkSrc ? (
        <ArtworkOverlay
          src={artworkSrc}
          alt={`${swatch.label} tee with ${currentExport}`}
          tint={tint}
          placement={placement}
          offsetX={offsetX}
          offsetY={offsetY}
          scale={scale}
        />
      ) : null}
    </div>
  );
}

export function ColorwayMatrix({
  slug,
  currentExport,
  presets,
  disabled = false,
}: ColorwayMatrixProps) {
  const [style, setStyle] = useState<BlankStyle>("boxy_fit");
  const [placement, setPlacement] = useState<ColorwayPlacement>("center");
  const [tint, setTint] = useState<InkTint>("original");
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [scale, setScale] = useState(100);
  const [fullscreenTee, setFullscreenTee] = useState<TeeColor | null>(null);
  const [saved, setSaved] = useState<ColorwayPreset[]>(presets);
  const [error, setError] = useState<string | null>(null);
  const [processedArtwork, setProcessedArtwork] = useState<{
    src: string;
    preview: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  const savedIds = useMemo(() => new Set(saved.map((preset) => preset.id)), [saved]);
  const src = currentExport ? exportUrl(slug, currentExport) : null;
  const artworkSrc =
    src && processedArtwork?.src === src ? processedArtwork.preview : src;
  const colors = colorsForBlankStyle(style);
  const view = blankViewForPlacement(placement);

  useEffect(() => {
    if (!src) {
      return;
    }

    let cancelled = false;
    void previewArtworkUrl(src)
      .then((preview) => {
        if (!cancelled) {
          setProcessedArtwork({ src, preview });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProcessedArtwork({ src, preview: src });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFullscreenTee(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function persist(next: ColorwayPreset[]) {
    startTransition(async () => {
      const result = await updateColorwayPresetsAction(slug, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(result.colorways);
      setError(null);
    });
  }

  function currentPrint() {
    return {
      offsetX: roundPrint(offsetX),
      offsetY: roundPrint(offsetY),
      scale: Math.round(scale),
    };
  }

  function toggleFavorite(tee: TeeColor) {
    const id = colorwayPresetId(tee, placement, tint, style);
    const existing = saved.find((preset) => preset.id === id);
    const print = currentPrint();
    if (existing) {
      const unchanged =
        existing.offsetX === print.offsetX &&
        existing.offsetY === print.offsetY &&
        existing.scale === print.scale;
      const next = unchanged
        ? saved.filter((preset) => preset.id !== id)
        : saved.map((preset) =>
            preset.id === id
              ? {
                  ...preset,
                  tee,
                  placement,
                  tint,
                  style,
                  ...print,
                }
              : preset,
          );
      setSaved(next);
      persist(next);
      return;
    }
    if (saved.length >= MAX_COLORWAY_PRESETS) {
      setError("You can save up to 24 colorway presets.");
      return;
    }
    const next = [
      ...saved,
      {
        id,
        tee,
        placement,
        tint,
        favorite: true,
        style,
        name: `${BLANK_STYLE_LABELS[style]} · ${TEE_COLOR_SWATCHES[tee].label} · ${PLACEMENT_LABELS[placement]} · ${INK_TINT_SWATCHES[tint].label}`,
        ...print,
      },
    ];
    setSaved(next);
    persist(next);
  }

  function applyPreset(preset: ColorwayPreset) {
    setStyle(preset.style);
    setPlacement(preset.placement);
    setTint(preset.tint);
    setOffsetX(preset.offsetX);
    setOffsetY(preset.offsetY);
    setScale(preset.scale);
  }

  function resetPrintAdjustments() {
    setOffsetX(0);
    setOffsetY(0);
    setScale(100);
  }

  function choosePlacement(next: ColorwayPlacement) {
    setPlacement(next);
    resetPrintAdjustments();
  }

  if (!currentExport || !src) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-sm text-stone-600">
          No PNG export yet. Drop a transparent PNG here or into this garment&apos;s
          exports folder to preview it on blank tees.
        </p>
        {saved.length > 0 ? (
          <SavedPresets
            presets={saved}
            disabled
            onApply={applyPreset}
            onRemove={() => undefined}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Blank
          </span>
          {BLANK_STYLES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStyle(value)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                style === value
                  ? "bg-stone-900 text-white"
                  : "bg-white text-stone-700 ring-1 ring-stone-300"
              }`}
            >
              {BLANK_STYLE_LABELS[value]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Placement
          </span>
          {COLORWAY_PLACEMENTS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => choosePlacement(value)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                placement === value
                  ? "bg-stone-900 text-white"
                  : "bg-white text-stone-700 ring-1 ring-stone-300"
              }`}
            >
              {PLACEMENT_LABELS[value]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
            Ink tint
          </span>
          {INK_TINTS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTint(value)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                tint === value
                  ? "bg-stone-900 text-white"
                  : "bg-white text-stone-700 ring-1 ring-stone-300"
              }`}
            >
              {INK_TINT_SWATCHES[value].label}
            </button>
          ))}
        </div>
        <PrintAdjustments
          offsetX={offsetX}
          offsetY={offsetY}
          scale={scale}
          onOffsetX={setOffsetX}
          onOffsetY={setOffsetY}
          onScale={setScale}
          onReset={resetPrintAdjustments}
        />
        <p className="font-mono text-xs text-stone-500">
          Previewing {currentExport} on {view} blanks. Drag a mockup to move the
          print, or click it to open full screen.
        </p>
      </div>

      <SavedPresets
        presets={saved}
        disabled={disabled || pending}
        onApply={applyPreset}
        onRemove={(id) => {
          const next = saved.filter((preset) => preset.id !== id);
          setSaved(next);
          persist(next);
        }}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {colors.map((tee) => {
          const id = colorwayPresetId(tee, placement, tint, style);
          const favorited = savedIds.has(id);
          const swatch = TEE_COLOR_SWATCHES[tee];
          return (
            <article
              key={`${style}-${tee}`}
              className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-100 p-3"
            >
              <MockupStage
                style={style}
                tee={tee}
                view={view}
                artworkSrc={artworkSrc}
                currentExport={currentExport}
                tint={tint}
                placement={placement}
                offsetX={offsetX}
                offsetY={offsetY}
                scale={scale}
                className="mx-auto aspect-[3/4] w-full max-w-[18rem] cursor-pointer"
                onOffset={({ x, y }) => {
                  setOffsetX(x);
                  setOffsetY(y);
                }}
                onOpen={() => setFullscreenTee(tee)}
              />
              <div className="flex items-center justify-between gap-2 px-1">
                <div>
                  <p className="text-sm font-medium text-stone-800">{swatch.label}</p>
                  <p className="text-xs text-stone-500">
                    {PLACEMENT_LABELS[placement]} · {INK_TINT_SWATCHES[tint].label}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFullscreenTee(tee)}
                    className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
                  >
                    Full screen
                  </button>
                  <button
                    type="button"
                    disabled={disabled || pending}
                    onClick={() => toggleFavorite(tee)}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      favorited
                        ? "bg-stone-900 text-white"
                        : "bg-white text-stone-700 ring-1 ring-stone-300"
                    }`}
                  >
                    {favorited ? "Saved" : "Save"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
      {error ? <p className="text-xs text-amber-800">{error}</p> : null}

      {fullscreenTee ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-stone-950 p-3 text-white">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium">
              {BLANK_STYLE_LABELS[style]} · {TEE_COLOR_SWATCHES[fullscreenTee].label} ·{" "}
              {PLACEMENT_LABELS[placement]}
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {colors.map((tee) => (
                <button
                  key={tee}
                  type="button"
                  onClick={() => setFullscreenTee(tee)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    fullscreenTee === tee
                      ? "bg-white text-stone-900"
                      : "bg-white/10 text-white ring-1 ring-white/30"
                  }`}
                >
                  {TEE_COLOR_SWATCHES[tee].label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setFullscreenTee(null)}
                className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900"
              >
                Close
              </button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <MockupStage
              style={style}
              tee={fullscreenTee}
              view={view}
              artworkSrc={artworkSrc}
              currentExport={currentExport}
              tint={tint}
              placement={placement}
              offsetX={offsetX}
              offsetY={offsetY}
              scale={scale}
              className="aspect-[3/4] h-full max-h-full w-auto max-w-full cursor-move"
              onOffset={({ x, y }) => {
                setOffsetX(x);
                setOffsetY(y);
              }}
            />
          </div>
          <div className="mx-auto mt-3 w-full max-w-4xl text-white">
            <PrintAdjustments
              offsetX={offsetX}
              offsetY={offsetY}
              scale={scale}
              onOffsetX={setOffsetX}
              onOffsetY={setOffsetY}
              onScale={setScale}
              onReset={resetPrintAdjustments}
              inverted
              compact
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PrintAdjustments({
  offsetX,
  offsetY,
  scale,
  onOffsetX,
  onOffsetY,
  onScale,
  onReset,
  inverted = false,
  compact = false,
}: {
  offsetX: number;
  offsetY: number;
  scale: number;
  onOffsetX: (value: number) => void;
  onOffsetY: (value: number) => void;
  onScale: (value: number) => void;
  onReset: () => void;
  inverted?: boolean;
  compact?: boolean;
}) {
  const labelClass = inverted ? "text-sm text-white" : "text-sm text-stone-700";
  const resetClass = inverted
    ? "rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900"
    : "rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700";

  return (
    <div className={`flex flex-col ${compact ? "gap-2" : "gap-3"}`}>
      <div className="flex items-center justify-between gap-3">
        <span className={labelClass}>Print size and position</span>
        <button type="button" onClick={onReset} className={resetClass}>
          Reset print
        </button>
      </div>
      <div className={compact ? "grid gap-2 sm:grid-cols-3" : "flex flex-col gap-3"}>
        <label className={`flex flex-col gap-1 ${labelClass}`}>
          Size
          <input
            type="range"
            min={SCALE_MIN}
            max={SCALE_MAX}
            step={1}
            value={scale}
            onChange={(event) => onScale(Number(event.target.value))}
          />
        </label>
        <label className={`flex flex-col gap-1 ${labelClass}`}>
          Move left / right
          <input
            type="range"
            min={OFFSET_X_MIN}
            max={OFFSET_X_MAX}
            step={0.5}
            value={offsetX}
            onChange={(event) => onOffsetX(Number(event.target.value))}
          />
        </label>
        <label className={`flex flex-col gap-1 ${labelClass}`}>
          Move up / down
          <input
            type="range"
            min={OFFSET_Y_MIN}
            max={OFFSET_Y_MAX}
            step={0.5}
            value={offsetY}
            onChange={(event) => onOffsetY(Number(event.target.value))}
          />
        </label>
      </div>
    </div>
  );
}

function SavedPresets({
  presets,
  disabled,
  onApply,
  onRemove,
}: {
  presets: ColorwayPreset[];
  disabled: boolean;
  onApply: (preset: ColorwayPreset) => void;
  onRemove: (id: string) => void;
}) {
  if (presets.length === 0) {
    return (
      <p className="text-sm text-stone-500">
        No saved colorways yet. Save a tee, placement, and ink combo to keep it in
        meta.json.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-stone-700">Saved colorways</h2>
      <ul className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <li
            key={preset.id}
            className="flex items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-xs text-stone-700 ring-1 ring-stone-300"
          >
            <button
              type="button"
              onClick={() => onApply(preset)}
              className="font-medium"
            >
              {preset.name ??
                `${TEE_COLOR_SWATCHES[preset.tee].label} · ${PLACEMENT_LABELS[preset.placement]}`}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(preset.id)}
              className="rounded-full px-2 py-0.5 text-stone-500 hover:bg-stone-100"
              aria-label={`Remove ${preset.name ?? preset.id}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
