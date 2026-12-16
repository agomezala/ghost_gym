import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react-native";
import {
  asLocalDate,
  localToday,
  targetForWeek,
  workoutsForWeek,
} from "./src/domain/planning";
import type {
  CycleDay,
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
}: {
  cycles: readonly TrainingCycle[];
  routines: readonly Routine[];
  exercises: readonly Exercise[];
  onSave: (cycle: TrainingCycle) => boolean;
}) {
  const [creating, create] = useState(false);
  const [selected, select] = useState<TrainingCycle | null>(null);
  const [week, setWeek] = useState(1);
  const [expanded, expand] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [date, setDate] = useState(localToday);
  const [duration, setDuration] = useState("6");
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
      });
    setDays(next);
    editDay(null);
  }
  function newCycle() {
    setName("");
    setDate(localToday());
    setDuration("6");
    setDays([]);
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
    const cycle = {
      id:
        globalThis.crypto?.randomUUID?.() ??
        Date.now().toString(36) + Math.random().toString(36).slice(2),
      name: name.trim(),
      startsOn,
      weeks,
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

  if (selected)
    return (
      <View style={s.stack}>
        <Action label="Volver a ciclos" onPress={() => select(null)} />
        <Text style={s.heading}>{selected.name}</Text>
        <Text style={s.secondary}>
          {selected.weeks} semanas · {selected.days.length} días de
          entrenamiento por semana
        </Text>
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
                        version.progression,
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
          onPress={newCycle}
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
      <Action label="Cancelar" onPress={() => create(false)} />
      <View style={s.card}>
        <Field label="Nombre del ciclo" value={name} onChange={setName} />
        <Field label="Fecha de inicio" value={date} onChange={setDate} />
        <Text style={s.secondary}>AAAA-MM-DD</Text>
        <Field
          label="Duración en semanas"
          value={duration}
          onChange={setDuration}
          numeric
        />
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Días de entrenamiento</Text>
        {weekdays.map((day, weekday) => {
          const slot = days.find((item) => item.weekday === weekday);
          const version =
            slot && versionFor(slot.routineId, slot.routineVersionId);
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
        <Text style={s.primaryText}>Guardar ciclo</Text>
      </Pressable>
    </View>
  );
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
        keyboardType={numeric ? "number-pad" : "default"}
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
