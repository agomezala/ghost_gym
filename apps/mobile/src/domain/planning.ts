import type {
  LocalDate,
  PlannedWorkout,
  ProgressionTemplate,
  SetTarget,
  TrainingCycle,
} from "./training";

export const progressionTemplates: {
  id: ProgressionTemplate;
  label: string;
  summary: string;
  count: string;
  min: string;
  max: string;
  rir: string;
}[] = [
  {
    id: "manual",
    label: "Básica",
    summary: "Tú defines todos los objetivos.",
    count: "3",
    min: "8",
    max: "12",
    rir: "2",
  },
  {
    id: "double",
    label: "Doble progresión",
    summary:
      "Empieza con 3 × 6–10 a RIR 2. Cuando completes el máximo en todas las series, puedes subir el peso.",
    count: "3",
    min: "6",
    max: "10",
    rir: "2",
  },
  {
    id: "undulating",
    label: "Ondulante",
    summary:
      "Alterna cada semana entre el rango base y dos repeticiones menos. El peso indicado es de referencia.",
    count: "3",
    min: "8",
    max: "12",
    rir: "2",
  },
];

export function asLocalDate(value: string): LocalDate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T12:00:00Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return null;
  return value as LocalDate;
}

export function localToday(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((value) => String(value).padStart(2, "0"))
    .join("-");
}

export function workoutsForWeek(
  cycle: TrainingCycle,
  week: number,
): PlannedWorkout[] {
  if (week < 1 || week > cycle.weeks) return [];
  const start = new Date(cycle.startsOn + "T12:00:00Z");
  const firstWeekday = (start.getUTCDay() + 6) % 7;
  return cycle.days
    .map((day) => {
      const date = new Date(start);
      date.setUTCDate(
        date.getUTCDate() +
          (week - 1) * 7 +
          ((day.weekday - firstWeekday + 7) % 7),
      );
      const localDate = date.toISOString().slice(0, 10) as LocalDate;
      return {
        id: cycle.id + ":" + localDate,
        localDate,
        routineId: day.routineId,
        routineVersionId: day.routineVersionId,
      };
    })
    .sort((a, b) => a.localDate.localeCompare(b.localDate));
}

export function targetForWeek(
  target: SetTarget,
  progression: ProgressionTemplate | undefined,
  week: number,
): SetTarget {
  if (
    progression !== "undulating" ||
    week % 2 !== 0 ||
    target.kind === "warmup"
  )
    return target;
  return {
    ...target,
    minReps: Math.max(1, target.minReps - 2),
    maxReps: Math.max(1, target.maxReps - 2),
  };
}
