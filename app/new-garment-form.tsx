"use client";

import { useActionState } from "react";

import {
  createGarmentAction,
  type CreateGarmentFormState,
} from "./actions";

const INITIAL_STATE: CreateGarmentFormState = {
  error: null,
  createdSlug: null,
};

export function NewGarmentForm() {
  const [state, formAction, pending] = useActionState(
    createGarmentAction,
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          <span className="font-medium text-stone-700">New garment</span>
          <input
            type="text"
            name="name"
            required
            maxLength={120}
            placeholder="Boxy charcoal hoodie"
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none ring-stone-400 focus:ring-2"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {pending ? "Creating…" : "+ New Garment"}
        </button>
      </div>
      {state.error ? (
        <p className="text-sm text-amber-800" aria-live="polite">
          {state.error}
        </p>
      ) : null}
      {state.createdSlug ? (
        <p className="text-sm text-emerald-800" aria-live="polite">
          Created {state.createdSlug}
        </p>
      ) : null}
    </form>
  );
}
