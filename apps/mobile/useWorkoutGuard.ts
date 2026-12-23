import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { read, write } from "./sessionStore";
import { classifyGymPosition, type GymSettings } from "./gymSettings";

const key = "gym-ghost:workout-guard:v1";
const reminderMs = 2 * 60 * 60 * 1000;
const graceMs = 2 * 60 * 1000;
export type GuardSession = {
  key: string;
  start: number;
  name: string;
  date: string;
  hasSeries: boolean;
};
export type GuardNotice = {
  kind: "reminder" | "exit" | "closed";
  session: GuardSession;
};
type RecordState = {
  inside?: boolean;
  gymIdentity?: string;
  snoozeUntil?: number;
};

function identity(session: GuardSession) {
  return session.key + ":" + session.start;
}
function readState(session: GuardSession): RecordState {
  try {
    return JSON.parse(read(key) || "{}")[identity(session)] ?? {};
  } catch {
    return {};
  }
}
function saveState(session: GuardSession, patch: Partial<RecordState>) {
  try {
    const all = JSON.parse(read(key) || "{}");
    all[identity(session)] = { ...all[identity(session)], ...patch };
    write(JSON.stringify(all), key);
  } catch {}
}
function visible() {
  return (
    Platform.OS !== "web" || globalThis.document?.visibilityState !== "hidden"
  );
}

export default function useWorkoutGuard(
  settings: GymSettings,
  getSession: () => GuardSession | undefined,
  autoFinish: (session: GuardSession) => boolean,
) {
  const [notice, setNotice] = useState<GuardNotice | null>(null);
  const latest = useRef({ getSession, autoFinish });
  useEffect(() => {
    latest.current = { getSession, autoFinish };
  }, [getSession, autoFinish]);
  useEffect(() => {
    let disposed = false,
      outsideSince: number | null = null,
      outsideId = "",
      locating = false;
    let lastLocation = 0;
    function evaluate() {
      if (disposed || !visible()) {
        outsideSince = null;
        return;
      }
      const session = latest.current.getSession();
      if (!session) {
        outsideSince = null;
        setNotice((old) => (old?.kind === "closed" ? old : null));
        return;
      }
      const id = identity(session);
      setNotice((old) =>
        old && old.kind !== "closed" && identity(old.session) !== id
          ? null
          : old,
      );
      if (outsideId !== id) {
        outsideId = id;
        outsideSince = null;
        lastLocation = 0;
      }
      const now = Date.now();
      const state = readState(session);
      if (
        settings.remindAfterTwoHours &&
        now - session.start >= reminderMs &&
        now >= (state.snoozeUntil ?? 0)
      )
        setNotice((old) => old ?? { kind: "reminder", session });
      if (
        !settings.location ||
        settings.exitMode === "off" ||
        Platform.OS !== "web" ||
        !globalThis.navigator?.geolocation ||
        locating ||
        now - lastLocation < 30000
      )
        return;
      const gym = settings.location;
      const gymIdentity = [
        gym.latitude,
        gym.longitude,
        settings.radiusMeters,
      ].join(":");
      locating = true;
      lastLocation = now;
      globalThis.navigator.geolocation.getCurrentPosition(
        (position) => {
          locating = false;
          if (disposed || !visible()) {
            outsideSince = null;
            return;
          }
          const active = latest.current.getSession();
          if (!active || identity(active) !== id) {
            outsideSince = null;
            return;
          }
          const classification = classifyGymPosition(
            gym,
            position.coords,
            settings.radiusMeters,
          );
          if (classification === "inside") {
            outsideSince = null;
            saveState(active, { inside: true, gymIdentity });
            return;
          }
          if (
            classification === "uncertain" ||
            !readState(active).inside ||
            readState(active).gymIdentity !== gymIdentity
          ) {
            outsideSince = null;
            return;
          }
          const at = Date.now();
          outsideSince ??= at;
          if (at - outsideSince < graceMs) return;
          saveState(active, { inside: false });
          outsideSince = null;
          if (
            settings.exitMode === "auto" &&
            active.hasSeries &&
            latest.current.autoFinish(active)
          )
            setNotice({ kind: "closed", session: active });
          else setNotice({ kind: "exit", session: active });
        },
        () => {
          locating = false;
          outsideSince = null;
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
      );
    }
    const timer = setInterval(evaluate, 5000);
    const initial = setTimeout(evaluate, 0);
    if (Platform.OS === "web")
      globalThis.document?.addEventListener("visibilitychange", evaluate);
    return () => {
      disposed = true;
      clearInterval(timer);
      clearTimeout(initial);
      if (Platform.OS === "web")
        globalThis.document?.removeEventListener("visibilitychange", evaluate);
    };
  }, [settings]);
  function dismiss() {
    if (notice && notice.kind !== "closed")
      saveState(notice.session, { snoozeUntil: Date.now() + 30 * 60 * 1000 });
    setNotice(null);
  }
  return { notice, dismiss };
}
