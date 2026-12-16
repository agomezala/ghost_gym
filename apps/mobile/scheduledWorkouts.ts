import { read } from "./sessionStore";
import { targetForWeek, workoutsForWeek } from "./src/domain/planning";
import type {
  Exercise,
  MuscleGroup,
  Routine,
  SetTarget,
  TrainingCycle,
} from "./src/domain/training";

export type RetainedWorkout = { date: string; day: CalendarDay };

type Library = {
  exercises?: Exercise[];
  routines?: Routine[];
  cycles?: TrainingCycle[];
  planningInitialized?: boolean;
  retainedWorkouts?: RetainedWorkout[];
};
export type LoggedPerformance = {
  reps: number;
  weightGrams: number | null;
  rir: number | null;
};
export type ScheduledExercise = {
  id?: string;
  exerciseId?: string;
  primaryMuscle?: MuscleGroup;
  name: string;
  targets: SetTarget[];
  restSeconds: number | null;
  ghost?: LoggedPerformance[];
};
export type ScheduledWorkout = {
  id: string;
  routineId?: string;
  optional?: boolean;
  color?: string;
  name: string;
  exercises: ScheduledExercise[];
};
export type WorkoutHistoryRecord = {
  start?: number;
  finish?: number;
  complete?: boolean;
  log?: number[][];
  actual?: Record<number, { kg: string; rir: string }>[];
  snapshot?: ScheduledWorkout | null;
  acceptedLoads?: Record<string, number>;
};
export type CalendarDay = {
  cycle: TrainingCycle;
  week: number;
  workout?: ScheduledWorkout;
};

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

export function readAgenda() {
  let library: Library;
  try {
    library = JSON.parse(read("gym-ghost:routines:v1") || "{}");
  } catch {
    library = {};
  }
  const workouts = new Map<string, RetainedWorkout>();
  const dates = buildSchedule(library, workouts);
  for (const entry of library.retainedWorkouts ?? []) {
    const { date, day } = entry;
    const workout = day.workout;
    if (!workout) continue;
    const color =
      library.routines?.find((routine) => routine.id === workout.routineId)
        ?.color ?? workout.color;
    const retained = { ...day, workout: { ...workout, color } };
    dates.set(date, retained);
    workouts.set(workout.id, { date, day: retained });
  }
  const cycles = new Map(
    (library.cycles ?? []).map((cycle) => [cycle.id, cycle]),
  );
  for (const { day } of library.retainedWorkouts ?? []) {
    if (!cycles.has(day.cycle.id)) cycles.set(day.cycle.id, day.cycle);
  }
  return {
    cycles: [...cycles.values()],
    dates,
    workouts: [...workouts.values()],
    exercises: library.exercises ?? [],
    usesPlanning: !!library.planningInitialized || cycles.size > 0,
  };
}

export function retainRecordedWorkouts(
  library: Library,
  cycle: TrainingCycle,
): RetainedWorkout[] {
  const retained = new Map(
    (library.retainedWorkouts ?? []).map((entry) => [
      entry.day.workout?.id,
      entry,
    ]),
  );
  for (const [date, day] of buildSchedule({ ...library, cycles: [cycle] })) {
    if (!day.workout || retained.has(day.workout.id)) continue;
    const saved = read(workoutStorageKey(day.workout));
    if (saved && JSON.parse(saved)?.start)
      retained.set(day.workout.id, { date, day });
  }
  return [...retained.values()];
}

function buildSchedule(
  library: Library,
  workouts?: Map<string, RetainedWorkout>,
) {
  const cycles = (library.cycles ?? [])
    .slice()
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const dates = new Map<string, CalendarDay>();
  for (const cycle of cycles) {
    for (let week = 1; week <= cycle.weeks; week++) {
      const start = new Date(cycle.startsOn + "T12:00:00Z");
      for (let day = 0; day < 7; day++) {
        const date = new Date(start);
        date.setUTCDate(date.getUTCDate() + (week - 1) * 7 + day);
        const key = date.toISOString().slice(0, 10);
        if (!dates.get(key)?.workout) dates.set(key, { cycle, week });
      }
      for (const workout of workoutsForWeek(cycle, week)) {
        const routine = library.routines?.find(
          (r) => r.id === workout.routineId,
        );
        const version = routine?.versions.find(
          (v) => v.id === workout.routineVersionId,
        );
        if (!routine || !version?.exercises.length) continue;
        const progression =
          cycle.progression ??
          (version.progression === "undulating"
            ? { kind: "undulating", heavyWeekIncreasePercent: 0 }
            : { kind: "manual" });
        const day: CalendarDay = {
          cycle,
          week,
          workout: {
            id: workout.id,
            routineId: routine.id,
            optional: workout.optional ?? version.optional,
            color: routine.color,
            name: version.name,
            exercises: version.exercises.map((row) => ({
              id: row.id,
              exerciseId: row.exerciseId,
              primaryMuscle: library.exercises?.find(
                (item) => item.id === row.exerciseId,
              )?.primaryMuscle,
              name:
                library.exercises?.find((item) => item.id === row.exerciseId)
                  ?.name ?? "Ejercicio",
              restSeconds: row.restSeconds,
              targets: row.sets.map((target) =>
                targetForWeek(target, progression, week),
              ),
            })),
          },
        };
        dates.set(workout.localDate, day);
        workouts?.set(workout.id, { date: workout.localDate, day });
      }
    }
  }
  return dates;
}
export function workoutStorageKey(workout: ScheduledWorkout) {
  return "gym-ghost:planned:v1:" + workout.id;
}

export function readWorkoutRecord(
  workout: ScheduledWorkout,
): WorkoutHistoryRecord | null {
  try {
    return JSON.parse(read(workoutStorageKey(workout)) || "null");
  } catch {
    return null;
  }
}

export function asPerformance(
  reps: number,
  actual: { kg: string; rir: string } | undefined,
  target: SetTarget,
): LoggedPerformance {
  const numberOrNull = (value: string) =>
    value.trim() && Number.isFinite(Number(value)) ? Number(value) : null;
  const kg = actual ? numberOrNull(actual.kg) : null;
  return {
    reps,
    weightGrams: actual
      ? kg === null
        ? null
        : Math.round(kg * 1000)
      : target.weightGrams,
    rir: actual ? numberOrNull(actual.rir) : target.rir,
  };
}

function equivalent(a: ScheduledExercise, b: ScheduledExercise) {
  return (
    !!a.id &&
    a.id === b.id &&
    a.exerciseId === b.exerciseId &&
    a.targets.length === b.targets.length &&
    a.targets.every((target, i) => {
      const other = b.targets[i];
      return (
        target.id === other.id &&
        target.kind === other.kind &&
        target.minReps === other.minReps &&
        target.maxReps === other.maxReps &&
        target.rir === other.rir &&
        target.maxRir === other.maxRir
      );
    })
  );
}

export function prepareScheduledWorkout(
  day: CalendarDay | undefined,
  date: string,
  dates: ReadonlyMap<string, CalendarDay>,
): ScheduledWorkout | undefined {
  const workout = day?.workout;
  if (!day || !workout) return undefined;
  const saved = readWorkoutRecord(workout);
  if (saved?.start && saved.snapshot) return saved.snapshot;
  const prior = [...dates.entries()]
    .filter(([key, entry]) => key < date && entry.workout)
    .sort(([a], [b]) => b.localeCompare(a))
    .flatMap(([, entry]) => {
      const previous = entry.workout!;
      const record = readWorkoutRecord(previous);
      return record?.finish && (!saved?.start || record.finish <= saved.start)
        ? [
            {
              workout: record.snapshot ?? previous,
              record,
              cycleId: entry.cycle.id,
            },
          ]
        : [];
    });
  const double = day.cycle.progression?.kind === "double";
  return {
    ...workout,
    exercises: workout.exercises.map((item) => {
      let ghost: LoggedPerformance[] | undefined;
      let accepted: number | undefined;
      for (const entry of prior) {
        const index = entry.workout.exercises.findIndex((other) =>
          equivalent(item, other),
        );
        if (index < 0) continue;
        const source = entry.workout.exercises[index];
        const reps = entry.record.log?.[index];
        if (!ghost && reps?.length === source.targets.length)
          ghost = reps.map((count, i) =>
            asPerformance(
              count,
              entry.record.actual?.[index]?.[i],
              source.targets[i],
            ),
          );
        if (
          double &&
          accepted === undefined &&
          entry.cycleId === day.cycle.id &&
          item.id
        )
          accepted = entry.record.acceptedLoads?.[item.id];
        if (ghost && (!double || accepted !== undefined)) break;
      }
      const targets =
        accepted === undefined
          ? item.targets
          : item.targets.map((target) =>
              target.kind === "working"
                ? { ...target, weightGrams: accepted! }
                : target,
            );
      return { ...item, targets, ghost };
    }),
  };
}
