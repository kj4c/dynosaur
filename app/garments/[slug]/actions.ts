"use server";

import { revalidatePath } from "next/cache";

import {
  updateColorwayPresets,
  updateGarmentFields,
  updateInspoItem,
  updateVersionNote,
} from "@/lib/vault";

export async function updateInspoAction(
  slug: string,
  filename: string,
  patch: { note?: string; selectedForAi?: boolean },
) {
  const result = await updateInspoItem({
    slug,
    filename,
    note: patch.note,
    selectedForAi: patch.selectedForAi,
  });

  if (result.ok) {
    revalidatePath(`/garments/${slug}`);
  }

  return result;
}

export async function updateGarmentFieldsAction(
  slug: string,
  patch: { status?: string; fabric?: string | null; print?: string | null },
) {
  const result = await updateGarmentFields({
    slug,
    status: patch.status,
    fabric: patch.fabric,
    print: patch.print,
  });

  if (result.ok) {
    revalidatePath(`/garments/${slug}`);
    revalidatePath("/");
  }

  return result;
}

export async function updateVersionNoteAction(
  slug: string,
  versionId: string,
  note: string,
) {
  const result = await updateVersionNote({
    slug,
    versionId,
    note,
  });

  if (result.ok) {
    revalidatePath(`/garments/${slug}`);
  }

  return result;
}

export async function updateColorwayPresetsAction(
  slug: string,
  colorways: unknown,
) {
  const result = await updateColorwayPresets({
    slug,
    colorways,
  });

  if (result.ok) {
    revalidatePath(`/garments/${slug}`);
  }

  return result;
}
