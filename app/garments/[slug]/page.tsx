import Link from "next/link";
import { notFound } from "next/navigation";

import { getGarmentDetail } from "@/lib/vault";

import { ColorwayMatrix } from "./colorway-matrix";
import { DetailTabs } from "./detail-tabs";
import { ExportViewer } from "./export-viewer";
import { GarmentFields } from "./garment-fields";
import { InspoGallery } from "./inspo-gallery";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATUS_STYLES = {
  idea: "bg-stone-200 text-stone-800",
  draft: "bg-amber-100 text-amber-900",
  final: "bg-emerald-100 text-emerald-900",
} as const;

export default async function GarmentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const garment = await getGarmentDetail(slug);

  if (!garment) {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-3">
        <Link href="/" className="text-sm text-stone-500 hover:text-stone-800">
          ← All garments
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-stone-500">
              Dynosaur
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {garment.name}
            </h1>
            <p className="mt-1 font-mono text-xs text-stone-500">{garment.slug}</p>
          </div>
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[garment.status]}`}
          >
            {garment.status}
          </span>
        </div>
        {garment.tags.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {garment.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-700"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
        {!garment.metaOk ? (
          <p className="text-xs text-amber-800">
            meta.json used safe defaults: {garment.metaIssues.join("; ")}
          </p>
        ) : null}
      </header>

      <GarmentFields
        slug={garment.slug}
        status={garment.status}
        fabric={garment.fabric}
        print={garment.print}
        disabled={!garment.metaOk}
      />

      <DetailTabs
        slug={garment.slug}
        viewer={<ExportViewer slug={garment.slug} versions={garment.versions} />}
        inspo={<InspoGallery slug={garment.slug} items={garment.inspo} />}
        colorways={
          <ColorwayMatrix
            slug={garment.slug}
            currentExport={garment.currentExport}
            presets={garment.colorways}
            disabled={!garment.metaOk}
          />
        }
      />
    </main>
  );
}
