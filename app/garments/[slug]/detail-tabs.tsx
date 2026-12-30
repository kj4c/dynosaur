"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { uploadDroppedData } from "./drop-client";

type DetailTab = "viewer" | "inspo" | "colorways";

type DetailTabsProps = {
  slug: string;
  viewer: ReactNode;
  inspo: ReactNode;
  colorways: ReactNode;
};

export function DetailTabs({ slug, viewer, inspo, colorways }: DetailTabsProps) {
  const router = useRouter();
  const [tab, setTab] = useState<DetailTab>("viewer");
  const [dragging, setDragging] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);

  async function handleDrop(dataTransfer: DataTransfer) {
    setDragging(false);
    const folder = tab === "inspo" ? "inspo" : "exports";
    const result = await uploadDroppedData(slug, folder, dataTransfer);
    if (!result.ok) {
      setDropError(result.error);
      return;
    }
    setDropError(null);
    router.refresh();
  }

  return (
    <div
      className="flex flex-col gap-4"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node)) {
          return;
        }
        setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        void handleDrop(event.dataTransfer);
      }}
    >
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("viewer")}
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            tab === "viewer"
              ? "bg-stone-900 text-white"
              : "bg-white text-stone-700 ring-1 ring-stone-300"
          }`}
        >
          Exports
        </button>
        <button
          type="button"
          onClick={() => setTab("inspo")}
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            tab === "inspo"
              ? "bg-stone-900 text-white"
              : "bg-white text-stone-700 ring-1 ring-stone-300"
          }`}
        >
          Inspo
        </button>
        <button
          type="button"
          onClick={() => setTab("colorways")}
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            tab === "colorways"
              ? "bg-stone-900 text-white"
              : "bg-white text-stone-700 ring-1 ring-stone-300"
          }`}
        >
          Colorways
        </button>
      </div>
      {dragging ? (
        <p className="rounded-2xl border border-dashed border-stone-900 bg-white p-4 text-sm text-stone-700">
          {tab === "inspo"
            ? "Drop to add this image to inspo."
            : "Drop a PNG to add it to exports."}
        </p>
      ) : null}
      {dropError ? <p className="text-xs text-amber-800">{dropError}</p> : null}
      {tab === "viewer" ? viewer : tab === "inspo" ? inspo : colorways}
    </div>
  );
}
