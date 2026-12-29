"use client";

import { useState, useTransition } from "react";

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
  const [pending, startTransition] = useTransition();

  const fabricOptions = optionsWithCurrent(FABRIC_OPTIONS, fabric);
  const printOptions = optionsWithCurrent(PRINT_OPTIONS, print);
  const tip = tipForCombo(
    currentFabric.length > 0 ? currentFabric : null,
    currentPrint.length > 0 ? currentPrint : null,
  );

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
    <section className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-3">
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
    </section>
  );
}
