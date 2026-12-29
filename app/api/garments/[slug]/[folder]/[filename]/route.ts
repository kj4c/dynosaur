import { readGarmentImage } from "@/lib/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; folder: string; filename: string }> },
) {
  const { slug, folder, filename } = await context.params;
  const decodedFilename = decodeURIComponent(filename);
  const image = await readGarmentImage({
    slug,
    folder,
    filename: decodedFilename,
  });

  if (!image) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(Uint8Array.from(image.bytes), {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
