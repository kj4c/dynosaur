import { saveInspoAnnotations } from "@/lib/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string; filename: string }> },
) {
  const { slug, filename } = await context.params;
  const decoded = decodeURIComponent(filename);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Annotation payload was invalid." },
      { status: 400 },
    );
  }

  const strokes =
    body && typeof body === "object" && "strokes" in body
      ? (body as { strokes: unknown }).strokes
      : null;

  const result = await saveInspoAnnotations({
    slug,
    filename: decoded,
    strokes,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
