import GymSettingsView from "./GymSettingsView";
import type { GymSettings } from "./gymSettings";
import { routineColor, routineColors } from "./routineColors";
import {
  applyRoutineVersionToCycles,
  dateKey,
  retainRecordedWorkouts,
  type RetainedWorkout,
} from "./scheduledWorkouts";
import { createPplPreset } from "./src/domain/pplPreset";
import Cycles from "./Cycles";
import ExerciseVault from "./ExerciseVault";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  ChevronRight,
  Dumbbell,
  Ellipsis,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react-native";
import {
  MUSCLE_GROUPS,
  type Exercise,
  type Routine,
  type RoutineExercise,
  type TrainingCycle,
} from "./src/domain/training";
import { read, write } from "./sessionStore";

const storageKey = "gym-ghost:routines:v1";
const teal = "#006c63";
type Library = {
  routines: Routine[];
  exercises: Exercise[];
  cycles: TrainingCycle[];
  importedPpl?: boolean;
  retainedWorkouts?: RetainedWorkout[];
  workoutOverrides?: RetainedWorkout[];
  planningInitialized?: boolean;
};
type Fields = {
  exerciseId: string;
  count: string;
  min: string;
  max: string;
  rir: string;
  kg: string;
};
const empty: Fields = {
  exerciseId: "",
  count: "3",
  min: "8",
  max: "12",
  rir: "2",
  kg: "",
};
const id = () =>
  globalThis.crypto?.randomUUID?.() ??
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const latest = (routine: Routine) =>
  routine.versions[routine.versions.length - 1];

export default function Routines({
  onGymChange,
}: {
  onGymChange: (settings: GymSettings) => void;
}) {
  const [section, selectSection] = useState<
    "Ejercicios" | "Rutinas" | "Ciclos" | "Gimnasio"
  >("Ejercicios");
  const [library, setLibrary] = useState<Library>(() => {
    try {
      const stored = read(storageKey);
      if (stored) return { cycles: [], ...JSON.parse(stored) };
    } catch {}
    return { routines: [], exercises: [], cycles: [] };
  });
  const [mode, setMode] = useState<"list" | "editor">("list");
  const [updatePending, setUpdatePending] = useState(true);
  const [routineId, setRoutineId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState<string | undefined>();
  const [rows, setRows] = useState<RoutineExercise[]>([]);
  const catalog = library.exercises;
  const [exerciseSearch, searchExercise] = useState("");
  const query = exerciseSearch.trim().toLocaleLowerCase();
  const visibleExercises = catalog.filter(
    (item) => !item.archived && item.name.toLocaleLowerCase().includes(query),
  );
  const [creatingForRoutine, setCreatingForRoutine] = useState(false);
  const [form, setForm] = useState<Fields | null>(null);
  const [rowWithOptions, showRowOptions] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(false);
  const routine = library.routines.find((item) => item.id === routineId);

  function open(item?: Routine) {
    showRowOptions(null);
    setEditing(null);
    setUpdatePending(true);
    setRoutineId(item?.id ?? null);
    setName(item ? latest(item).name : "");
    setColor(item?.color);
    setRows(item ? [...latest(item).exercises] : []);

    setForm(null);
    setError("");
    setHistory(false);
    setMode("editor");
  }

  function edit(row: RoutineExercise) {
    showRowOptions(null);
    const target = row.sets[0];
    setEditing(row.id);
    searchExercise("");
    setError("");
    setForm({
      exerciseId: row.exerciseId,
      count: String(row.sets.length),
      min: String(target.minReps),
      max: String(target.maxReps),
      rir: target.rir === null ? "" : String(target.rir),
      kg: target.weightGrams === null ? "" : String(target.weightGrams / 1000),
    });
  }

  function removeFromRoutine(rowId: string) {
    showRowOptions(null);
    setRows((current) => current.filter((row) => row.id !== rowId));
    if (editing === rowId) {
      setEditing(null);
      setForm(null);
    }
    setError("");
  }

  function applyExercise() {
    if (!form) return;
    const previous = rows.find((row) => row.id === editing);
    const exercise = catalog.find(
      (item) =>
        item.id === form.exerciseId &&
        (!item.archived || item.id === previous?.exerciseId),
    );
    if (!exercise) {
      setError("Selecciona un ejercicio del catálogo.");
      return;
    }
    const [count, min, max] = [form.count, form.min, form.max].map(Number);
    const rir = form.rir.trim() ? Number(form.rir) : null;
    const kg = form.kg.trim() ? Number(form.kg.replace(",", ".")) : null;
    if (
      ![count, min, max].every((v) => Number.isSafeInteger(v) && v > 0) ||
      count > 99 ||
      min > max ||
      (rir !== null && (!Number.isInteger(rir) || rir < 0 || rir > 10)) ||
      (kg !== null &&
        (!Number.isFinite(kg) ||
          kg < 0 ||
          !Number.isSafeInteger(Math.round(kg * 1000))))
    ) {
      setError(
        "Revisa las series (1–99), el rango de reps, el RIR (0–10) y el peso.",
      );
      return;
    }
    const sameExercise = previous?.exerciseId === exercise.id;
    const row: RoutineExercise = {
      id: sameExercise ? previous.id : id(),
      exerciseId: exercise.id,
      restSeconds: previous?.restSeconds ?? null,
      maxSets:
        sameExercise && previous.maxSets && count <= previous.maxSets
          ? previous.maxSets
          : undefined,
      alternatives: sameExercise ? previous.alternatives : undefined,
      sets: Array.from({ length: count }, (_, index) => ({
        id: (sameExercise && previous.sets[index]?.id) || id(),
        kind: "working",
        minReps: min,
        maxReps: max,
        rir,
        maxRir:
          sameExercise && rir === previous.sets[0].rir
            ? previous.sets[0].maxRir
            : undefined,
        weightGrams: kg === null ? null : Math.round(kg * 1000),
      })),
    };
    setRows(
      editing
        ? rows.map((item) => (item.id === editing ? row : item))
        : [...rows, row],
    );
    setForm(null);
    setEditing(null);
    setError("");
  }

  function save() {
    if (!name.trim() || !rows.length) {
      setError("Ponle un nombre a la rutina y añade al menos un ejercicio.");
      return;
    }
    const versions = routine?.versions ?? [];
    const updated: Routine = {
      id: routine?.id ?? id(),
      color,
      versions: [
        ...versions,
        {
          id: id(),
          number: versions.length + 1,
          createdAt: new Date().toISOString(),
          name: name.trim(),
          progression: versions.at(-1)?.progression,
          optional: versions.at(-1)?.optional,
          guidance: versions.at(-1)?.guidance,
          exercises: rows,
        },
      ],
    };
    const schedule =
      routine && updatePending
        ? applyRoutineVersionToCycles(
            library,
            routine.id,
            latest(updated).id,
            dateKey(new Date()),
          )
        : {};
    const next: Library = {
      ...library,
      ...schedule,
      exercises: catalog,
      routines: routine
        ? library.routines.map((item) =>
            item.id === routine.id ? updated : item,
          )
        : [...library.routines, updated],
    };
    try {
      write(JSON.stringify(next), storageKey);
      setLibrary(next);
      setMode("list");
    } catch {
      setError(
        "No se pudo guardar en este dispositivo. Los cambios siguen abiertos.",
      );
    }
  }

  function importPpl() {
    if (library.importedPpl) return;
    const preset = createPplPreset(
      library.exercises,
      id,
      new Date().toISOString(),
    );
    const next = {
      ...library,
      importedPpl: true,
      exercises: preset.exercises,
      routines: [...library.routines, ...preset.routines],
    };
    try {
      write(JSON.stringify(next), storageKey);
      setLibrary(next);

      setError("");
    } catch {
      setError("No se pudo guardar la plantilla en este dispositivo.");
    }
  }

  const tabs = (
    <View
      style={[
        styles.row,
        {
          marginTop: 14,
          padding: 4,
          borderRadius: 16,
          backgroundColor: "#e7edef",
        },
      ]}
    >
      {(["Ejercicios", "Rutinas", "Ciclos", "Gimnasio"] as const).map((tab) => (
        <Pressable
          key={tab}
          accessibilityRole="button"
          accessibilityState={{ selected: section === tab }}
          onPress={() => {
            setCreatingForRoutine(false);
            selectSection(tab);
          }}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: section === tab ? "white" : "transparent",
          }}
        >
          <Text
            style={[
              section === tab ? styles.controlText : styles.secondary,
              { fontSize: 13 },
            ]}
            numberOfLines={1}
          >
            {tab}
          </Text>
        </Pressable>
      ))}
    </View>
  );
  if (section === "Gimnasio")
    return (
      <View>
        {tabs}
        <GymSettingsView onChange={onGymChange} />
      </View>
    );
  if (section === "Ciclos")
    return (
      <View>
        {tabs}
        <Cycles
          cycles={library.cycles}
          routines={library.routines}
          exercises={library.exercises}
          onSave={(cycle) => {
            try {
              const previous = library.cycles.find(
                (item) => item.id === cycle.id,
              );
              const next = {
                ...library,
                cycles: previous
                  ? library.cycles.map((item) =>
                      item.id === cycle.id ? cycle : item,
                    )
                  : [...library.cycles, cycle],
                planningInitialized: true,
                retainedWorkouts: previous
                  ? retainRecordedWorkouts(library, previous)
                  : library.retainedWorkouts,
              };
              write(JSON.stringify(next), storageKey);
              setLibrary(next);
              return true;
            } catch {
              return false;
            }
          }}
          onDelete={(cycle) => {
            try {
              const next = {
                ...library,
                cycles: library.cycles.filter((item) => item.id !== cycle.id),
                planningInitialized: true,
                retainedWorkouts: retainRecordedWorkouts(library, cycle),
              };
              write(JSON.stringify(next), storageKey);
              setLibrary(next);
              return true;
            } catch {
              return false;
            }
          }}
        />
      </View>
    );
  if (section === "Ejercicios")
    return (
      <View>
        {tabs}
        <ExerciseVault
          createOnOpen={creatingForRoutine}
          onCancelCreate={() => {
            setCreatingForRoutine(false);
            selectSection("Rutinas");
          }}
          exercises={library.exercises.filter((item) => !item.archived)}
          onDelete={(exerciseId) => {
            const used = library.routines.some((item) =>
              item.versions.some((version) =>
                version.exercises.some((row) => row.exerciseId === exerciseId),
              ),
            );
            const next = {
              ...library,
              exercises: used
                ? library.exercises.map((item) =>
                    item.id === exerciseId ? { ...item, archived: true } : item,
                  )
                : library.exercises.filter((item) => item.id !== exerciseId),
            };
            try {
              write(JSON.stringify(next), storageKey);
              setLibrary(next);

              return true;
            } catch {
              return false;
            }
          }}
          onSave={(exercise, previous) => {
            const next = {
              ...library,
              exercises: previous
                ? library.exercises.map((item) =>
                    item.id === previous ? exercise : item,
                  )
                : [...library.exercises, exercise],
            };
            try {
              write(JSON.stringify(next), storageKey);
              setLibrary(next);

              if (creatingForRoutine) {
                setForm((current) =>
                  current
                    ? { ...current, exerciseId: exercise.id, kg: "" }
                    : current,
                );
                searchExercise("");
                setCreatingForRoutine(false);
                selectSection("Rutinas");
              }
              return true;
            } catch {
              return false;
            }
          }}
        />
      </View>
    );
  if (mode === "list")
    return (
      <View>
        {tabs}
        <View style={styles.stack}>
          <Pressable
            accessibilityRole="button"
            onPress={() => open()}
            style={styles.primary}
          >
            <Plus size={19} color="white" />
            <Text style={styles.primaryText}>Nueva rutina</Text>
          </Pressable>
          {!library.importedPpl && (
            <Pressable
              accessibilityRole="button"
              onPress={importPpl}
              style={[styles.card, styles.row]}
            >
              <View style={styles.grow}>
                <Text style={styles.heading}>Añadir plantilla PPL</Text>
                <Text style={styles.secondary}>
                  Push, Pull, Legs y un día opcional de hombros y brazos.
                </Text>
              </View>
              <Plus size={19} color={teal} />
            </Pressable>
          )}
          {!!error && <Text style={styles.error}>{error}</Text>}
          {library.routines.length ? (
            library.routines.map((item) => {
              const version = latest(item);
              return (
                <Pressable
                  accessibilityRole="button"
                  key={item.id}
                  onPress={() => open(item)}
                  style={[styles.card, styles.row]}
                >
                  <Dumbbell
                    size={20}
                    color={routineColor(version.name, item.color)}
                  />
                  <View style={styles.grow}>
                    <Text
                      style={[
                        styles.heading,
                        { color: routineColor(version.name, item.color) },
                      ]}
                    >
                      {version.name}
                    </Text>
                    <Text style={styles.secondary}>
                      {version.exercises.length} ejercicios
                      {version.optional ? " · Opcional" : ""} · Versión{" "}
                      {version.number}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={teal} />
                </Pressable>
              );
            })
          ) : (
            <Text style={styles.secondary}>
              Crea tu primera rutina para guardar los ejercicios y objetivos de
              un día de entrenamiento.
            </Text>
          )}
        </View>
      </View>
    );

  const exerciseForm = form ? (
    <View style={styles.card}>
      {editing && (
        <Text style={styles.heading}>Editar o sustituir ejercicio</Text>
      )}
      <Field
        label="Buscar en Ejercicios"
        value={exerciseSearch}
        onChange={searchExercise}
      />
      {!!form.exerciseId && (
        <Text style={styles.secondary}>
          Seleccionado ·{" "}
          {catalog.find((item) => item.id === form.exerciseId)?.name}
        </Text>
      )}
      <View style={{ gap: 12 }}>
        {[...MUSCLE_GROUPS, "Sin clasificar"]
          .map((group) => ({
            label: group,
            items: visibleExercises.filter(
              (item) => (item.primaryMuscle ?? "Sin clasificar") === group,
            ),
          }))
          .filter((group) => group.items.length > 0)
          .map(({ label, items }) => (
            <View key={label} style={{ gap: 5 }}>
              <Text accessibilityRole="header" style={styles.secondary}>
                {label}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {items.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: form.exerciseId === item.id,
                    }}
                    onPress={() => {
                      setForm({
                        ...form,
                        exerciseId: item.id,
                        kg: item.id === form.exerciseId ? form.kg : "",
                      });
                      setError("");
                    }}
                    style={{
                      minHeight: 44,
                      justifyContent: "center",
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      backgroundColor:
                        form.exerciseId === item.id ? "#d4f3ec" : "#f2f6f7",
                    }}
                  >
                    <Text style={styles.controlText}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
        {!visibleExercises.length && (
          <Text style={styles.secondary}>
            {query
              ? "No hay ejercicios con ese nombre."
              : "Aún no tienes ejercicios disponibles."}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Crear ejercicio"
          onPress={() => {
            setCreatingForRoutine(true);
            selectSection("Ejercicios");
          }}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#d4f3ec",
          }}
        >
          <Plus color={teal} size={19} />
        </Pressable>
      </View>
      <View style={styles.fields}>
        {(
          [
            ["count", "Series"],
            ["min", "Reps mín."],
            ["max", "Reps máx."],
            ["rir", "RIR"],
            ["kg", "Kg"],
          ] as const
        ).map(([key, label]) => (
          <Field
            key={key}
            label={label}
            value={form[key]}
            numeric
            onChange={(value) => setForm({ ...form, [key]: value })}
          />
        ))}
      </View>
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      )}
      <View style={styles.row}>
        <Control
          label="Cancelar ejercicio"
          onPress={() => {
            setForm(null);
            setEditing(null);
            setError("");
          }}
        />
        <Control
          label={editing ? "Aplicar cambios" : "Añadir a rutina"}
          onPress={applyExercise}
        />
      </View>
    </View>
  ) : null;

  return (
    <View style={styles.stack}>
      <View style={styles.row}>
        <Control label="Cancelar" onPress={() => setMode("list")} />
        {routine && (
          <Control
            label={history ? "Ocultar versiones" : "Ver versiones"}
            onPress={() => setHistory(!history)}
          />
        )}
      </View>
      {history && routine && (
        <View style={styles.card}>
          {[...routine.versions].reverse().map((version) => (
            <View key={version.id} style={styles.version}>
              <Text style={styles.heading}>
                Versión {version.number} · {version.name}
              </Text>
              {version.exercises.map((row) => (
                <Text style={styles.secondary} key={row.id}>
                  {catalog.find((item) => item.id === row.exerciseId)?.name} ·{" "}
                  {summary(row)}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
      <View style={styles.card}>
        <Field label="Nombre de la rutina" value={name} onChange={setName} />
        <Text style={styles.secondary}>Color de la rutina</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {routineColors.map((option) => {
            const selected = routineColor(name, color) === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.name}
                accessibilityState={{ selected }}
                onPress={() => setColor(option.value)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: selected ? 2 : 0,
                  borderColor: option.value,
                }}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: option.value,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {selected && (
                    <Text style={{ color: "white", fontWeight: "700" }}>✓</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
        {routine && latest(routine).guidance && (
          <Text style={styles.secondary}>{latest(routine).guidance}</Text>
        )}
      </View>
      {rows.map((row) => {
        const exerciseName =
          catalog.find((item) => item.id === row.exerciseId)?.name ??
          "Ejercicio";
        return (
          <View key={row.id} style={{ gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={exerciseName}
              accessibilityHint="Toca o mantén pulsado para ver las opciones"
              accessibilityState={{
                expanded:
                  rowWithOptions === row.id || (editing === row.id && !!form),
              }}
              accessibilityActions={[
                {
                  name: "showOptions",
                  label: "Mostrar opciones del ejercicio",
                },
              ]}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === "showOptions")
                  showRowOptions(row.id);
              }}
              onPress={() =>
                showRowOptions((current) =>
                  current === row.id ? null : row.id,
                )
              }
              onLongPress={() => showRowOptions(row.id)}
              style={[styles.card, { minHeight: 55 }]}
            >
              <View style={styles.row}>
                <Text style={[styles.heading, { flex: 1 }]}>
                  {exerciseName}
                </Text>
                <Ellipsis size={20} color={teal} />
              </View>
              <Text style={styles.secondary}>{summary(row)}</Text>
              {!!row.alternatives?.length && (
                <Text style={styles.secondary}>
                  Alternativas · {row.alternatives.join(" / ")}
                </Text>
              )}
            </Pressable>
            {rowWithOptions === row.id && (
              <View
                style={[
                  styles.row,
                  {
                    justifyContent: "flex-start",
                    flexWrap: "wrap",
                    paddingHorizontal: 6,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Editar o sustituir ${exerciseName}`}
                  onPress={() => edit(row)}
                  style={[
                    styles.control,
                    { flexDirection: "row", alignItems: "center", gap: 6 },
                  ]}
                >
                  <Pencil size={15} color={teal} />
                  <Text style={styles.controlText}>Editar o sustituir</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${exerciseName} de la rutina`}
                  onPress={() => removeFromRoutine(row.id)}
                  style={[
                    styles.control,
                    { flexDirection: "row", alignItems: "center", gap: 6 },
                  ]}
                >
                  <Trash2 size={15} color="#a83745" />
                  <Text style={[styles.controlText, { color: "#a83745" }]}>
                    Quitar
                  </Text>
                </Pressable>
              </View>
            )}
            {editing === row.id && exerciseForm}
          </View>
        );
      })}
      {form && !editing ? (
        exerciseForm
      ) : !form ? (
        <Control
          label="+ Añadir ejercicio"
          onPress={() => {
            setEditing(null);
            searchExercise("");
            setError("");
            setForm(empty);
          }}
        />
      ) : null}
      {!form && error !== "" && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      )}
      {!form &&
        routine &&
        library.cycles.some((cycle) =>
          cycle.days.some((day) => day.routineId === routine.id),
        ) && (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Actualizar próximas sesiones del ciclo"
            accessibilityState={{ checked: updatePending }}
            onPress={() => setUpdatePending((current) => !current)}
            style={[styles.card, styles.row]}
          >
            <View style={styles.grow}>
              <Text style={styles.heading}>
                Actualizar próximas sesiones del ciclo
              </Text>
              <Text style={styles.secondary}>
                Las sesiones iniciadas y las fechas anteriores mantienen sus
                ejercicios y series.
              </Text>
            </View>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: teal,
                backgroundColor: updatePending ? teal : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {updatePending && (
                <Text style={{ color: "white", fontWeight: "700" }}>✓</Text>
              )}
            </View>
          </Pressable>
        )}
      {!form && (
        <Pressable
          accessibilityRole="button"
          style={styles.primary}
          onPress={save}
        >
          <Text style={styles.primaryText}>
            {routine ? "Guardar nueva versión" : "Guardar rutina"}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function summary(row: RoutineExercise) {
  const set = row.sets[0];
  const reps =
    set.minReps === set.maxReps ? set.minReps : `${set.minReps}–${set.maxReps}`;
  return [
    `${row.sets.length}${row.maxSets && row.maxSets > row.sets.length ? "–" + row.maxSets : ""} × ${reps} reps`,
    set.rir === null
      ? ""
      : `RIR ${set.rir}${set.maxRir && set.maxRir > set.rir ? "–" + set.maxRir : ""}`,
    set.weightGrams === null
      ? ""
      : `${String(set.weightGrams / 1000).replace(".", ",")} kg`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Field({
  label,
  value,
  onChange,
  numeric,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  numeric?: boolean;
}) {
  return (
    <View style={numeric ? styles.field : undefined}>
      <Text style={styles.secondary}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        keyboardType={numeric ? "decimal-pad" : "default"}
        value={value}
        onChangeText={onChange}
        style={styles.input}
      />
    </View>
  );
}

function Control({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.control}
    >
      <Text style={styles.controlText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12, marginTop: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  grow: { flex: 1 },
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#dfe8e8",
    gap: 10,
  },
  heading: { fontSize: 17, fontWeight: "600", color: "#171b26" },
  secondary: { fontSize: 14, color: "#535b6b" },
  control: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  controlText: { fontSize: 15, fontWeight: "600", color: teal },
  primary: {
    minHeight: 48,
    borderRadius: 25,
    backgroundColor: teal,
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  primaryText: { color: "white", fontSize: 16, fontWeight: "600" },
  input: {
    marginTop: 5,
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: "#f2f6f7",
    paddingHorizontal: 9,
    fontSize: 16,
    color: "#171b26",
  },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  field: { flexGrow: 1, flexBasis: 63 },
  version: { gap: 4, paddingVertical: 5 },
  error: { color: "#a83745", fontSize: 14 },
});
