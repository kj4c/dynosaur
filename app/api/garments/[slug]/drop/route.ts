import { revalidatePath } from "next/cache";

import {
  MAX_DROP_BYTES,
  fetchRemoteImage,
  firstDroppedUrl,
  saveDroppedImage,
  type DropFolder,
} from "@/lib/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isDropFolder(value: string): value is DropFolder {
  return value === "inspo" || value === "exports";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const form = await request.formData();
  const folderValue = String(form.get("folder") ?? "");
  if (!isDropFolder(folderValue)) {
    return Response.json(
      { ok: false, error: "Drops are only allowed in inspo or exports." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  const url = firstDroppedUrl([
    String(form.get("url") ?? ""),
    String(form.get("uri") ?? ""),
    String(form.get("html") ?? ""),
  ]);

  try {
    let bytes: Buffer;
    let filename: string | undefined;

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_DROP_BYTES) {
        return Response.json(
          { ok: false, error: "Image is larger than 15 MB." },
          { status: 400 },
        );
      }
      bytes = Buffer.from(await file.arrayBuffer());
      filename = file.name;
    } else if (url) {
      const remote = await fetchRemoteImage(url);
      bytes = remote.bytes;
      filename = remote.filename;
    } else {
      return Response.json(
        { ok: false, error: "Drop an image file or image link." },
        { status: 400 },
      );
    }

    const saved = await saveDroppedImage({
      slug,
      folder: folderValue,
      bytes,
      filename,
    });
    if (!saved.ok) {
      return Response.json(saved, { status: 400 });
    }

    revalidatePath(`/garments/${slug}`);
    return Response.json(saved);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not save that drop.";
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
}
