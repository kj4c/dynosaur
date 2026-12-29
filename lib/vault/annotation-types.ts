export type InspoPoint = {
  x: number;
  y: number;
};

export type InspoStroke = {
  color: string;
  width: number;
  points: InspoPoint[];
};

export const INSPO_PEN_COLORS = ["#ef4444", "#111111", "#f59e0b", "#2563eb"] as const;

export function isInspoStroke(value: unknown): value is InspoStroke {
  if (!value || typeof value !== "object") {
    return false;
  }
  const stroke = value as InspoStroke;
  return (
    typeof stroke.color === "string" &&
    stroke.color.length > 0 &&
    stroke.color.length <= 32 &&
    typeof stroke.width === "number" &&
    Number.isFinite(stroke.width) &&
    stroke.width > 0 &&
    stroke.width <= 24 &&
    Array.isArray(stroke.points) &&
    stroke.points.length > 0 &&
    stroke.points.length <= 4000 &&
    stroke.points.every(
      (point) =>
        point &&
        typeof point.x === "number" &&
        typeof point.y === "number" &&
        Number.isFinite(point.x) &&
        Number.isFinite(point.y) &&
        point.x >= 0 &&
        point.x <= 1 &&
        point.y >= 0 &&
        point.y <= 1,
    )
  );
}
