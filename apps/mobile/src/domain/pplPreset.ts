import type { Exercise, MuscleGroup, Routine } from "./training";

type PresetExercise = {
  name: string;
  muscle: MuscleGroup;
  sets: number;
  reps: [number, number];
  rir: number | null;
  maxRir?: number;
  maxSets?: number;
  alternatives?: string[];
};

const laterals: PresetExercise = {
  name: "Elevaciones laterales",
  muscle: "Hombros",
  sets: 3,
  maxSets: 4,
  reps: [12, 20],
  rir: 1,
  maxRir: 2,
};
const rearDelt: PresetExercise = {
  name: "Reverse fly",
  muscle: "Hombros",
  sets: 3,
  reps: [12, 20],
  rir: 1,
  maxRir: 2,
  alternatives: ["Deltoide posterior en polea"],
};
const curl: PresetExercise = {
  name: "Curl de bíceps principal",
  muscle: "Bíceps",
  sets: 3,
  reps: [8, 12],
  rir: 1,
  maxRir: 2,
};
const triceps: PresetExercise = {
  name: "Extensión de tríceps en polea",
  muscle: "Tríceps",
  sets: 3,
  reps: [10, 15],
  rir: 1,
  maxRir: 2,
};

const days: {
  name: string;
  optional?: boolean;
  exercises: PresetExercise[];
}[] = [
  {
    name: "Push",
    exercises: [
      {
        name: "Press inclinado en máquina",
        muscle: "Pecho",
        sets: 3,
        reps: [6, 10],
        rir: 2,
        alternatives: ["Press inclinado con mancuernas"],
      },
      {
        name: "Press plano en máquina",
        muscle: "Pecho",
        sets: 3,
        reps: [8, 12],
        rir: 1,
        maxRir: 2,
        alternatives: ["Press plano con mancuernas"],
      },
      {
        name: "Cruce de poleas",
        muscle: "Pecho",
        sets: 2,
        maxSets: 3,
        reps: [10, 15],
        rir: 1,
        maxRir: 2,
        alternatives: ["Aperturas"],
      },
      laterals,
      triceps,
    ],
  },
  {
    name: "Pull",
    exercises: [
      {
        name: "Dominadas",
        muscle: "Espalda",
        sets: 3,
        reps: [6, 10],
        rir: 2,
        alternatives: ["Jalón al pecho"],
      },
      {
        name: "Remo con barra",
        muscle: "Espalda",
        sets: 3,
        reps: [6, 10],
        rir: 2,
        alternatives: ["Remo T-bar", "Remo en máquina"],
      },
      {
        name: "Remo secundario",
        muscle: "Espalda",
        sets: 2,
        maxSets: 3,
        reps: [8, 12],
        rir: 1,
        maxRir: 2,
      },
      rearDelt,
      curl,
      {
        name: "Curl secundario",
        muscle: "Bíceps",
        sets: 2,
        reps: [10, 15],
        rir: 1,
        maxRir: 2,
      },
    ],
  },
  {
    name: "Legs",
    exercises: [
      {
        name: "Sentadilla",
        muscle: "Cuádriceps",
        sets: 3,
        reps: [6, 10],
        rir: 2,
        alternatives: ["Hack squat", "Prensa"],
      },
      {
        name: "Peso muerto rumano",
        muscle: "Isquios",
        sets: 3,
        reps: [6, 10],
        rir: 2,
      },
      {
        name: "Curl femoral",
        muscle: "Isquios",
        sets: 3,
        reps: [10, 15],
        rir: 1,
        maxRir: 2,
      },
      {
        name: "Extensión de cuádriceps",
        muscle: "Cuádriceps",
        sets: 2,
        maxSets: 3,
        reps: [10, 15],
        rir: 1,
        maxRir: 2,
        alternatives: ["Zancadas"],
      },
      {
        name: "Gemelos",
        muscle: "Gemelos",
        sets: 3,
        reps: [12, 20],
        rir: 1,
        maxRir: 2,
      },
    ],
  },
  {
    name: "Hombros + brazos",
    optional: true,
    exercises: [
      { ...laterals, rir: null, maxRir: undefined },
      { ...rearDelt, rir: null, maxRir: undefined },
      {
        ...curl,
        sets: 4,
        maxSets: 5,
        reps: [10, 15],
        rir: null,
        maxRir: undefined,
      },
      { ...triceps, sets: 4, maxSets: 5, rir: null, maxRir: undefined },
    ],
  },
];

export function createPplPreset(
  catalog: readonly Exercise[],
  id: () => string,
  createdAt: string,
) {
  const exercises = [...catalog];
  function getOrCreate(name: string, muscle: MuscleGroup) {
    const index = exercises.findIndex(
      (item) =>
        !item.archived &&
        item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (index >= 0) {
      if (!exercises[index].primaryMuscle)
        exercises[index] = { ...exercises[index], primaryMuscle: muscle };
      return exercises[index];
    }
    const exercise: Exercise = { id: id(), name, primaryMuscle: muscle };
    exercises.push(exercise);
    return exercise;
  }
  const routines: Routine[] = days.map((day) => ({
    id: id(),
    versions: [
      {
        id: id(),
        number: 1,
        createdAt,
        name: day.name,
        progression: "double",
        optional: day.optional,
        guidance: day.optional
          ? "Añádelo solo si recuperas bien. Las 10–15 reps para brazos son una propuesta editable."
          : "Prioriza técnica y consistencia. Sube el peso cuando completes el máximo en todas las series con el RIR indicado. El incremento no es semanal.",
        exercises: day.exercises.map((entry) => ({
          id: id(),
          exerciseId: getOrCreate(entry.name, entry.muscle).id,
          restSeconds: null,
          maxSets: entry.maxSets,
          alternatives: entry.alternatives,
          sets: Array.from({ length: entry.sets }, () => ({
            id: id(),
            kind: "working",
            minReps: entry.reps[0],
            maxReps: entry.reps[1],
            rir: entry.rir,
            maxRir: entry.maxRir,
            weightGrams: null,
          })),
        })),
      },
    ],
  }));
  return { routines, exercises };
}
