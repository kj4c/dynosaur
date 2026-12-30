import { readBlankImage } from "@/lib/vault/blanks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ style: string; color: string; view: string }> },
) {
  const { style, color, view } = await context.params;
  const image = await readBlankImage({ style, color, view });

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
