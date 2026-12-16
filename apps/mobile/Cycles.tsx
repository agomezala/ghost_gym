import { Calendar } from "./Calendar";
import { dateKey } from "./scheduledWorkouts";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react-native";
import {
  asLocalDate,
  localToday,
  progressionTemplates,
  targetForWeek,
  workoutsForWeek,
} from "./src/domain/planning";
import type {
  CycleDay,
  CycleProgression,
  ProgressionTemplate,
  Exercise,
  Routine,
  TrainingCycle,
} from "./src/domain/training";

const teal = "#006c63";
const weekdays = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

export default function Cycles({
  cycles,
  routines,
  exercises,
  onSave,
  onDelete,
}: {
  cycles: readonly TrainingCycle[];
  routines: readonly Routine[];
  exercises: readonly Exercise[];
  onSave: (cycle: TrainingCycle) => boolean;
  onDelete: (cycle: TrainingCycle) => boolean;
}) {
  const [creating, create] = useState(false);
  const [editing, setEditing] = useState<TrainingCycle | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selected, select] = useState<TrainingCycle | null>(null);
  const [week, setWeek] = useState(1);
  const [expanded, expand] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState(localToday);
  const [duration, setDuration] = useState("6");
  const [method, setMethod] = useState<ProgressionTemplate>("manual");
  const [increment, setIncrement] = useState("2,5");
  const [increase, setIncrease] = useState("5");
  const [days, setDays] = useState<CycleDay[]>([]);
  const [editingDay, editDay] = useState<number | null>(null);
  const [error, setError] = useState("");

  function versionFor(routineId: string, versionId?: string) {
    return routines
      .find((routine) => routine.id === routineId)
      ?.versions.find((version) => version.id === versionId);
  }
  function assign(weekday: number, routine?: Routine) {
    const next = days.filter((day) => day.weekday !== weekday);
    if (routine)
      next.push({
        weekday,
        routineId: routine.id,
        routineVersionId: routine.versions[routine.versions.length - 1].id,
        optional:
          days.find((day) => day.weekday === weekday)?.optional ??
          !!routine.versions.at(-1)?.optional,
      });
    setDays(next);
    editDay(null);
  }
  function openEditor(cycle?: TrainingCycle) {
    setEditing(cycle ?? null);
    setName(cycle?.name ?? "");
    setDate(cycle?.startsOn ?? localToday());
    setDuration(String(cycle?.weeks ?? 6));
    setMethod(cycle?.progression?.kind ?? "manual");
    setIncrement(
      cycle?.progression?.kind === "double"
        ? String(cycle.progression.incrementGrams / 1000)
        : "2,5",
    );
    setIncrease(
      cycle?.progression?.kind === "undulating"
        ? String(cycle.progression.heavyWeekIncreasePercent)
        : "5",
    );
    setDays(cycle ? [...cycle.days] : []);
    editDay(null);
    setError("");
    create(true);
  }
  function save() {
    const startsOn = asLocalDate(date.trim());
    const weeks = Number(duration);
    if (
      !name.trim() ||
      !startsOn ||
      !Number.isInteger(weeks) ||
      weeks < 1 ||
      weeks > 52 ||
      !days.length
    ) {
      setError(
        "Indica un nombre, una fecha válida, entre 1 y 52 semanas y al menos un día de entrenamiento.",
      );
      return;
    }
    const incrementGrams = Math.round(
      Number(increment.replace(",", ".")) * 1000,
    );
    const heavyWeekIncreasePercent = Number(increase.replace(",", "."));
    if (
      (method === "double" &&
        (!Number.isSafeInteger(incrementGrams) || incrementGrams <= 0)) ||
      (method === "undulating" &&
        (!increase.trim() ||
          !Number.isFinite(heavyWeekIncreasePercent) ||
          heavyWeekIncreasePercent < 0 ||
          heavyWeekIncreasePercent > 100))
    ) {
      setError(
        method === "double"
          ? "Indica un incremento de peso mayor que cero."
          : "Indica un porcentaje entre 0 y 100.",
      );
      return;
    }
    const progression: CycleProgression =
      method === "double"
        ? { kind: method, incrementGrams }
        : method === "undulating"
          ? { kind: method, heavyWeekIncreasePercent }
          : { kind: "manual" };
    const cycle = {
      id:
        editing?.id ??
        globalThis.crypto?.randomUUID?.() ??
        Date.now().toString(36) + Math.random().toString(36).slice(2),
      name: name.trim(),
      startsOn,
      weeks,
      progression,
      days,
    };
    if (!onSave(cycle)) {
      setError("No se pudo guardar el ciclo en este dispositivo.");
      return;
    }
    create(false);
    select(cycle);
    setWeek(1);
    expand(null);
  }

  if (selected && !creating)
    return (
      <View style={s.stack}>
        <Action
          label="Volver a ciclos"
          onPress={() => {
            setConfirmDelete(false);
            setError("");
            select(null);
          }}
        />
        <Text style={s.heading}>{selected.name}</Text>
        <View style={s.card}>
          <View style={s.row}>
            <Text style={s.secondary}>Fecha de inicio</Text>
            <Text style={s.label}>{formatDay(selected.startsOn, 0)}</Text>
          </View>
          <View style={s.row}>
            <Text style={s.secondary}>Fecha de fin</Text>
            <Text style={s.label}>
              {formatDay(selected.startsOn, selected.weeks * 7 - 1)}
            </Text>
          </View>
          {confirmDelete ? (
            <>
              <Text style={s.secondary}>
                ¿Eliminar la planificación? Las sesiones registradas se
                conservarán.
              </Text>
              <View style={s.row}>
                <Action
                  label="Cancelar"
                  onPress={() => setConfirmDelete(false)}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (onDelete(selected)) {
                      setConfirmDelete(false);
                      select(null);
                      setError("");
                    } else setError("No se pudo eliminar el ciclo.");
                  }}
                  style={s.action}
                >
                  <Text style={s.error}>Confirmar eliminación</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={s.row}>
              <Action
                label="Editar ciclo"
                onPress={() => openEditor(selected)}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setError("");
                  setConfirmDelete(true);
                }}
                style={s.action}
              >
                <Text style={s.error}>Eliminar ciclo</Text>
              </Pressable>
            </View>
          )}
          {!!error && (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {error}
            </Text>
          )}
        </View>
        <Text style={s.secondary}>
          {selected.weeks} semanas · {selected.days.length} días de
          entrenamiento por semana
        </Text>
        {selected.progression && (
          <Text style={s.secondary}>
            {
              progressionTemplates.find(
                (item) => item.id === selected.progression?.kind,
              )?.label
            }
            {selected.progression.kind === "double"
              ? " · +" +
                (selected.progression.incrementGrams / 1000).toLocaleString(
                  "es-ES",
                ) +
                " kg al alcanzar el objetivo"
              : ""}
            {selected.progression.kind === "undulating"
              ? " · +" +
                selected.progression.heavyWeekIncreasePercent +
                " % en semanas pares"
              : ""}
          </Text>
        )}
        <View style={[s.card, s.row]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Semana anterior"
            disabled={week <= 1}
            onPress={() => {
              setWeek(week - 1);
              expand(null);
            }}
            style={s.icon}
          >
            <ChevronLeft color={week <= 1 ? "#a4aeb5" : teal} />
          </Pressable>
          <Text style={s.label}>
            Semana {week} de {selected.weeks}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Semana siguiente"
            disabled={week >= selected.weeks}
            onPress={() => {
              setWeek(week + 1);
              expand(null);
            }}
            style={s.icon}
          >
            <ChevronRight color={week >= selected.weeks ? "#a4aeb5" : teal} />
          </Pressable>
        </View>
        {workoutsForWeek(selected, week).map((workout) => {
          const version = versionFor(
            workout.routineId,
            workout.routineVersionId,
          );
          const open = expanded === workout.id;
          const dateLabel = new Date(
            workout.localDate + "T12:00:00Z",
          ).toLocaleDateString("es-ES", {
            weekday: "long",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          });
          return (
            <View key={workout.id} style={s.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => expand(open ? null : workout.id)}
                style={s.row}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>
                    {version?.name ?? "Rutina no disponible"}
                  </Text>
                  <Text style={s.secondary}>
                    {dateLabel}
                    {(workout.optional ?? version?.optional)
                      ? " · Opcional"
                      : ""}
                    {version ? " · Versión " + version.number : ""}
                  </Text>
                </View>
                <ChevronRight color={teal} size={19} />
              </Pressable>
              {open &&
                version?.exercises.map((row) => (
                  <View key={row.id} style={s.exercise}>
                    <Text style={s.label}>
                      {exercises.find((item) => item.id === row.exerciseId)
                        ?.name ?? "Ejercicio"}
                    </Text>
                    {row.sets.map((target, i) => {
                      const goal = targetForWeek(
                        target,
                        selected.progression ??
                          (version.progression === "undulating"
                            ? {
                                kind: "undulating",
                                heavyWeekIncreasePercent: 0,
                              }
                            : { kind: "manual" }),
                        week,
                      );
                      return (
                        <Text key={goal.id} style={s.secondary}>
                          {i + 1} ·{" "}
                          {goal.minReps === goal.maxReps
                            ? goal.minReps
                            : goal.minReps + "–" + goal.maxReps}{" "}
                          reps
                          {goal.rir === null
                            ? ""
                            : " · RIR " +
                              goal.rir +
                              (goal.maxRir && goal.maxRir > goal.rir
                                ? "–" + goal.maxRir
                                : "")}
                          {goal.weightGrams === null
                            ? ""
                            : " · " +
                              (goal.weightGrams / 1000).toLocaleString(
                                "es-ES",
                              ) +
                              " kg"}
                        </Text>
                      );
                    })}
                  </View>
                ))}
            </View>
          );
        })}
      </View>
    );

  if (!creating)
    return (
      <View style={s.stack}>
        <Pressable
          accessibilityRole="button"
          disabled={!routines.length}
          style={[s.primary, { opacity: routines.length ? 1 : 0.45 }]}
          onPress={() => openEditor()}
        >
          <Plus color="white" size={18} />
          <Text style={s.primaryText}>Nuevo ciclo</Text>
        </Pressable>
        {!routines.length && (
          <Text style={s.secondary}>
            Crea una rutina antes de asignarla a un ciclo.
          </Text>
        )}
        {cycles.map((cycle) => (
          <Pressable
            accessibilityRole="button"
            key={cycle.id}
            style={[s.card, s.row]}
            onPress={() => {
              select(cycle);
              setWeek(1);
              expand(null);
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{cycle.name}</Text>
              <Text style={s.secondary}>
                {cycle.weeks} semanas · {cycle.days.length} días por semana
              </Text>
            </View>
            <ChevronRight color={teal} size={19} />
          </Pressable>
        ))}
      </View>
    );

  return (
    <View style={s.stack}>
      <Action
        label="Cancelar"
        onPress={() => {
          setError("");
          create(false);
        }}
      />
      <View style={s.card}>
        <Field label="Nombre del ciclo" value={name} onChange={setName} />
        <View style={{ gap: 5 }}>
          <Text style={s.secondary}>Fecha de inicio</Text>
          <Calendar
            field
            title={new Date(date + "T12:00:00").toLocaleDateString("es-ES", {
              dateStyle: "long",
            })}
            date={new Date(date + "T12:00:00")}
            today={new Date(localToday() + "T12:00:00")}
            onChange={(value) => setDate(dateKey(value))}
          />
        </View>
        <Field
          label="Duración en semanas"
          value={duration}
          onChange={setDuration}
          numeric
        />
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Progresión del ciclo</Text>
        <View style={s.options}>
          {progressionTemplates.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: item.id === method }}
              onPress={() => setMethod(item.id)}
              style={[
                s.action,
                {
                  borderRadius: 18,
                  backgroundColor: item.id === method ? "#d4f3ec" : "#f2f6f7",
                },
              ]}
            >
              <Text style={s.actionText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.secondary}>
          {progressionTemplates.find((item) => item.id === method)?.summary}
        </Text>
        {method === "double" && (
          <Field
            label="Incremento por ejercicio (kg)"
            value={increment}
            onChange={setIncrement}
            numeric
          />
        )}
        {method === "undulating" && (
          <Field
            label="Subida en semana intensa (%)"
            value={increase}
            onChange={setIncrease}
            numeric
          />
        )}
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Días de entrenamiento</Text>
        {weekdays.map((day, weekday) => {
          const slot = days.find((item) => item.weekday === weekday);
          const version =
            slot && versionFor(slot.routineId, slot.routineVersionId);
          const optional = slot?.optional ?? !!version?.optional;
          return (
            <View key={day} style={s.exercise}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={day + ", " + (version?.name ?? "descanso")}
                accessibilityState={{ expanded: editingDay === weekday }}
                onPress={() => editDay(editingDay === weekday ? null : weekday)}
                style={s.row}
              >
                <Text style={s.label}>{day}</Text>
                <Text style={s.secondary}>{version?.name ?? "Descanso"}</Text>
                <ChevronRight size={16} color={teal} />
              </Pressable>
              {slot && (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${day} opcional`}
                  accessibilityState={{ checked: optional }}
                  onPress={() =>
                    setDays((current) =>
                      current.map((item) =>
                        item.weekday === weekday
                          ? { ...item, optional: !optional }
                          : item,
                      ),
                    )
                  }
                  style={[
                    s.action,
                    {
                      alignSelf: "flex-end",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 5,
                      borderWidth: 1,
                      borderStyle: "dashed",
                      borderColor: teal,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {optional && (
                      <Text
                        style={{ color: teal, fontSize: 11, lineHeight: 13 }}
                      >
                        ✓
                      </Text>
                    )}
                  </View>
                  <Text style={{ color: teal, fontSize: 14 }}>Opcional</Text>
                </Pressable>
              )}
              {editingDay === weekday && (
                <View style={s.options}>
                  <Action label="Descanso" onPress={() => assign(weekday)} />
                  {routines.map((routine) => (
                    <Action
                      key={routine.id}
                      label={routine.versions[routine.versions.length - 1].name}
                      onPress={() => assign(weekday, routine)}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={s.error}>
          {error}
        </Text>
      )}
      <Pressable accessibilityRole="button" style={s.primary} onPress={save}>
        <Text style={s.primaryText}>
          {editing ? "Guardar cambios" : "Guardar ciclo"}
        </Text>
      </Pressable>
    </View>
  );
}

function formatDay(start: string, offset: number) {
  const date = new Date(start + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toLocaleDateString("es-ES", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={s.action} onPress={onPress}>
      <Text style={s.actionText}>{label}</Text>
    </Pressable>
  );
}
function Field({
  label,
  value,
  onChange,
  numeric,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
}) {
  return (
    <View>
      <Text style={s.secondary}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? "decimal-pad" : "default"}
        style={s.input}
      />
    </View>
  );
}
const s = StyleSheet.create({
  stack: { gap: 12, marginTop: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  card: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#dfe8e8",
    gap: 10,
  },
  heading: { fontSize: 20, fontWeight: "700", color: "#171b26" },
  label: { fontSize: 16, fontWeight: "600", color: "#171b26" },
  secondary: { fontSize: 14, color: "#535b6b" },
  icon: {
    width: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    marginTop: 5,
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: "#f2f6f7",
    paddingHorizontal: 10,
    fontSize: 16,
    color: "#171b26",
  },
  primary: {
    minHeight: 48,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    backgroundColor: teal,
  },
  primaryText: { color: "white", fontSize: 16, fontWeight: "600" },
  action: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
    alignSelf: "flex-start",
  },
  actionText: { color: teal, fontWeight: "600", fontSize: 15 },
  exercise: {
    gap: 5,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#dfe8e8",
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  error: { color: "#a83745", fontSize: 14 },
});
