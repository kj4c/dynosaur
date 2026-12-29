"use server";

import { revalidatePath } from "next/cache";

import { createGarment } from "@/lib/vault";

export type CreateGarmentFormState = {
  error: string | null;
  createdSlug: string | null;
};

export async function createGarmentAction(
  _prevState: CreateGarmentFormState,
  formData: FormData,
): Promise<CreateGarmentFormState> {
  const name = String(formData.get("name") ?? "");
  const result = await createGarment(name);

  if (!result.ok) {
    return { error: result.error, createdSlug: null };
  }

  revalidatePath("/");
  return { error: null, createdSlug: result.slug };
}
