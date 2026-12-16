import { createPplPreset } from "./src/domain/pplPreset";
import Cycles from "./Cycles";
import { progressionTemplates } from "./src/domain/planning";
import ExerciseVault from "./ExerciseVault";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ChevronRight, Dumbbell, Plus } from "lucide-react-native";
import type {
  Exercise,
  ProgressionTemplate,
  Routine,
  RoutineExercise,
  TrainingCycle,
} from "./src/domain/training";
import { read, write } from "./sessionStore";

const storageKey = "gym-ghost:routines:v1";
const teal = "#006c63";
type Library = {
  routines: Routine[];
  exercises: Exercise[];
  cycles: TrainingCycle[];
  importedPpl?: boolean;
};
type Fields = {
  name: string;
  count: string;
  min: string;
  max: string;
  rir: string;
  kg: string;
};
const empty: Fields = {
  name: "",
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

export default function Routines() {
  const [section, selectSection] = useState<
    "Ejercicios" | "Rutinas" | "Ciclos"
  >("Ejercicios");
  const [library, setLibrary] = useState<Library>(() => {
    try {
      const stored = read(storageKey);
      if (stored) return { cycles: [], ...JSON.parse(stored) };
    } catch {}
    return { routines: [], exercises: [], cycles: [] };
  });
  const [mode, setMode] = useState<"list" | "editor">("list");
  const [routineId, setRoutineId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [progression, setProgression] = useState<ProgressionTemplate>("manual");
  const template =
    progressionTemplates.find((item) => item.id === progression) ??
    progressionTemplates[0];
  const [rows, setRows] = useState<RoutineExercise[]>([]);
  const [catalog, setCatalog] = useState<Exercise[]>(library.exercises);
  const [form, setForm] = useState<Fields | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(false);
  const routine = library.routines.find((item) => item.id === routineId);

  function open(item?: Routine) {
    setRoutineId(item?.id ?? null);
    setName(item ? latest(item).name : "");
    setProgression(item ? (latest(item).progression ?? "manual") : "manual");
    setRows(item ? [...latest(item).exercises] : []);
    setCatalog(library.exercises);
    setForm(null);
    setError("");
    setHistory(false);
    setMode("editor");
  }

  function edit(row: RoutineExercise) {
    const target = row.sets[0];
    setEditing(row.id);
    setError("");
    setForm({
      name: catalog.find((item) => item.id === row.exerciseId)?.name ?? "",
      count: String(row.sets.length),
      min: String(target.minReps),
      max: String(target.maxReps),
      rir: target.rir === null ? "" : String(target.rir),
      kg: target.weightGrams === null ? "" : String(target.weightGrams / 1000),
    });
  }

  function applyExercise() {
    if (!form) return;
    const label = form.name.trim();
    const [count, min, max] = [form.count, form.min, form.max].map(Number);
    const rir = form.rir.trim() ? Number(form.rir) : null;
    const kg = form.kg.trim() ? Number(form.kg.replace(",", ".")) : null;
    if (
      !label ||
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
        "Revisa el nombre, las series (1–99), el rango de reps, el RIR (0–10) y el peso.",
      );
      return;
    }
    const previous = rows.find((row) => row.id === editing);
    let exercise = catalog.find(
      (item) =>
        (!item.archived || item.id === previous?.exerciseId) &&
        item.name.toLocaleLowerCase() === label.toLocaleLowerCase(),
    );
    if (!exercise) {
      exercise = { id: id(), name: label };
      setCatalog([...catalog, exercise]);
    }
    const sameExercise = previous?.exerciseId === exercise.id;
    const row: RoutineExercise = {
      id: sameExercise ? previous.id : id(),
      exerciseId: exercise.id,
      restSeconds: previous?.restSeconds ?? null,
      maxSets:
        previous?.maxSets && count <= previous.maxSets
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
      versions: [
        ...versions,
        {
          id: id(),
          number: versions.length + 1,
          createdAt: new Date().toISOString(),
          name: name.trim(),
          progression,
          optional: versions.at(-1)?.optional,
          guidance: versions.at(-1)?.guidance,
          exercises: rows,
        },
      ],
    };
    const next: Library = {
      ...library,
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
      setCatalog(next.exercises);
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
      {(["Ejercicios", "Rutinas", "Ciclos"] as const).map((tab) => (
        <Pressable
          key={tab}
          accessibilityRole="button"
          accessibilityState={{ selected: section === tab }}
          onPress={() => selectSection(tab)}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: section === tab ? "white" : "transparent",
          }}
        >
          <Text style={section === tab ? styles.controlText : styles.secondary}>
            {tab}
          </Text>
        </Pressable>
      ))}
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
            const next = { ...library, cycles: [...library.cycles, cycle] };
            try {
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
              setCatalog(next.exercises);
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
              setCatalog(next.exercises);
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
                  <Dumbbell size={20} color={teal} />
                  <View style={styles.grow}>
                    <Text style={styles.heading}>{version.name}</Text>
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
        <Text style={styles.heading}>Progresión</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {progressionTemplates.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: item.id === progression }}
              onPress={() => setProgression(item.id)}
              style={{
                minHeight: 40,
                justifyContent: "center",
                paddingHorizontal: 9,
                borderRadius: 17,
                backgroundColor:
                  item.id === progression ? "#d4f3ec" : "#edf1f3",
              }}
            >
              <Text style={styles.controlText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.secondary}>{template.summary}</Text>
        {routine && latest(routine).guidance && (
          <Text style={styles.secondary}>{latest(routine).guidance}</Text>
        )}
      </View>
      {rows.map((row) => (
        <Pressable
          key={row.id}
          accessibilityRole="button"
          onPress={() => edit(row)}
          style={[styles.card, styles.row]}
        >
          <View style={styles.grow}>
            <Text style={styles.heading}>
              {catalog.find((item) => item.id === row.exerciseId)?.name}
            </Text>
            <Text style={styles.secondary}>{summary(row)}</Text>
            {!!row.alternatives?.length && (
              <Text style={styles.secondary}>
                Alternativas · {row.alternatives.join(" / ")}
              </Text>
            )}
          </View>
          <ChevronRight size={18} color={teal} />
        </Pressable>
      ))}
      {form ? (
        <View style={styles.card}>
          <Field
            label="Nombre del ejercicio"
            value={form.name}
            onChange={(value) => setForm({ ...form, name: value })}
          />
          {!!catalog.length && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {catalog
                .filter(
                  (item) =>
                    !item.archived &&
                    (!form.name.trim() ||
                      item.name
                        .toLocaleLowerCase()
                        .includes(form.name.trim().toLocaleLowerCase())),
                )
                .map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => setForm({ ...form, name: item.name })}
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      backgroundColor: "#e9f8f4",
                    }}
                  >
                    <Text style={styles.controlText}>{item.name}</Text>
                  </Pressable>
                ))}
            </View>
          )}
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
          <View style={styles.row}>
            <Control
              label="Cancelar ejercicio"
              onPress={() => {
                setForm(null);
                setError("");
              }}
            />
            <Control
              label={editing ? "Aplicar cambios" : "Añadir a rutina"}
              onPress={applyExercise}
            />
          </View>
        </View>
      ) : (
        <Control
          label="+ Añadir ejercicio"
          onPress={() => {
            setEditing(null);
            setError("");
            setForm({
              ...empty,
              count: template.count,
              min: template.min,
              max: template.max,
              rir: template.rir,
            });
          }}
        />
      )}
      {error !== "" && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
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
