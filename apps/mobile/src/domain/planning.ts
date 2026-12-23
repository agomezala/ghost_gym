import type {
  CycleProgression,
  LocalDate,
  RecordedSet,
  PlannedWorkout,
  ProgressionTemplate,
  SetTarget,
  TrainingCycle,
} from "./training";

export const progressionTemplates: {
  id: ProgressionTemplate;
  label: string;
  summary: string;
}[] = [
  {
    id: "manual",
    label: "Básica",
    summary: "Mantiene los objetivos de la rutina.",
  },
  {
    id: "double",
    label: "Doble progresión",
    summary:
      "Sugiere una subida cuando completas el máximo de reps en todas las series de trabajo con el RIR indicado.",
  },
  {
    id: "undulating",
    label: "Ondulante",
    summary:
      "En las semanas pares reduce el rango en dos reps y sube el peso base según el porcentaje elegido.",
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
        optional: day.optional,
      };
    })
    .sort((a, b) => a.localDate.localeCompare(b.localDate));
}

export function targetForWeek(
  target: SetTarget,
  progression: CycleProgression,
  week: number,
): SetTarget {
  if (
    progression.kind !== "undulating" ||
    week % 2 !== 0 ||
    target.kind === "warmup"
  )
    return target;
  return {
    ...target,
    minReps: Math.max(1, target.minReps - 2),
    maxReps: Math.max(1, target.maxReps - 2),
    weightGrams:
      target.weightGrams === null
        ? null
        : Math.round(
            target.weightGrams *
              (1 + progression.heavyWeekIncreasePercent / 100),
          ),
  };
}

// A cycle evaluates its own goal independently from the Ghost result.
export function progressionGoalMet(
  progression: CycleProgression,
  targets: readonly SetTarget[],
  records: readonly RecordedSet[],
) {
  const relevant = targets.filter((target) =>
    progression.kind === "double"
      ? target.kind === "working"
      : target.kind !== "warmup",
  );
  if (!relevant.length) return false;
  const byTarget = new Map(records.map((record) => [record.targetId, record]));
  return relevant.every((target) => {
    const record = byTarget.get(target.id);
    return (
      !!record &&
      record.kind === target.kind &&
      record.reps >=
        (progression.kind === "double" ? target.maxReps : target.minReps) &&
      (target.rir === null || (record.rir !== null && record.rir >= target.rir))
    );
  });
}

export function commonWorkingWeight(
  targets: readonly SetTarget[],
  records: readonly RecordedSet[],
) {
  const working = targets.filter((target) => target.kind === "working");
  if (!working.length) return null;
  const byTarget = new Map(records.map((record) => [record.targetId, record]));
  const first = byTarget.get(working[0].id)?.weightGrams;
  if (
    !first ||
    !working.every((target) => byTarget.get(target.id)?.weightGrams === first)
  )
    return null;
  return first;
}

// The caller supplies the targets and sets from one finished occurrence of the exercise.
export function suggestDoubleProgression(
  progression: CycleProgression,
  targets: readonly SetTarget[],
  records: readonly RecordedSet[],
) {
  if (progression.kind !== "double" || progression.incrementGrams <= 0)
    return null;
  const workingTargets = targets.filter((target) => target.kind === "working");
  if (!workingTargets.length) return null;
  const byTarget = new Map(records.map((record) => [record.targetId, record]));
  const first = byTarget.get(workingTargets[0].id);
  if (!first?.weightGrams) return null;
  const weightGrams = first.weightGrams;
  if (
    !workingTargets.every((target) => {
      const record = byTarget.get(target.id);
      return (
        record?.kind === "working" &&
        record.weightGrams === weightGrams &&
        record.reps >= target.maxReps &&
        (target.rir === null ||
          (record.rir !== null && record.rir >= target.rir))
      );
    })
  )
    return null;
  return {
    previousWeightGrams: weightGrams,
    suggestedWeightGrams: weightGrams + progression.incrementGrams,
  };
}
