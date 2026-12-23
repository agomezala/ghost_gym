import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  ChevronRight,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import {
  MUSCLE_GROUPS,
  type Exercise,
  type MuscleGroup,
} from "./src/domain/training";

const teal = "#006c63";
type Draft = {
  id?: string;
  name: string;
  primary?: MuscleGroup;
  secondary: MuscleGroup[];
  increment?: string;
  defaultEquipmentName?: string;
  equipment?: { id: string; name: string; increment: string }[];
};
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export default function ExerciseVault({
  exercises,
  createOnOpen = false,
  onCancelCreate,
  onSave,
  onDelete,
}: {
  exercises: Exercise[];
  createOnOpen?: boolean;
  onCancelCreate?: () => void;
  onSave: (exercise: Exercise, draftId?: string) => boolean;
  onDelete: (exerciseId: string) => boolean;
}) {
  const [query, search] = useState("");
  const [group, filter] = useState<MuscleGroup | null>(null);
  const [draft, edit] = useState<Draft | null>(
    createOnOpen ? { name: "", secondary: [] } : null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, showError] = useState("");
  const visible = exercises.filter(
    (item) =>
      (!group ||
        item.primaryMuscle === group ||
        item.secondaryMuscles?.includes(group)) &&
      normalize(item.name).includes(normalize(query)),
  );
  function save() {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name || !draft.primary) {
      showError("Introduce un nombre y elige el músculo principal.");
      return;
    }
    const increment = draft.increment?.trim();
    const weightIncrementGrams = increment
      ? Math.round(Number(increment.replace(",", ".")) * 1000)
      : undefined;
    if (
      weightIncrementGrams !== undefined &&
      (!Number.isSafeInteger(weightIncrementGrams) || weightIncrementGrams <= 0)
    ) {
      showError("Introduce un incremento de peso mayor que cero.");
      return;
    }
    if (
      exercises.some(
        (item) =>
          item.id !== draft.id && normalize(item.name) === normalize(name),
      )
    ) {
      showError("Ya tienes un ejercicio con ese nombre.");
      return;
    }
    const equipment = (draft.equipment ?? []).map((item) => ({
      id: item.id,
      name: item.name.trim(),
      weightIncrementGrams: item.increment.trim()
        ? Math.round(Number(item.increment.replace(",", ".")) * 1000)
        : undefined,
    }));
    const names = [
      draft.defaultEquipmentName?.trim() || "Habitual",
      ...equipment.map((item) => item.name),
    ];
    if (
      names.some((name) => !name) ||
      new Set(names.map(normalize)).size !== names.length ||
      equipment.some(
        (item) =>
          item.weightIncrementGrams !== undefined &&
          (!Number.isSafeInteger(item.weightIncrementGrams) ||
            item.weightIncrementGrams <= 0),
      )
    ) {
      showError(
        "Introduce nombres distintos e incrementos de peso válidos para cada equipamiento.",
      );
      return;
    }
    const exercise: Exercise = {
      id:
        draft.id ??
        globalThis.crypto?.randomUUID?.() ??
        Date.now().toString(36) + Math.random().toString(36).slice(2),
      name,
      primaryMuscle: draft.primary,
      secondaryMuscles: draft.secondary,
      weightIncrementGrams,
      defaultEquipmentName: draft.defaultEquipmentName?.trim() || undefined,
      equipment,
    };
    if (onSave(exercise, draft.id)) {
      edit(null);
      setConfirmDelete(false);
      search("");
      filter(null);
    } else
      showError(
        "No se pudo guardar en este dispositivo. La ficha sigue abierta.",
      );
  }

  return (
    <View style={styles.stack}>
      {!draft ? (
        <>
          <View style={styles.row}>
            <Text style={styles.heading}>
              Ejercicios <Text style={styles.subtle}>{exercises.length}</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                edit({ name: "", secondary: [] });
                showError("");
              }}
              style={[styles.cta, styles.row]}
            >
              <Plus color="white" size={17} />
              <Text style={styles.ctaText}>Nuevo ejercicio</Text>
            </Pressable>
          </View>
          {exercises.length > 0 && (
            <>
              <View style={[styles.row, styles.search]}>
                <Search color="#566476" size={17} />
                <TextInput
                  accessibilityLabel="Buscar ejercicio"
                  placeholder="Buscar ejercicio"
                  placeholderTextColor="#626c7c"
                  value={query}
                  onChangeText={search}
                  style={styles.searchInput}
                />
              </View>
              <View style={styles.chips}>
                <Chip
                  label="Todos"
                  selected={group === null}
                  onPress={() => filter(null)}
                />
                {MUSCLE_GROUPS.filter((muscle) =>
                  exercises.some(
                    (item) =>
                      item.primaryMuscle === muscle ||
                      item.secondaryMuscles?.includes(muscle),
                  ),
                ).map((muscle) => (
                  <Chip
                    key={muscle}
                    label={muscle}
                    selected={group === muscle}
                    onPress={() => filter(muscle)}
                  />
                ))}
              </View>
            </>
          )}
          {(["Sin clasificar", ...MUSCLE_GROUPS] as const).map((muscle) => {
            const items = visible
              .filter(
                (item) => (item.primaryMuscle ?? "Sin clasificar") === muscle,
              )
              .sort((a, b) => a.name.localeCompare(b.name, "es"));
            if (!items.length) return null;
            return (
              <View key={muscle} style={styles.card}>
                <Text style={styles.group}>{muscle}</Text>
                {items.map((item) => (
                  <Pressable
                    accessibilityRole="button"
                    key={item.id}
                    style={[styles.row, styles.exercise]}
                    onPress={() => {
                      edit({
                        id: item.id,
                        name: item.name,
                        primary: item.primaryMuscle,
                        defaultEquipmentName: item.defaultEquipmentName,
                        equipment: (item.equipment ?? []).map((option) => ({
                          id: option.id,
                          name: option.name,
                          increment: option.weightIncrementGrams
                            ? String(
                                option.weightIncrementGrams / 1000,
                              ).replace(".", ",")
                            : "",
                        })),
                        secondary: [...(item.secondaryMuscles ?? [])],
                        increment: item.weightIncrementGrams
                          ? String(item.weightIncrementGrams / 1000).replace(
                              ".",
                              ",",
                            )
                          : "",
                      });
                      showError("");
                    }}
                  >
                    <View style={styles.fill}>
                      <Text style={styles.label}>{item.name}</Text>
                      {!!item.secondaryMuscles?.length && (
                        <Text style={styles.subtle}>
                          {item.secondaryMuscles.join(" · ")}
                        </Text>
                      )}
                    </View>
                    <ChevronRight size={17} color={teal} />
                  </Pressable>
                ))}
              </View>
            );
          })}
          {!visible.length && (
            <Text style={styles.subtle}>
              {exercises.length
                ? "No hay ejercicios con ese filtro."
                : "Tus ejercicios aparecerán aquí, agrupados por su músculo principal."}
            </Text>
          )}
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.heading}>
            {draft.id ? "Editar ejercicio" : "Nuevo ejercicio"}
          </Text>
          <Text style={styles.subtle}>Nombre</Text>
          <TextInput
            accessibilityLabel="Nombre del ejercicio"
            placeholder="Press inclinado"
            placeholderTextColor="#626c7c"
            value={draft.name}
            onChangeText={(name) => edit({ ...draft, name })}
            style={styles.input}
          />
          <Text style={styles.label}>Incremento de peso (kg)</Text>
          <View style={styles.chips}>
            {["0,5", "1", "2,5", "5", "10"].map((value) => (
              <Chip
                key={value}
                label={value + " kg"}
                selected={draft.increment === value}
                onPress={() => edit({ ...draft, increment: value })}
              />
            ))}
          </View>
          <TextInput
            accessibilityLabel="Incremento de peso"
            placeholder="Por defecto del ciclo"
            placeholderTextColor="#626c7c"
            keyboardType="decimal-pad"
            value={draft.increment ?? ""}
            onChangeText={(increment) => edit({ ...draft, increment })}
            style={styles.input}
          />
          <View style={styles.row}>
            <Text style={styles.label}>Equipamiento</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Añadir equipamiento"
              onPress={() =>
                edit({
                  ...draft,
                  equipment: [
                    ...(draft.equipment ?? []),
                    {
                      id:
                        globalThis.crypto?.randomUUID?.() ??
                        Date.now().toString(36) +
                          Math.random().toString(36).slice(2),
                      name: "",
                      increment: "",
                    },
                  ],
                })
              }
              style={styles.iconButton}
            >
              <Plus size={20} color={teal} />
            </Pressable>
          </View>
          <TextInput
            accessibilityLabel="Equipamiento habitual"
            placeholder="Habitual"
            placeholderTextColor="#626c7c"
            value={draft.defaultEquipmentName ?? ""}
            onChangeText={(defaultEquipmentName) =>
              edit({ ...draft, defaultEquipmentName })
            }
            style={styles.input}
          />
          {(draft.equipment ?? []).map((item, index) => (
            <View key={item.id} style={{ gap: 6, paddingTop: 6 }}>
              <View style={styles.row}>
                <TextInput
                  accessibilityLabel={`Nombre de equipamiento ${index + 1}`}
                  placeholder="Ej. Polea doble"
                  placeholderTextColor="#626c7c"
                  value={item.name}
                  onChangeText={(name) =>
                    edit({
                      ...draft,
                      equipment: draft.equipment?.map((option) =>
                        option.id === item.id ? { ...option, name } : option,
                      ),
                    })
                  }
                  style={[styles.input, { flex: 1 }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar equipamiento ${index + 1}`}
                  onPress={() =>
                    edit({
                      ...draft,
                      equipment: draft.equipment?.filter(
                        (option) => option.id !== item.id,
                      ),
                    })
                  }
                  style={styles.iconButton}
                >
                  <Trash2 size={18} color="#a83745" />
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel={`Incremento de equipamiento ${index + 1}`}
                placeholder="Incremento (kg), opcional"
                placeholderTextColor="#626c7c"
                keyboardType="decimal-pad"
                value={item.increment}
                onChangeText={(increment) =>
                  edit({
                    ...draft,
                    equipment: draft.equipment?.map((option) =>
                      option.id === item.id ? { ...option, increment } : option,
                    ),
                  })
                }
                style={styles.input}
              />
            </View>
          ))}
          <Text style={styles.label}>Músculo principal</Text>
          <View style={styles.chips}>
            {MUSCLE_GROUPS.map((muscle) => (
              <Chip
                key={muscle}
                label={muscle}
                selected={draft.primary === muscle}
                onPress={() =>
                  edit({
                    ...draft,
                    primary: muscle,
                    secondary: draft.secondary.filter(
                      (item) => item !== muscle,
                    ),
                  })
                }
              />
            ))}
          </View>
          {draft.primary && (
            <>
              <Text style={styles.label}>Músculos secundarios</Text>
              <View style={styles.chips}>
                {MUSCLE_GROUPS.filter((muscle) => muscle !== draft.primary).map(
                  (muscle) => (
                    <Chip
                      key={muscle}
                      label={muscle}
                      selected={draft.secondary.includes(muscle)}
                      onPress={() =>
                        edit({
                          ...draft,
                          secondary: draft.secondary.includes(muscle)
                            ? draft.secondary.filter((item) => item !== muscle)
                            : [...draft.secondary, muscle],
                        })
                      }
                    />
                  ),
                )}
              </View>
            </>
          )}
          {!!error && (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          )}
          {confirmDelete && (
            <Text style={styles.subtle}>
              ¿Quitar este ejercicio del catálogo?
            </Text>
          )}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                confirmDelete ? "Conservar ejercicio" : "Cancelar"
              }
              style={[styles.iconButton, { backgroundColor: "#edf1f3" }]}
              onPress={() => {
                if (confirmDelete) setConfirmDelete(false);
                else if (createOnOpen && onCancelCreate) onCancelCreate();
                else edit(null);
                showError("");
              }}
            >
              <X size={21} color="#535b6b" />
            </Pressable>
            {draft.id && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  confirmDelete ? "Confirmar borrado" : "Borrar ejercicio"
                }
                style={[
                  styles.iconButton,
                  { backgroundColor: confirmDelete ? "#a83745" : "#fcecef" },
                ]}
                onPress={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    showError("");
                    return;
                  }
                  if (draft.id && onDelete(draft.id)) {
                    edit(null);
                    setConfirmDelete(false);
                    showError("");
                  } else
                    showError(
                      "No se pudo borrar el ejercicio. Inténtalo de nuevo.",
                    );
                }}
              >
                <Trash2 size={20} color={confirmDelete ? "white" : "#a83745"} />
              </Pressable>
            )}
            {!confirmDelete && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Guardar ejercicio"
                style={[styles.iconButton, { backgroundColor: teal }]}
                onPress={save}
              >
                <Save size={20} color="white" />
              </Pressable>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text style={[styles.subtle, selected && styles.group]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14, marginTop: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heading: { fontSize: 21, fontWeight: "700", color: "#171b26" },
  label: { fontSize: 16, fontWeight: "600", color: "#171b26" },
  subtle: { fontSize: 14, color: "#535b6b" },
  group: { fontSize: 14, fontWeight: "600", color: teal },
  fill: { flex: 1, minWidth: 0, gap: 3 },
  cta: {
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: teal,
    borderRadius: 24,
    paddingHorizontal: 13,
  },
  ctaText: { color: "white", fontWeight: "600", fontSize: 14 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    padding: 15,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#dfe8e8",
    gap: 10,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 11,
    borderRadius: 20,
    backgroundColor: "#edf1f3",
  },
  selected: { backgroundColor: "#d4f3ec" },
  search: { backgroundColor: "white", paddingHorizontal: 13, borderRadius: 14 },
  searchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontSize: 16,
    color: "#171b26",
  },
  input: {
    backgroundColor: "#f2f6f7",
    paddingHorizontal: 11,
    borderRadius: 12,
    minHeight: 44,
    fontSize: 16,
    color: "#171b26",
  },
  exercise: {
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#dfe8e8",
    paddingTop: 8,
  },
  error: { fontSize: 14, color: "#a83745" },
});
