"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";

import {
  FABRIC_OPTIONS,
  PRINT_OPTIONS,
  optionsWithCurrent,
  tipForCombo,
} from "@/lib/vault/catalog";
import { GARMENT_STATUSES, type GarmentStatus } from "@/lib/vault/schema";

import { updateGarmentFieldsAction } from "./actions";

type GarmentFieldsProps = {
  slug: string;
  status: GarmentStatus;
  fabric: string | null;
  print: string | null;
  disabled?: boolean;
};

function displayValue(value: string, fallback: string) {
  return value.trim().length > 0 ? value : fallback;
}

export function GarmentFields({
  slug,
  status,
  fabric,
  print,
  disabled = false,
}: GarmentFieldsProps) {
  const [currentStatus, setCurrentStatus] = useState(status);
  const [currentFabric, setCurrentFabric] = useState(fabric ?? "");
  const [currentPrint, setCurrentPrint] = useState(print ?? "");
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLElement>(null);
  const panelId = useId();

  const fabricOptions = optionsWithCurrent(FABRIC_OPTIONS, fabric);
  const printOptions = optionsWithCurrent(PRINT_OPTIONS, print);
  const tip = tipForCombo(
    currentFabric.length > 0 ? currentFabric : null,
    currentPrint.length > 0 ? currentPrint : null,
  );

  const summary = [
    currentStatus,
    displayValue(currentFabric, "Fabric not set"),
    displayValue(currentPrint, "Print not set"),
  ].join(" · ");

  useEffect(() => {
    if (!open) {
      return;
    }

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function persist(patch: {
    status?: string;
    fabric?: string | null;
    print?: string | null;
  }) {
    startTransition(async () => {
      const result = await updateGarmentFieldsAction(slug, patch);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
    });
  }

  return (
    <section ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-left text-sm shadow-sm hover:border-stone-400"
      >
        <span className="min-w-0 truncate capitalize text-stone-800">{summary}</span>
        <span className="shrink-0 text-xs font-medium text-stone-500">
          {open ? "Hide details" : "Edit details"}
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          className="absolute left-0 right-0 z-20 mt-2 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-lg sm:grid-cols-3"
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-stone-600">Status</span>
            <select
              value={currentStatus}
              disabled={disabled || pending}
              onChange={(event) => {
                const next = event.target.value as GarmentStatus;
                setCurrentStatus(next);
                persist({ status: next });
              }}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 capitalize"
            >
              {GARMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-stone-600">Fabric</span>
            <select
              value={currentFabric}
              disabled={disabled || pending}
              onChange={(event) => {
                const next = event.target.value;
                setCurrentFabric(next);
                persist({ fabric: next.length > 0 ? next : null });
              }}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2"
            >
              <option value="">Not set</option>
              {fabricOptions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="text-stone-600">Print</span>
            <select
              value={currentPrint}
              disabled={disabled || pending}
              onChange={(event) => {
                const next = event.target.value;
                setCurrentPrint(next);
                persist({ print: next.length > 0 ? next : null });
              }}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2"
            >
              <option value="">Not set</option>
              {printOptions.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          {tip ? (
            <p className="text-xs leading-5 text-stone-600 sm:col-span-3">{tip}</p>
          ) : null}
          {error ? (
            <p className="text-xs text-amber-800 sm:col-span-3">{error}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
