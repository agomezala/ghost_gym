import { read, write } from "./sessionStore";

const key = "gym-ghost:gym:v1";
export type GymSettings = {
  name: string;
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
    source?: "manual";
  } | null;
  radiusMeters: number;
  exitMode: "off" | "ask" | "auto";
  remindAfterTwoHours: boolean;
};
export const defaultGymSettings: GymSettings = {
  name: "",
  location: null,
  radiusMeters: 150,
  exitMode: "off",
  remindAfterTwoHours: true,
};

export function readGymSettings(): GymSettings {
  try {
    return { ...defaultGymSettings, ...JSON.parse(read(key) || "null") };
  } catch {
    return defaultGymSettings;
  }
}
export function saveGymSettings(settings: GymSettings) {
  write(JSON.stringify(settings), key);
}

export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) {
  const rad = Math.PI / 180;
  const lat = (b.latitude - a.latitude) * rad;
  const lon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(lon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function classifyGymPosition(
  location: NonNullable<GymSettings["location"]>,
  point: { latitude: number; longitude: number; accuracy: number },
  radius: number,
) {
  if (
    !Number.isFinite(location.accuracy) ||
    location.accuracy < 0 ||
    location.accuracy > Math.min(75, radius / 2) ||
    !Number.isFinite(point.accuracy) ||
    point.accuracy < 0 ||
    point.accuracy > Math.min(75, radius / 2)
  )
    return "uncertain";
  const distance = distanceMeters(location, point);
  const uncertainty = Math.max(point.accuracy, location.accuracy);
  if (distance + uncertainty <= radius) return "inside";
  if (distance - uncertainty > radius) return "outside";
  return "uncertain";
}
