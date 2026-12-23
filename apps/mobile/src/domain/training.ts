export type EntityId = string;
export type LocalDate = `${number}-${number}-${number}`;
export type Instant = string;

export type SetKind = "warmup" | "working" | "top" | "backoff";

export const MUSCLE_GROUPS = [
  "Pecho",
  "Espalda",
  "Hombros",
  "Bíceps",
  "Tríceps",
  "Cuádriceps",
  "Isquios",
  "Glúteos",
  "Gemelos",
  "Core",
  "Antebrazos",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export interface Equipment {
  readonly id: EntityId;
  readonly name: string;
  readonly weightIncrementGrams?: number;
}

export interface Exercise {
  readonly id: EntityId;
  readonly name: string;
  readonly archived?: boolean;
  readonly weightIncrementGrams?: number;
  readonly primaryMuscle?: MuscleGroup;
  readonly equipment?: readonly Equipment[];
  readonly defaultEquipmentName?: string;
  readonly secondaryMuscles?: readonly MuscleGroup[];
}

export interface SetTarget {
  readonly id: EntityId;
  readonly kind: SetKind;
  readonly minReps: number;
  readonly maxReps: number;
  readonly rir: number | null;
  readonly maxRir?: number;
  readonly weightGrams: number | null;
}

export interface RoutineExercise {
  readonly id: EntityId;
  readonly exerciseId: EntityId;
  readonly restSeconds: number | null;
  readonly maxSets?: number;
  readonly alternatives?: readonly string[];
  readonly sets: readonly SetTarget[];
}

// One routine represents a training day, such as Push or Pull.
export interface Routine {
  readonly id: EntityId;
  readonly color?: string;
  readonly versions: readonly RoutineVersion[];
}

export type ProgressionTemplate = "manual" | "double" | "undulating";

export type CycleProgression =
  | { readonly kind: "manual" }
  | { readonly kind: "double"; readonly incrementGrams: number }
  | { readonly kind: "undulating"; readonly heavyWeekIncreasePercent: number };

export interface TrainingCycle {
  readonly id: EntityId;
  readonly name: string;
  readonly startsOn: LocalDate;
  readonly weeks: number;
  readonly progression?: CycleProgression;
  readonly days: readonly CycleDay[];
}

export interface CycleDay {
  readonly optional?: boolean;
  readonly weekday: number; // Monday = 0.
  readonly routineId: EntityId;
  readonly routineVersionId: EntityId;
}

export interface RoutineVersion {
  readonly id: EntityId;
  readonly number: number;
  readonly createdAt: Instant;
  readonly progression?: ProgressionTemplate;
  readonly optional?: boolean;
  readonly guidance?: string;
  readonly name: string;
  readonly exercises: readonly RoutineExercise[];
}

export interface PlannedWorkout {
  readonly optional?: boolean;
  readonly id: EntityId;
  readonly routineId: EntityId;
  readonly routineVersionId?: EntityId;
  readonly localDate: LocalDate;
}

export interface RecordedSet {
  readonly id: EntityId;
  readonly targetId: EntityId | null;
  readonly kind: SetKind;
  readonly reps: number;
  readonly rir: number | null;
  readonly weightGrams: number | null;
  readonly recordedAt: Instant;
}

export interface GhostReference {
  readonly sourceSessionId: EntityId;
  readonly sets: readonly {
    readonly targetId: EntityId;
    readonly reps: number;
    readonly rir: number | null;
    readonly weightGrams: number | null;
  }[];
}

export interface SessionExercise {
  readonly id: EntityId;
  readonly routineExerciseId: EntityId;
  readonly exercise: Exercise;
  readonly restSeconds: number | null;
  readonly targets: readonly SetTarget[];
  readonly recordedSets: readonly RecordedSet[];
  readonly ghost: GhostReference | null;
  readonly note: string;
}

interface SessionBase {
  readonly id: EntityId;
  readonly plannedWorkoutId: EntityId;
  readonly localDate: LocalDate;
  readonly routineVersionId: EntityId;
  readonly routineName: string;
  readonly startedAt: Instant;
  readonly exercises: readonly SessionExercise[];
}

export type WorkoutSession = SessionBase &
  (
    | { readonly status: "active" }
    | { readonly status: "paused"; readonly pausedAt: Instant }
    | {
        readonly status: "finished";
        readonly finishedAt: Instant;
        readonly completion: "complete" | "partial";
      }
  );
