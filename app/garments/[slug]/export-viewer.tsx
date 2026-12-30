"use client";

import { useMemo, useState } from "react";

import type { GarmentVersionCard } from "@/lib/vault";

import { VersionTimeline } from "./version-timeline";

const SWATCHES = [
  { id: "transparent", label: "Grid", color: null },
  { id: "white", label: "White", color: "#ffffff" },
  { id: "black", label: "Black", color: "#111111" },
  { id: "charcoal", label: "Charcoal", color: "#36454f" },
  { id: "cream", label: "Cream", color: "#f3ead7" },
  { id: "navy", label: "Navy", color: "#1e3a5f" },
] as const;

type ExportViewerProps = {
  slug: string;
  versions: GarmentVersionCard[];
};

function imageUrl(
  slug: string,
  folder: "exports" | "history",
  filename: string,
) {
  return `/api/garments/${slug}/${folder}/${encodeURIComponent(filename)}`;
}

export function ExportViewer({ slug, versions }: ExportViewerProps) {
  const current = versions.find((version) => version.kind === "current") ?? null;
  const history = versions.filter((version) => version.kind === "history");
  const [selectedId, setSelectedId] = useState(current?.id ?? history[0]?.id ?? null);
  const [compareId, setCompareId] = useState(history[0]?.id ?? "");
  const [swatch, setSwatch] = useState<(typeof SWATCHES)[number]["id"]>(
    "transparent",
  );
  const [compare, setCompare] = useState(false);
  const [position, setPosition] = useState(50);

  const selected =
    versions.find((version) => version.id === selectedId) ?? current ?? history[0] ?? null;
  const compareVersion = useMemo(() => {
    if (selected?.kind === "history") {
      return selected;
    }
    return history.find((version) => version.id === compareId) ?? history[0] ?? null;
  }, [compareId, history, selected]);

  const swatchChoice = SWATCHES.find((item) => item.id === swatch) ?? SWATCHES[0];
  const backdropStyle =
    swatchChoice.color === null
      ? {
          backgroundColor: "#f5f5f4",
          backgroundImage:
            "linear-gradient(45deg, #d6d3d1 25%, transparent 25%), linear-gradient(-45deg, #d6d3d1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d6d3d1 75%), linear-gradient(-45deg, transparent 75%, #d6d3d1 75%)",
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0",
        }
      : { backgroundColor: swatchChoice.color };

  if (!selected) {
    return (
      <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-sm text-stone-600">
        No PNG export yet. Drop a transparent PNG here or into this garment&apos;s
        exports folder.
      </p>
    );
  }

  const comparePartner =
    selected.kind === "history" ? current : compareVersion;
  const viewingSrc = imageUrl(slug, selected.folder, selected.filename);
  const partnerSrc = comparePartner
    ? imageUrl(slug, comparePartner.folder, comparePartner.filename)
    : null;
  const showCompare = Boolean(
    compare && partnerSrc && comparePartner && comparePartner.id !== selected.id,
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSwatch(item.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                swatch === item.id
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-300 bg-white text-stone-700"
              }`}
            >
              {item.label}
            </button>
          ))}
          {history.length > 0 ? (
            <div className="ml-auto flex items-center gap-2">
              {compare ? (
                <label className="flex items-center text-xs text-stone-600">
                  <span className="sr-only">Compare current with</span>
                  <select
                    value={
                      selected.kind === "history"
                        ? selected.id
                        : (compareVersion?.id ?? "")
                    }
                    onChange={(event) => {
                      const nextId = event.target.value;
                      setCompareId(nextId);
                      if (selected.kind === "history") {
                        setSelectedId(nextId);
                      }
                    }}
                    className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs text-stone-700"
                  >
                    {history.map((version) => (
                      <option key={version.id} value={version.id}>
                        {version.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <button
                type="button"
                onClick={() => setCompare((value) => !value)}
                className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
              >
                {compare ? "Show current only" : "Compare versions"}
              </button>
            </div>
          ) : null}
        </div>

        <div
          className="relative overflow-hidden rounded-2xl border border-stone-200"
          style={backdropStyle}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={viewingSrc}
            alt={`${selected.label} ${selected.filename}`}
            className="mx-auto max-h-[32rem] w-full object-contain"
          />
          {showCompare && partnerSrc ? (
            <>
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${position}%` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={partnerSrc}
                  alt={`${comparePartner?.label ?? "Previous"} ${comparePartner?.filename ?? ""}`}
                  className="h-full max-h-[32rem] w-full object-contain"
                  style={{ width: "100%" }}
                />
              </div>
              <div
                className="absolute inset-y-0 w-0.5 bg-white shadow"
                style={{ left: `${position}%` }}
              />
              <label className="absolute inset-x-3 bottom-3 z-10 flex flex-col gap-1 rounded-xl bg-white/90 px-3 py-2 text-xs text-stone-600 shadow">
                Before / After
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={position}
                  onChange={(event) => setPosition(Number(event.target.value))}
                />
              </label>
            </>
          ) : null}
        </div>

        <p className="font-mono text-xs text-stone-500">
          Viewing {selected.label}: {selected.filename}
          {showCompare && comparePartner
            ? ` · comparing with ${comparePartner.filename}`
            : ""}
        </p>
      </div>

      <aside className="lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
        <VersionTimeline
          slug={slug}
          versions={versions}
          selectedId={selected.id}
          onSelect={(id) => {
            setSelectedId(id);
            if (id !== "current") {
              setCompareId(id);
            }
          }}
        />
      </aside>
    </div>
  );
}
