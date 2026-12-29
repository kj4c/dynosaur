export const FABRIC_OPTIONS = [
  "450gsm Cotton Fleece",
  "350gsm Cotton Fleece",
  "French Terry",
  "Jersey",
  "Ripstop Nylon",
] as const;

export const PRINT_OPTIONS = [
  "Puff Print",
  "Screen Print",
  "DTG",
  "Embroidery",
] as const;

const COMBO_TIPS: Record<string, string> = {
  "450gsm Cotton Fleece|Puff Print":
    "Puff print sits up off heavy fleece and stays readable on a boxy blank.",
  "450gsm Cotton Fleece|Embroidery":
    "Embroidery holds well on heavy fleece; keep type large so stitches don't fill in.",
  "350gsm Cotton Fleece|Puff Print":
    "Midweight fleece still supports puff, but keep the print from getting too dense.",
  "Jersey|Screen Print":
    "Screen print stays crisp on smoother jersey with less texture fight.",
  "Jersey|DTG":
    "DTG works best on cotton jersey with a stable print area and little stretch.",
  "French Terry|Screen Print":
    "French terry takes screen print well if the loops are tight and the ink sits evenly.",
  "Ripstop Nylon|Embroidery":
    "Embroidery is usually safer than heavy ink on ripstop, which can resist DTG and puff.",
};

export function tipForCombo(
  fabric: string | null,
  print: string | null,
): string | null {
  if (!fabric || !print) {
    return null;
  }
  return (
    COMBO_TIPS[`${fabric}|${print}`] ??
    `${print} on ${fabric}: test a strike-off before the full sample run.`
  );
}

export function optionsWithCurrent(
  options: readonly string[],
  current: string | null,
): string[] {
  if (current && !options.includes(current)) {
    return [current, ...options];
  }
  return [...options];
}
