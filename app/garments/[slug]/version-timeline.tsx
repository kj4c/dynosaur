"use client";

import { useEffect, useState, useTransition } from "react";

import type { GarmentVersionCard } from "@/lib/vault";

import { updateVersionNoteAction } from "./actions";

type VersionTimelineProps = {
  slug: string;
  versions: GarmentVersionCard[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function VersionTimeline({
  slug,
  versions,
  selectedId,
  onSelect,
}: VersionTimelineProps) {
  if (versions.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-stone-100/80 p-3">
      <h2 className="px-1 text-sm font-medium text-stone-700">Version history</h2>
      <p className="px-1 text-xs text-stone-500">Click a version to view it.</p>
      <ul className="flex flex-col gap-3">
        {versions.map((version) => (
          <VersionRow
            key={version.id}
            slug={slug}
            version={version}
            selected={selectedId === version.id}
            onSelect={onSelect}
          />
        ))}
      </ul>
    </section>
  );
}

function VersionRow({
  slug,
  version,
  selected,
  onSelect,
}: {
  slug: string;
  version: GarmentVersionCard;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const [note, setNote] = useState(version.note);
  const [savedNote, setSavedNote] = useState(version.note);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function persist(nextNote: string) {
    startTransition(async () => {
      const result = await updateVersionNoteAction(slug, version.id, nextNote);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSavedNote(nextNote);
      setError(null);
    });
  }

  useEffect(() => {
    if (note === savedNote) {
      return;
    }
    const timeout = window.setTimeout(() => {
      persist(note);
    }, 400);
    return () => window.clearTimeout(timeout);
    // persist closes over the latest slug/version id; note changes are the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, savedNote]);

  return (
    <li
      className={`rounded-2xl border bg-white shadow-sm ${
        selected
          ? "border-stone-900"
          : "border-stone-200 hover:border-stone-400"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(version.id)}
        aria-pressed={selected}
        className="flex w-full cursor-pointer items-start justify-between gap-3 rounded-t-2xl px-4 py-3 text-left hover:bg-stone-50"
      >
        <span>
          <span className="block text-sm font-medium text-stone-800">
            {version.label}
          </span>
          <span className="block break-all font-mono text-xs text-stone-500">
            {version.filename}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs font-medium text-stone-700">
            {selected ? "Viewing" : "View"}
          </span>
          {version.timestamp ? (
            <span className="text-xs text-stone-500">
              {version.timestamp.replace("T", " ").replace(/\.\d+Z$/, " UTC")}
            </span>
          ) : null}
        </span>
      </button>
      <label className="flex flex-col gap-1 px-4 pb-4 text-sm">
        <span className="text-stone-600">Note</span>
        <input
          type="text"
          value={note}
          maxLength={500}
          placeholder="widened chest print 15%"
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== savedNote) {
              persist(note);
            }
          }}
          className="cursor-text rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none ring-stone-400 focus:ring-2"
        />
      </label>
      {error ? <p className="px-4 pb-4 text-xs text-amber-800">{error}</p> : null}
    </li>
  );
}
