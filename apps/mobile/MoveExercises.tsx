import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar } from "./Calendar";
import {
  dateKey,
  moveWorkoutExercise,
  prepareScheduledWorkout,
  readWorkoutRecord,
  type CalendarDay,
} from "./scheduledWorkouts";

const teal = "#006c63";

export default function MoveExercises({
  date,
  today,
  dates,
  onMoved,
}: {
  date: Date;
  today: Date;
  dates: ReadonlyMap<string, CalendarDay>;
  onMoved: (destination: Date) => void;
}) {
  const destinationDefault = today;
  const previous = [...dates.entries()]
    .filter(([key, day]) => key < dateKey(destinationDefault) && day.workout)
    .sort(([a], [b]) => b.localeCompare(a))
    .find(([, day]) => {
      const record = readWorkoutRecord(day.workout!);
      return (record?.snapshot ?? day.workout!)?.exercises.some(
        (_, i) => !record?.log?.[i]?.length,
      );
    });
  const [origin, setOrigin] = useState(() =>
    dateKey(date) === dateKey(today) && previous
      ? new Date(previous[0] + "T12:00:00")
      : date,
  );
  const [destination, setDestination] = useState(destinationDefault);
  const [selected, select] = useState<number | null>(null);
  const [error, setError] = useState("");
  const workout = prepareScheduledWorkout(
    dates.get(dateKey(origin)),
    dateKey(origin),
    dates,
  );
  const record = workout ? readWorkoutRecord(workout) : null;
  const items =
    workout?.exercises
      .map((exercise, index) => ({ exercise, index }))
      .filter(({ index }) => !record?.log?.[index]?.length) ?? [];
  const label = (d: Date) =>
    d.toLocaleDateString("es-ES", { dateStyle: "long" });
  function move() {
    if (selected === null) return;
    try {
      moveWorkoutExercise(dateKey(origin), dateKey(destination), selected);
      onMoved(destination);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudo mover el ejercicio.",
      );
    }
  }
  return (
    <View style={s.stack}>
      <Text style={s.small}>Elige el día de origen y el de destino.</Text>
      <Text style={s.small}>Origen</Text>
      <Calendar
        field
        label="Elegir fecha de origen"
        title={label(origin)}
        date={origin}
        today={today}
        onChange={(d) => {
          setOrigin(d);
          select(null);
          setError("");
        }}
      />
      <Text style={s.small}>Destino</Text>
      <Calendar
        field
        label="Elegir fecha de destino"
        title={label(destination)}
        date={destination}
        today={today}
        onChange={(d) => {
          setDestination(d);
          setError("");
        }}
      />
      {workout && (
        <Text style={s.bold}>{workout.name} · Ejercicios pendientes</Text>
      )}
      {items.map(({ exercise, index }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: selected === index }}
          key={index}
          onPress={() => select(index)}
          style={[
            s.choice,
            { backgroundColor: selected === index ? "#d4f3ec" : "#f2f6f7" },
          ]}
        >
          <Text style={s.bold}>{exercise.name}</Text>
          <Text style={s.small}>{exercise.targets.length} series</Text>
        </Pressable>
      ))}
      {!items.length && (
        <Text style={s.small}>
          No hay ejercicios sin series registradas en este día.
        </Text>
      )}
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={{ color: "#a83745" }}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={selected === null || dateKey(origin) === dateKey(destination)}
        onPress={move}
        style={[
          s.primary,
          {
            opacity:
              selected === null || dateKey(origin) === dateKey(destination)
                ? 0.4
                : 1,
          },
        ]}
      >
        <Text style={{ color: "white", fontWeight: "600", fontSize: 16 }}>
          Mover ejercicio
        </Text>
      </Pressable>
    </View>
  );
}
const s = StyleSheet.create({
  stack: { gap: 10 },
  small: { fontSize: 14, color: "#535b6b" },
  bold: { fontSize: 16, fontWeight: "600", color: "#171b26" },
  choice: {
    borderRadius: 13,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 3,
  },
  primary: {
    borderRadius: 22,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: teal,
  },
});
