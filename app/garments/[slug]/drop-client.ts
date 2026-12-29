export async function uploadDroppedData(
  slug: string,
  folder: "inspo" | "exports",
  dataTransfer: DataTransfer,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const files = [...dataTransfer.files];
  const uri = dataTransfer.getData("text/uri-list");
  const html = dataTransfer.getData("text/html");
  const plain = dataTransfer.getData("text/plain");

  if (files.length === 0 && !uri && !html && !plain) {
    return { ok: false, error: "Drop an image file or image link." };
  }

  const payloads =
    files.length > 0
      ? files.map((file) => ({ file, uri: "", html: "", plain: "" }))
      : [{ file: null, uri, html, plain }];

  for (const payload of payloads) {
    const form = new FormData();
    form.set("folder", folder);
    if (payload.file) {
      form.set("file", payload.file);
    } else {
      form.set("uri", payload.uri);
      form.set("html", payload.html);
      form.set("url", payload.plain);
    }

    const response = await fetch(`/api/garments/${slug}/drop`, {
      method: "POST",
      body: form,
    });
    const result = (await response.json()) as { ok: boolean; error?: string };
    if (!response.ok || !result.ok) {
      return { ok: false, error: result.error ?? "Could not save that drop." };
    }
  }

  return { ok: true };
}
