import {
  asPerformance,
  readWorkoutRecord,
  type RetainedWorkout,
  type WorkoutHistoryRecord,
} from "./scheduledWorkouts";
import type { Exercise } from "./src/domain/training";

export type ProgressSource = {
  entry: RetainedWorkout;
  record: WorkoutHistoryRecord | null;
};

export function readProgressHistory(
  entries: RetainedWorkout[],
): ProgressSource[] {
  return entries.flatMap((entry) =>
    entry.day.workout
      ? [{ entry, record: readWorkoutRecord(entry.day.workout) }]
      : [],
  );
}

export function progressPeriod(year: number, today: Date, yearToDate: boolean) {
  const cutoff = yearToDate
    ? new Date(
        year,
        today.getMonth(),
        Math.min(
          today.getDate(),
          new Date(year, today.getMonth() + 1, 0).getDate(),
        ),
        12,
      )
    : new Date(year, 11, 31, 12);
  return {
    year,
    cutoff,
    end: [year, cutoff.getMonth() + 1, cutoff.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-"),
    start: String(year) + "-01-01",
  };
}

export function monthlyProgressPeriod(month: Date, today: Date) {
  const year = month.getFullYear();
  const index = month.getMonth();
  const lastDay = new Date(year, index + 1, 0, 12);
  const cutoff =
    lastDay > today &&
    today.getFullYear() === year &&
    today.getMonth() === index
      ? new Date(year, index, today.getDate(), 12)
      : lastDay;
  const key = (day: number) =>
    [year, index + 1, day]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  return { year, cutoff, start: key(1), end: key(cutoff.getDate()) };
}

export function summarizeProgress(
  history: ProgressSource[],
  catalog: readonly Exercise[],
  period: ReturnType<typeof progressPeriod>,
) {
  const groups = new Map<string, number>();
  const lifts = new Map<string, { name: string; bestGrams: number }>();
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  let scheduled = 0,
    finished = 0,
    complete = 0,
    workingSets = 0;
  for (const { entry, record } of history) {
    if (entry.date < period.start || entry.date > period.end) continue;
    const optional = entry.day.workout?.optional;
    if (!optional) scheduled++;
    if (!record?.finish) continue;
    finished++;
    if (!optional && record.complete) complete++;
    const workout = record.snapshot ?? entry.day.workout;
    workout?.exercises.forEach((exercise, i) => {
      const catalogExercise = exercise.exerciseId
        ? catalogById.get(exercise.exerciseId)
        : undefined;
      const group =
        exercise.primaryMuscle ??
        catalogExercise?.primaryMuscle ??
        "Sin clasificar";
      record.log?.[i]?.forEach((reps, j) => {
        const target = exercise.targets[j];
        if (!target || target.kind === "warmup" || reps <= 0) return;
        workingSets++;
        groups.set(group, (groups.get(group) ?? 0) + 1);
        const performance = asPerformance(
          reps,
          record.actual?.[i]?.[j],
          target,
        );
        if (
          !exercise.exerciseId ||
          !performance.weightGrams ||
          performance.weightGrams <= 0
        )
          return;
        const bestGrams = Math.round(performance.weightGrams * (1 + reps / 30));
        const liftKey = JSON.stringify([
          exercise.exerciseId,
          exercise.equipmentId ?? null,
        ]);
        const equipmentName = exercise.equipmentId
          ? (catalogExercise?.equipment?.find(
              (item) => item.id === exercise.equipmentId,
            )?.name ?? exercise.equipmentName)
          : (catalogExercise?.defaultEquipmentName ??
            (catalogExercise?.equipment?.length ? "Habitual" : undefined));
        if (bestGrams > (lifts.get(liftKey)?.bestGrams ?? 0))
          lifts.set(liftKey, {
            name:
              (catalogExercise?.name ?? exercise.name) +
              (equipmentName ? " · " + equipmentName : ""),
            bestGrams,
          });
      });
    });
  }
  return { scheduled, finished, complete, workingSets, groups, lifts };
}
