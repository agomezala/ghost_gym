import { read, write } from "./sessionStore";
import {
  commonWorkingWeight,
  progressionGoalMet,
  suggestDoubleProgression,
  targetForWeek,
  workoutsForWeek,
} from "./src/domain/planning";
import type {
  CycleProgression,
  RecordedSet,
  Exercise,
  Equipment,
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
  workoutOverrides?: RetainedWorkout[];
};
export type LoggedPerformance = {
  reps: number;
  weightGrams: number | null;
  rir: number | null;
};
export type LoadRecommendation = {
  sourceWorkoutId: string;
  previousWeightGrams: number;
  suggestedWeightGrams: number;
  decision?: "accepted" | "dismissed";
};
export type ScheduledExercise = {
  id?: string;
  exerciseId?: string;
  primaryMuscle?: MuscleGroup;
  weightIncrementGrams?: number;
  name: string;
  equipmentId?: string;
  equipmentName?: string;
  targets: SetTarget[];
  restSeconds: number | null;
  ghost?: LoggedPerformance[];
  recommendation?: LoadRecommendation;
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
  notes?: string[];
  drafts?: number[];
  active?: number;
  end?: number;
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
  recoverWorkoutMove();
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
    if (!workout) {
      const previous = dates.get(date)?.workout;
      if (previous) workouts.delete(previous.id);
      dates.set(date, day);
      continue;
    }
    const color =
      library.routines?.find((routine) => routine.id === workout.routineId)
        ?.color ?? workout.color;
    const retained = {
      ...day,
      workout: { ...withCurrentExerciseDetails(workout, library), color },
    };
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

export function applyRoutineVersionToCycles(
  library: Library,
  routineId: string,
  versionId: string,
  fromDate: string,
) {
  const affected = (library.cycles ?? []).filter((cycle) =>
    cycle.days.some((day) => day.routineId === routineId),
  );
  const retained = new Map(
    (library.retainedWorkouts ?? []).map((entry) => [entry.date, entry]),
  );
  const overrides = new Map(
    (library.workoutOverrides ?? []).map((entry) => [entry.date, entry]),
  );
  for (const [date, day] of buildSchedule({ ...library, cycles: affected })) {
    if (day.workout?.routineId !== routineId) continue;
    if (retained.has(date) || overrides.has(date)) continue;
    if (readWorkoutRecord(day.workout)?.start)
      retained.set(date, { date, day });
    else if (date < fromDate) overrides.set(date, { date, day });
  }
  const cycles = (library.cycles ?? []).map((cycle) =>
    affected.some((item) => item.id === cycle.id)
      ? {
          ...cycle,
          days: cycle.days.map((day) =>
            day.routineId === routineId
              ? { ...day, routineVersionId: versionId }
              : day,
          ),
        }
      : cycle,
  );
  return {
    cycles,
    retainedWorkouts: [...retained.values()],
    workoutOverrides: [...overrides.values()],
  };
}

function withCurrentExerciseDetails(
  workout: ScheduledWorkout,
  library: Library,
): ScheduledWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((item) => {
      const exercise = library.exercises?.find(
        (entry) => entry.id === item.exerciseId,
      );
      return exercise
        ? {
            ...item,
            name: exercise.name,
            weightIncrementGrams: item.equipmentId
              ? (exercise.equipment?.find(
                  (option) => option.id === item.equipmentId,
                )?.weightIncrementGrams ?? item.weightIncrementGrams)
              : exercise.weightIncrementGrams,
          }
        : item;
    }),
  };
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
              weightIncrementGrams: library.exercises?.find(
                (item) => item.id === row.exerciseId,
              )?.weightIncrementGrams,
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
  for (const entry of library.workoutOverrides ?? []) {
    if (!cycles.some((cycle) => cycle.id === entry.day.cycle.id)) continue;
    const previous = dates.get(entry.date)?.workout;
    if (previous && !entry.day.workout) workouts?.delete(previous.id);
    const updated = entry.day.workout
      ? {
          ...entry.day,
          workout: withCurrentExerciseDetails(entry.day.workout, library),
        }
      : entry.day;
    dates.set(entry.date, updated);
    if (updated.workout)
      workouts?.set(updated.workout.id, { date: entry.date, day: updated });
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

export function effectiveProgression(
  progression: CycleProgression | undefined,
  item: ScheduledExercise,
): CycleProgression {
  if (progression?.kind === "double" && item.weightIncrementGrams)
    return { ...progression, incrementGrams: item.weightIncrementGrams };
  return progression ?? { kind: "manual" };
}

export function recordsForExercise(
  item: ScheduledExercise,
  reps: number[],
  actual: Record<number, { kg: string; rir: string }> | undefined,
  finish = 0,
): RecordedSet[] {
  return reps.flatMap((count, index) => {
    const target = item.targets[index];
    return target
      ? [
          {
            ...asPerformance(count, actual?.[index], target),
            targetId: target.id,
            id: target.id,
            kind: target.kind,
            recordedAt: new Date(finish).toISOString(),
          },
        ]
      : [];
  });
}

function sameSlot(a: ScheduledExercise, b: ScheduledExercise) {
  return (
    !!a.id &&
    a.id === b.id &&
    a.exerciseId === b.exerciseId &&
    a.equipmentId === b.equipmentId &&
    a.targets.length === b.targets.length &&
    a.targets.every(
      (target, i) =>
        target.id === b.targets[i].id && target.kind === b.targets[i].kind,
    )
  );
}

function equivalent(a: ScheduledExercise, b: ScheduledExercise) {
  return (
    !!a.id &&
    a.id === b.id &&
    a.exerciseId === b.exerciseId &&
    a.equipmentId === b.equipmentId &&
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

type LoadHistoryEntry = {
  workout: ScheduledWorkout;
  record: WorkoutHistoryRecord;
  cycleId: string;
  week: number;
};

function prefillExerciseWeights(
  item: ScheduledExercise,
  day: CalendarDay,
  progression: CycleProgression,
  history: readonly LoadHistoryEntry[],
): SetTarget[] {
  const sources = history.flatMap((entry) => {
    // Match the exact position first when the same exercise appears twice.
    const position = entry.workout.exercises.findIndex(
      (other) =>
        other.id === item.id &&
        other.exerciseId === item.exerciseId &&
        other.equipmentId === item.equipmentId,
    );
    const index =
      position >= 0
        ? position
        : item.exerciseId
          ? entry.workout.exercises.findIndex(
              (other) =>
                other.exerciseId === item.exerciseId &&
                other.equipmentId === item.equipmentId,
            )
          : -1;
    if (index < 0 || !entry.record.log?.[index]?.length) return [];
    const exercise = entry.workout.exercises[index];
    return [
      {
        exercise,
        records: recordsForExercise(
          exercise,
          entry.record.log[index],
          entry.record.actual?.[index],
          entry.record.finish,
        ),
        samePosition: position >= 0 && entry.cycleId === day.cycle.id,
        samePhase:
          progression.kind !== "undulating" || entry.week % 2 === day.week % 2,
      },
    ];
  });
  return item.targets.map((target, index) => {
    function recordedWeight(source: (typeof sources)[number]) {
      const byId = source.records.find(
        (record) =>
          record.targetId === target.id &&
          record.kind === target.kind &&
          record.weightGrams !== null,
      );
      if (byId) return byId.weightGrams;
      const matchingTarget = source.exercise.targets[index];
      const byPosition =
        matchingTarget?.kind === target.kind
          ? source.records.find(
              (record) =>
                record.targetId === matchingTarget.id &&
                record.weightGrams !== null,
            )
          : undefined;
      if (byPosition) return byPosition.weightGrams;
      // An added series with no prescribed load can start at the last recorded
      // weight of the same kind rather than pretending a different set is equivalent.
      if (target.weightGrams === null)
        return (
          source.records.findLast(
            (record) =>
              record.kind === target.kind && record.weightGrams !== null,
          )?.weightGrams ?? null
        );
      return null;
    }
    const preferred = sources.find(
      (source) =>
        source.samePosition &&
        source.samePhase &&
        recordedWeight(source) !== null,
    );
    if (
      preferred &&
      (progression.kind !== "undulating" || target.weightGrams === null)
    )
      return { ...target, weightGrams: recordedWeight(preferred) };
    if (target.weightGrams !== null) return target;
    const fallback =
      sources.find(
        (source) => source.samePhase && recordedWeight(source) !== null,
      ) ?? sources.find((source) => recordedWeight(source) !== null);
    return fallback
      ? { ...target, weightGrams: recordedWeight(fallback) }
      : target;
  });
}

export function prepareScheduledWorkout(
  day: CalendarDay | undefined,
  date: string,
  dates: ReadonlyMap<string, CalendarDay>,
  equipmentChange?: {
    index: number;
    equipment: Equipment | undefined;
    defaultIncrementGrams?: number;
  },
): ScheduledWorkout | undefined {
  const workout = day?.workout;
  if (!day || !workout) return undefined;
  const saved = readWorkoutRecord(workout);
  if (!equipmentChange && saved?.start && saved.snapshot)
    return {
      ...saved.snapshot,
      exercises: saved.snapshot.exercises.map((item) => {
        const current = workout.exercises.find(
          (other) =>
            other.id === item.id && other.exerciseId === item.exerciseId,
        );
        return current
          ? {
              ...item,
              name: current.name,
              weightIncrementGrams: item.equipmentId
                ? item.weightIncrementGrams
                : current.weightIncrementGrams,
            }
          : item;
      }),
    };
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
              week: entry.week,
            },
          ]
        : [];
    });
  return {
    ...workout,
    exercises: workout.exercises.map((original, index) => {
      const changing = equipmentChange?.index === index;
      const option = changing ? equipmentChange.equipment : undefined;
      const item =
        changing && (option || original.equipmentId)
          ? {
              ...original,
              equipmentId: option?.id,
              equipmentName: option?.name,
              weightIncrementGrams:
                option?.weightIncrementGrams ??
                equipmentChange.defaultIncrementGrams,
              targets: original.targets.map((target) => ({
                ...target,
                weightGrams: null,
              })),
            }
          : original;
      const progression = effectiveProgression(day.cycle.progression, item);
      let ghost: LoggedPerformance[] | undefined;
      let previous:
        | {
            item: ScheduledExercise;
            records: RecordedSet[];
            entry: (typeof prior)[number];
          }
        | undefined;
      for (const entry of prior) {
        const index = entry.workout.exercises.findIndex((other) =>
          equivalent(item, other),
        );
        if (index >= 0 && !ghost) {
          const source = entry.workout.exercises[index];
          const reps = entry.record.log?.[index];
          if (reps?.length === source.targets.length)
            ghost = reps.map((count, i) =>
              asPerformance(
                count,
                entry.record.actual?.[index]?.[i],
                source.targets[i],
              ),
            );
        }
        if (
          !previous &&
          progression.kind !== "manual" &&
          entry.cycleId === day.cycle.id
        ) {
          const position = entry.workout.exercises.findIndex((other) =>
            progression.kind === "double"
              ? equivalent(item, other)
              : sameSlot(item, other),
          );
          if (position >= 0 && entry.record.log?.[position]?.length) {
            const source = entry.workout.exercises[position];
            previous = {
              item: source,
              records: recordsForExercise(
                source,
                entry.record.log[position],
                entry.record.actual?.[position],
                entry.record.finish,
              ),
              entry,
            };
          }
        }
        if (ghost && (progression.kind === "manual" || previous)) break;
      }
      let targets = prefillExerciseWeights(item, day, progression, prior);
      let recommendation: LoadRecommendation | undefined;
      if (previous) {
        const actualWeight = commonWorkingWeight(
          previous.item.targets,
          previous.records,
        );
        const description = progressionGoalMet(
          progression,
          previous.item.targets,
          previous.records,
        );
        const setWorkingWeight = (grams: number) =>
          (targets = targets.map((target) =>
            target.kind === "working"
              ? { ...target, weightGrams: grams }
              : target,
          ));
        if (progression.kind === "double" && actualWeight !== null) {
          // Keep the most recent performed load. Only a legacy explicitly accepted
          // increase from the previous release can already be applied here.
          setWorkingWeight(actualWeight);
          const proposal = suggestDoubleProgression(
            progression,
            previous.item.targets,
            previous.records,
          );
          const legacyAccepted = item.id
            ? previous.entry.record.acceptedLoads?.[item.id]
            : undefined;
          if (proposal && legacyAccepted === proposal.suggestedWeightGrams)
            setWorkingWeight(legacyAccepted);
          else if (proposal)
            recommendation = {
              sourceWorkoutId: previous.entry.workout.id,
              ...proposal,
            };
        }
        if (progression.kind === "undulating" && actualWeight !== null) {
          const planned = item.targets.find(
            (target) => target.kind === "working",
          )?.weightGrams;
          const heavyTransition =
            day.week % 2 === 0 && previous.entry.week % 2 !== 0;
          const desired =
            planned ??
            (heavyTransition
              ? Math.round(
                  actualWeight *
                    (1 + progression.heavyWeekIncreasePercent / 100),
                )
              : actualWeight);
          if (desired > actualWeight) {
            setWorkingWeight(actualWeight);
            if (description)
              recommendation = {
                sourceWorkoutId: previous.entry.workout.id,
                previousWeightGrams: actualWeight,
                suggestedWeightGrams: desired,
              };
          }
        }
      }
      return { ...item, targets, ghost, recommendation };
    }),
  };
}

const moveJournalKey = "gym-ghost:move-journal:v1";
type MoveJournal = { writes: { key: string; value: string }[] };

function recoverWorkoutMove() {
  const raw = read(moveJournalKey);
  if (!raw) return;
  const journal = JSON.parse(raw) as MoveJournal | null;
  if (!journal) return;
  for (const entry of journal.writes) write(entry.value, entry.key);
  write("null", moveJournalKey);
}

export function moveWorkoutExercise(
  sourceDate: string,
  destinationDate: string,
  index: number,
) {
  recoverWorkoutMove();
  if (sourceDate === destinationDate)
    throw Error("Elige dos fechas distintas.");
  const agenda = readAgenda();
  const sourceDay = agenda.dates.get(sourceDate);
  const targetDay = agenda.dates.get(destinationDate);
  const origin = prepareScheduledWorkout(sourceDay, sourceDate, agenda.dates);
  if (!sourceDay || !origin || !targetDay)
    throw Error("Elige fechas de un ciclo guardado.");
  const sourceRecord = readWorkoutRecord(origin);
  const exercise = origin.exercises[index];
  if (!exercise || sourceRecord?.log?.[index]?.length)
    throw Error("Solo se pueden mover ejercicios sin series registradas.");
  const destination = prepareScheduledWorkout(
    targetDay,
    destinationDate,
    agenda.dates,
  ) ?? {
    id: targetDay.cycle.id + ":" + destinationDate,
    name: "Entrenamiento extra",
    optional: true,
    exercises: [],
  };
  const targetRecord = readWorkoutRecord(destination);
  if (targetRecord?.finish)
    throw Error("La sesión de destino ya está finalizada. Elige otra fecha.");
  if (destination.exercises.some((item) => item.id === exercise.id))
    throw Error("La rutina de destino ya incluye este ejercicio.");
  const fromExercises = origin.exercises.filter((_, i) => i !== index);
  const fromWorkout = { ...origin, exercises: fromExercises };
  const toWorkout = {
    ...destination,
    exercises: [...destination.exercises, exercise],
  };
  function moveRecord(
    record: WorkoutHistoryRecord | null,
    original: ScheduledWorkout,
    workout: ScheduledWorkout,
    remove?: number,
    append?: {
      actual?: Record<number, { kg: string; rir: string }>;
      note?: string;
      draft?: number;
    },
  ) {
    const log = original.exercises.map((_, i) => record?.log?.[i] ?? []);
    const actual = original.exercises.map((_, i) => record?.actual?.[i] ?? {});
    const notes = original.exercises.map((_, i) => record?.notes?.[i] ?? "");
    const drafts = original.exercises.map(
      (item, i) => record?.drafts?.[i] ?? item.targets[0]?.minReps ?? 1,
    );
    let active = record?.active ?? 0;
    if (remove !== undefined) {
      log.splice(remove, 1);
      actual.splice(remove, 1);
      notes.splice(remove, 1);
      drafts.splice(remove, 1);
      if (active > remove) active--;
    }
    if (append) {
      log.push([]);
      actual.push(append.actual ?? {});
      notes.push(append.note ?? "");
      drafts.push(append.draft ?? exercise.targets[0]?.minReps ?? 1);
    }
    return {
      ...record,
      log,
      actual,
      notes,
      drafts,
      active: Math.max(0, Math.min(active, workout.exercises.length - 1)),
      snapshot: workout,
    };
  }
  const fromRecord = moveRecord(sourceRecord, origin, fromWorkout, index);
  const toRecord = moveRecord(targetRecord, destination, toWorkout, undefined, {
    actual: sourceRecord?.actual?.[index],
    note: sourceRecord?.notes?.[index],
    draft: sourceRecord?.drafts?.[index],
  });
  const library: Library = JSON.parse(read("gym-ghost:routines:v1") || "{}");
  const overrides = new Map(
    (library.workoutOverrides ?? []).map((entry) => [entry.date, entry]),
  );
  const retained = new Map(
    (library.retainedWorkouts ?? []).map((entry) => [entry.date, entry]),
  );
  const fromEntry = {
    date: sourceDate,
    day: {
      ...sourceDay,
      workout: fromExercises.length ? fromWorkout : undefined,
    },
  };
  const toEntry = {
    date: destinationDate,
    day: { ...targetDay, workout: toWorkout },
  };
  for (const entry of [fromEntry, toEntry]) {
    if (retained.has(entry.date)) retained.set(entry.date, entry);
    else overrides.set(entry.date, entry);
  }
  const updatedLibrary = {
    ...library,
    workoutOverrides: [...overrides.values()],
    retainedWorkouts: [...retained.values()],
  };
  const journal: MoveJournal = {
    writes: [
      { key: "gym-ghost:routines:v1", value: JSON.stringify(updatedLibrary) },
      { key: workoutStorageKey(origin), value: JSON.stringify(fromRecord) },
      { key: workoutStorageKey(destination), value: JSON.stringify(toRecord) },
    ],
  };
  write(JSON.stringify(journal), moveJournalKey);
  recoverWorkoutMove();
}
