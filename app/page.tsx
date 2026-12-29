import Link from "next/link";

import { listGarments, type GarmentSummary } from "@/lib/vault";

import { NewGarmentForm } from "./new-garment-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATUS_STYLES: Record<GarmentSummary["status"], string> = {
  idea: "bg-stone-200 text-stone-800",
  draft: "bg-amber-100 text-amber-900",
  final: "bg-emerald-100 text-emerald-900",
};

function StatusPill({ status }: { status: GarmentSummary["status"] }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

function GarmentCard({ garment }: { garment: GarmentSummary }) {
  return (
    <Link href={`/garments/${garment.slug}`} className="block">
      <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-stone-400">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{garment.name}</h2>
            <p className="mt-1 font-mono text-xs text-stone-500">{garment.slug}</p>
          </div>
          <StatusPill status={garment.status} />
        </div>

        {garment.tags.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {garment.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-700"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-stone-500">No tags yet</p>
        )}

        {!garment.metaOk ? (
          <p className="mt-4 text-xs text-amber-800">
            meta.json used safe defaults: {garment.metaIssues.join("; ")}
          </p>
        ) : null}
      </article>
    </Link>
  );
}

export default async function DashboardPage() {
  const { vaultRoot, garments } = await listGarments();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-stone-500">
          Dynosaur
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Garments</h1>
        <p className="max-w-2xl text-sm leading-6 text-stone-600">
          Local-first folder viewer. Artwork stays in your vault. Create a
          garment folder here, then drop transparent PNG exports into its
          exports folder.
        </p>
        <p className="font-mono text-xs text-stone-500">{vaultRoot}</p>
      </header>

      <NewGarmentForm />

      {garments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-sm text-stone-600">
          No garment folders found yet.
        </p>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2">
          {garments.map((garment) => (
            <GarmentCard key={garment.slug} garment={garment} />
          ))}
        </section>
      )}
    </main>
  );
}
