"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import {
  INSPO_PEN_COLORS,
  type InspoStroke,
} from "@/lib/vault/annotation-types";
import type { InspoCard } from "@/lib/vault/detail";

import { updateInspoAction } from "./actions";
import { InspoMarkup } from "./inspo-markup";

type InspoGalleryProps = {
  slug: string;
  items: InspoCard[];
};

function imageUrl(slug: string, filename: string) {
  return `/api/garments/${slug}/inspo/${encodeURIComponent(filename)}`;
}

export function InspoGallery({ slug, items }: InspoGalleryProps) {
  const [dropError, setDropError] = useState<string | null>(null);
  const [board, setBoard] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drawingFor, setDrawingFor] = useState<string | null>(null);
  const [color, setColor] = useState<(typeof INSPO_PEN_COLORS)[number]>(
    INSPO_PEN_COLORS[0],
  );
  const [strokesByFile, setStrokesByFile] = useState<Record<string, InspoStroke[]>>(
    () =>
      Object.fromEntries(items.map((item) => [item.filename, item.annotations])),
  );
  const strokesRef = useRef(strokesByFile);

  useEffect(() => {
    strokesRef.current = strokesByFile;
  }, [strokesByFile]);

  function strokesFor(item: InspoCard): InspoStroke[] {
    return strokesByFile[item.filename] ?? item.annotations;
  }

  function latestStrokes(filename: string, fallback: InspoStroke[]): InspoStroke[] {
    return strokesRef.current[filename] ?? fallback;
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExpanded(null);
        setBoard(false);
        setDrawingFor(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function persistStrokes(filename: string, strokes: InspoStroke[]) {
    strokesRef.current = { ...strokesRef.current, [filename]: strokes };
    setStrokesByFile((current) => ({ ...current, [filename]: strokes }));
    const response = await fetch(
      `/api/garments/${slug}/inspo/${encodeURIComponent(filename)}/annotations`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strokes }),
      },
    );
    if (!response.ok) {
      setDropError("Could not save markup.");
    }
  }

  const expandedItem = items.find((item) => item.filename === expanded) ?? null;

  return (
    <div className="flex flex-col gap-4 rounded-2xl">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-stone-600">
          Drop a Pinterest image or screenshot here.
        </p>
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => setBoard(true)}
            className="ml-auto rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
          >
            Full screen
          </button>
        ) : null}
      </div>
      {dropError ? <p className="text-xs text-amber-800">{dropError}</p> : null}

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-sm text-stone-600">
          No inspo images yet. Drag one from Pinterest or drop a screenshot.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <InspoCardEditor
              key={item.filename}
              slug={slug}
              item={item}
              strokes={strokesFor(item)}
              drawing={drawingFor === item.filename}
              color={color}
              onColor={setColor}
              onToggleDraw={() =>
                setDrawingFor((current) =>
                  current === item.filename ? null : item.filename,
                )
              }
              onExpand={() => setExpanded(item.filename)}
              onStrokeEnd={(stroke) =>
                void persistStrokes(item.filename, [
                  ...latestStrokes(item.filename, item.annotations),
                  stroke,
                ])
              }
              onClear={() => void persistStrokes(item.filename, [])}
            />
          ))}
        </ul>
      )}

      {board ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-stone-950 text-white">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="text-sm">Inspo board</p>
            <button
              type="button"
              onClick={() => setBoard(false)}
              className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900"
            >
              Close
            </button>
          </div>
          <div className="grid flex-1 auto-rows-[minmax(12rem,1fr)] grid-cols-2 gap-2 overflow-auto p-3 md:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <button
                key={item.filename}
                type="button"
                onClick={() => setExpanded(item.filename)}
                className="overflow-hidden rounded-xl bg-stone-900"
              >
                <InspoMarkup
                  src={imageUrl(slug, item.filename)}
                  alt={item.filename}
                  strokes={strokesFor(item)}
                  drawing={false}
                  color={color}
                  className="h-full min-h-48"
                  imageClassName="h-full w-full object-contain"
                />
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {expandedItem ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-black p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setDrawingFor((current) =>
                  current === expandedItem.filename ? null : expandedItem.filename,
                )
              }
              className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900"
            >
              {drawingFor === expandedItem.filename ? "Done drawing" : "Pen"}
            </button>
            {INSPO_PEN_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Pen ${swatch}`}
                onClick={() => setColor(swatch)}
                className={`h-6 w-6 rounded-full border ${
                  color === swatch ? "border-white" : "border-transparent"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <button
              type="button"
              onClick={() => void persistStrokes(expandedItem.filename, [])}
              className="rounded-full border border-white/40 px-3 py-1 text-xs text-white"
            >
              Clear markup
            </button>
            <button
              type="button"
              onClick={() => {
                setExpanded(null);
                setDrawingFor(null);
              }}
              className="ml-auto rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-900"
            >
              Close
            </button>
          </div>
          <InspoMarkup
            src={imageUrl(slug, expandedItem.filename)}
            alt={expandedItem.filename}
            strokes={strokesFor(expandedItem)}
            drawing={drawingFor === expandedItem.filename}
            color={color}
            className="min-h-0 flex-1"
            imageClassName="mx-auto h-full max-h-full w-full object-contain"
            onStrokeEnd={(stroke) =>
              void persistStrokes(expandedItem.filename, [
                ...latestStrokes(expandedItem.filename, expandedItem.annotations),
                stroke,
              ])
            }
          />
        </div>
      ) : null}
    </div>
  );
}

function InspoCardEditor({
  slug,
  item,
  strokes,
  drawing,
  color,
  onColor,
  onToggleDraw,
  onExpand,
  onStrokeEnd,
  onClear,
}: {
  slug: string;
  item: InspoCard;
  strokes: InspoStroke[];
  drawing: boolean;
  color: string;
  onColor: (color: (typeof INSPO_PEN_COLORS)[number]) => void;
  onToggleDraw: () => void;
  onExpand: () => void;
  onStrokeEnd: (stroke: InspoStroke) => void;
  onClear: () => void;
}) {
  const [note, setNote] = useState(item.note);
  const [savedNote, setSavedNote] = useState(item.note);
  const [selectedForAi, setSelectedForAi] = useState(item.selectedForAi);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function persist(patch: { note?: string; selectedForAi?: boolean }) {
    startTransition(async () => {
      const result = await updateInspoAction(slug, item.filename, patch);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (patch.note !== undefined) {
        setSavedNote(patch.note);
      }
      setError(null);
    });
  }

  useEffect(() => {
    if (note === savedNote) {
      return;
    }

    const timeout = window.setTimeout(() => {
      persist({ note });
    }, 400);

    return () => window.clearTimeout(timeout);
    // persist closes over the latest slug/filename; note changes are the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, savedNote]);

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
      <InspoMarkup
        src={`/api/garments/${slug}/inspo/${encodeURIComponent(item.filename)}`}
        alt={item.filename}
        strokes={strokes}
        drawing={drawing}
        color={color}
        imageClassName="h-56 w-full rounded-xl bg-stone-100 object-contain"
        onClick={onExpand}
        onStrokeEnd={onStrokeEnd}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleDraw}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            drawing
              ? "bg-stone-900 text-white"
              : "border border-stone-300 bg-white text-stone-700"
          }`}
        >
          {drawing ? "Done" : "Pen"}
        </button>
        {drawing
          ? INSPO_PEN_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Pen ${swatch}`}
                onClick={() => onColor(swatch)}
                className={`h-5 w-5 rounded-full border ${
                  color === swatch ? "border-stone-900" : "border-stone-300"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))
          : null}
        <button
          type="button"
          onClick={onExpand}
          className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
        >
          Expand
        </button>
        {strokes.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
          >
            Clear markup
          </button>
        ) : null}
      </div>
      <p className="font-mono text-xs text-stone-500">{item.filename}</p>
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={selectedForAi}
          disabled={pending}
          onChange={(event) => {
            const next = event.target.checked;
            setSelectedForAi(next);
            persist({ selectedForAi: next });
          }}
        />
        Select for AI
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-stone-600">Note</span>
        <input
          type="text"
          value={note}
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== savedNote) {
              persist({ note });
            }
          }}
          className="rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none ring-stone-400 focus:ring-2"
        />
      </label>
      {error ? <p className="text-xs text-amber-800">{error}</p> : null}
    </li>
  );
}
