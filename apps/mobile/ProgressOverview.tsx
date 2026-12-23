import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react-native";
import type { Exercise } from "./src/domain/training";
import type {
  RetainedWorkout,
  WorkoutHistoryRecord,
} from "./scheduledWorkouts";
import {
  progressPeriod,
  monthlyProgressPeriod,
  readProgressHistory,
  summarizeProgress,
} from "./progressMetrics";

const teal = "#006c63";
const muted = "#535b6b";
const rounded = (value: number) =>
  value.toLocaleString("es-ES", { maximumFractionDigits: 1 });

export default function ProgressOverview({
  workouts,
  catalog,
  today,
  currentRecord,
}: {
  workouts: RetainedWorkout[];
  catalog: readonly Exercise[];
  today: Date;
  currentRecord?: { workoutId: string; record: WorkoutHistoryRecord };
}) {
  const currentYear = today.getFullYear();
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState<"month" | "year">("month");
  const [month, setMonth] = useState(
    () => new Date(currentYear, today.getMonth(), 1, 12),
  );
  const [comparison, setComparison] = useState(
    () => new Date(currentYear, today.getMonth() - 1, 1, 12),
  );
  const [editingMonth, setEditingMonth] = useState<
    "current" | "previous" | null
  >(null);
  const [pickerYear, setPickerYear] = useState(currentYear);
  const [showExercises, show] = useState(false);
  const [selectedLift, selectLift] = useState<string | null>(null);
  const year = currentYear - offset;
  const storedHistory = useMemo(
    () => readProgressHistory(workouts),
    [workouts],
  );
  const history = currentRecord
    ? storedHistory.map((source) =>
        source.entry.day.workout?.id === currentRecord.workoutId
          ? { ...source, record: currentRecord.record }
          : source,
      )
    : storedHistory;
  const earliest = history.reduce(
    (min, item) => Math.min(min, Number(item.entry.date.slice(0, 4))),
    currentYear - 1,
  );
  const monthly = mode === "month";
  const current = monthly
    ? monthlyProgressPeriod(month, today)
    : progressPeriod(year, today, offset === 0);
  const previous = monthly
    ? monthlyProgressPeriod(comparison, today)
    : progressPeriod(year - 1, today, offset === 0);
  const monthLabel = (value: Date) =>
    value
      .toLocaleDateString("es-ES", { month: "short", year: "numeric" })
      .replace(" de ", " ");
  const currentLabel = monthly ? monthLabel(month) : String(year);
  const previousLabel = monthly ? monthLabel(comparison) : String(year - 1);
  function openMonth(which: "current" | "previous") {
    setPickerYear((which === "current" ? month : comparison).getFullYear());
    setEditingMonth(editingMonth === which ? null : which);
  }
  const now = summarizeProgress(history, catalog, current);
  const before = summarizeProgress(history, catalog, previous);
  const groupNames = [
    ...new Set([...now.groups.keys(), ...before.groups.keys()]),
  ].sort(
    (a, b) =>
      (now.groups.get(b) ?? 0) - (now.groups.get(a) ?? 0) ||
      a.localeCompare(b, "es"),
  );
  const scale = Math.max(1, ...now.groups.values(), ...before.groups.values());
  const lifts = [
    ...new Set([...now.lifts.keys(), ...before.lifts.keys()]),
  ].sort((a, b) =>
    (now.lifts.get(a)?.name ?? before.lifts.get(a)?.name ?? "").localeCompare(
      now.lifts.get(b)?.name ?? before.lifts.get(b)?.name ?? "",
      "es",
    ),
  );
  const activeLift =
    selectedLift && lifts.includes(selectedLift) ? selectedLift : lifts[0];
  const currentLift = now.lifts.get(activeLift);
  const previousLift = before.lifts.get(activeLift);
  const percent = (numerator: number, denominator: number) =>
    denominator ? Math.round((numerator * 100) / denominator) + " %" : "—";
  return (
    <View style={s.stack}>
      <View style={s.segment}>
        {(["month", "year"] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === item }}
            onPress={() => {
              setMode(item);
              setEditingMonth(null);
            }}
            style={[s.segmentItem, mode === item && s.segmentActive]}
          >
            <Text style={[s.segmentText, mode === item && { color: teal }]}>
              {item === "month" ? "Mensual" : "Anual"}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={s.card}>
        {monthly ? (
          <>
            <View style={s.row}>
              {(["current", "previous"] as const).map((which) => (
                <Pressable
                  key={which}
                  accessibilityRole="button"
                  accessibilityLabel={
                    which === "current"
                      ? "Elegir mes principal"
                      : "Elegir mes de comparación"
                  }
                  accessibilityState={{ expanded: editingMonth === which }}
                  style={[
                    s.monthButton,
                    editingMonth === which && { borderColor: teal },
                  ]}
                  onPress={() => openMonth(which)}
                >
                  <Text
                    style={[
                      s.small,
                      { color: which === "current" ? teal : "#70519e" },
                    ]}
                  >
                    {which === "current" ? "Mes principal" : "Comparar con"}
                  </Text>
                  <View style={s.row}>
                    <Text style={s.monthName}>
                      {which === "current" ? currentLabel : previousLabel}
                    </Text>
                    <ChevronDown size={16} color={muted} />
                  </View>
                </Pressable>
              ))}
            </View>
            {editingMonth && (
              <View style={s.monthGrid}>
                <View style={s.row}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Año anterior del selector"
                    onPress={() => setPickerYear(pickerYear - 1)}
                    style={s.icon}
                  >
                    <ChevronLeft color={teal} />
                  </Pressable>
                  <Text style={s.heading}>{pickerYear}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Año siguiente del selector"
                    disabled={pickerYear >= currentYear}
                    onPress={() => setPickerYear(pickerYear + 1)}
                    style={s.icon}
                  >
                    <ChevronRight
                      color={pickerYear >= currentYear ? "#969faa" : teal}
                    />
                  </Pressable>
                </View>
                <View style={s.monthCells}>
                  {Array.from({ length: 12 }, (_, index) => {
                    const candidate = new Date(pickerYear, index, 1, 12);
                    const chosen =
                      editingMonth === "current" ? month : comparison;
                    const selected =
                      chosen.getFullYear() === pickerYear &&
                      chosen.getMonth() === index;
                    const disabled =
                      pickerYear === currentYear && index > today.getMonth();
                    return (
                      <Pressable
                        key={index}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled }}
                        accessibilityLabel={candidate.toLocaleDateString(
                          "es-ES",
                          { month: "long", year: "numeric" },
                        )}
                        disabled={disabled}
                        onPress={() => {
                          if (editingMonth === "current") setMonth(candidate);
                          else setComparison(candidate);
                          setEditingMonth(null);
                        }}
                        style={[
                          s.monthCell,
                          selected && { backgroundColor: "#d4f3ec" },
                        ]}
                      >
                        <Text
                          style={[
                            s.segmentText,
                            disabled && { color: "#969faa" },
                            selected && { color: teal },
                          ]}
                        >
                          {candidate.toLocaleDateString("es-ES", {
                            month: "short",
                          })}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
            {((month.getFullYear() === currentYear &&
              month.getMonth() === today.getMonth()) ||
              (comparison.getFullYear() === currentYear &&
                comparison.getMonth() === today.getMonth())) && (
              <Text style={s.small}>
                El mes en curso incluye los datos hasta hoy.
              </Text>
            )}
          </>
        ) : (
          <>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Año anterior"
                disabled={year <= earliest}
                onPress={() => setOffset(offset + 1)}
                style={s.icon}
              >
                <ChevronLeft color={year <= earliest ? "#969faa" : teal} />
              </Pressable>
              <Text style={s.heading}>
                {year} vs. {year - 1}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Año siguiente"
                disabled={!offset}
                onPress={() => setOffset(offset - 1)}
                style={s.icon}
              >
                <ChevronRight color={!offset ? "#969faa" : teal} />
              </Pressable>
            </View>
            <Text style={[s.small, { textAlign: "center" }]}>
              {offset === 0
                ? "Del 1 de enero al " +
                  current.cutoff.toLocaleDateString("es-ES", {
                    day: "numeric",
                    month: "long",
                  }) +
                  " de cada año"
                : "Años completos"}
            </Text>
          </>
        )}
        <View style={[s.row, s.separator]}>
          <Text style={s.metricLabel}>Periodo</Text>
          <Text style={[s.value, s.periodValue, { color: teal }]}>
            {currentLabel}
          </Text>
          <Text style={[s.value, s.periodValue, { color: "#70519e" }]}>
            {previousLabel}
          </Text>
        </View>
        <Metric
          label="Sesiones registradas"
          current={now.finished ? String(now.finished) : "—"}
          previous={before.finished ? String(before.finished) : "—"}
        />
        <Metric
          label="Series de trabajo"
          current={now.finished ? String(now.workingSets) : "—"}
          previous={before.finished ? String(before.workingSets) : "—"}
        />
        <Metric
          label="Adherencia al plan"
          current={percent(now.complete, now.scheduled)}
          previous={percent(before.complete, before.scheduled)}
        />
        <Text style={s.small}>
          {!now.finished && !before.finished
            ? "Finaliza un entrenamiento para empezar a ver tus métricas."
            : !before.finished
              ? "Todavía no hay sesiones registradas para comparar con " +
                previousLabel +
                "."
              : "La adherencia cuenta las sesiones obligatorias completadas sobre las previstas hasta el final del periodo."}
        </Text>
      </View>
      {!!groupNames.length && (
        <View style={s.card}>
          <Text style={s.heading}>Trabajo por músculo</Text>
          <Text style={s.small}>Series de trabajo por músculo principal</Text>
          <View style={[s.row, { justifyContent: "flex-start", gap: 14 }]}>
            <Text style={{ color: teal, fontWeight: "700" }}>
              ● {currentLabel}
            </Text>
            <Text style={{ color: "#70519e", fontWeight: "700" }}>
              ● {previousLabel}
            </Text>
          </View>
          {groupNames.map((name) => (
            <View key={name} style={s.separator}>
              <Text style={s.metricLabel}>{name}</Text>
              <Bar
                value={now.groups.get(name) ?? 0}
                max={scale}
                color={teal}
                year={currentLabel}
                hasData={!!now.finished}
              />
              <Bar
                value={before.groups.get(name) ?? 0}
                max={scale}
                color="#70519e"
                year={previousLabel}
                hasData={!!before.finished}
              />
            </View>
          ))}
        </View>
      )}
      {!!activeLift && (
        <View style={s.card}>
          <Text style={s.heading}>Fuerza por ejercicio</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showExercises }}
            onPress={() => show(!showExercises)}
            style={[s.row, s.picker]}
          >
            <Text style={s.metricLabel}>
              {currentLift?.name ?? previousLift?.name}
            </Text>
            <Text style={s.small}>{showExercises ? "Cerrar" : "Cambiar"}</Text>
          </Pressable>
          {showExercises && (
            <View style={{ gap: 4 }}>
              {lifts.map((id) => (
                <Pressable
                  accessibilityRole="button"
                  key={id}
                  onPress={() => {
                    selectLift(id);
                    show(false);
                  }}
                  style={s.picker}
                >
                  <Text style={s.metricLabel}>
                    {now.lifts.get(id)?.name ?? before.lifts.get(id)?.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <Metric
            label={currentLabel}
            current={
              currentLift ? rounded(currentLift.bestGrams / 1000) + " kg" : "—"
            }
          />
          <Metric
            label={previousLabel}
            current={
              previousLift
                ? rounded(previousLift.bestGrams / 1000) + " kg"
                : "—"
            }
          />
          {currentLift && previousLift && (
            <Text style={s.metricLabel}>
              {currentLift.bestGrams > previousLift.bestGrams ? "+" : ""}
              {rounded(
                ((currentLift.bestGrams - previousLift.bestGrams) * 100) /
                  previousLift.bestGrams,
              )}{" "}
              % respecto a {previousLabel}
            </Text>
          )}
          <Text style={s.small}>
            Mejor peso estimado para una repetición (e1RM) en cada periodo.
          </Text>
        </View>
      )}
    </View>
  );
}
function Metric({
  label,
  current,
  previous,
}: {
  label: string;
  current: string;
  previous?: string;
}) {
  return (
    <View style={s.row}>
      <Text style={s.metricLabel}>{label}</Text>
      <Text style={[s.value, previous !== undefined && s.periodValue]}>
        {current}
      </Text>
      {previous !== undefined && (
        <Text style={[s.value, s.periodValue]}>{previous}</Text>
      )}
    </View>
  );
}
function Bar({
  value,
  max,
  color,
  year,
  hasData,
}: {
  value: number;
  max: number;
  color: string;
  year: string;
  hasData: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={
        hasData ? `${year}: ${value} series` : `${year}: sin registros`
      }
      style={[s.row, { marginTop: 5 }]}
    >
      <View style={s.track}>
        <View
          style={{
            backgroundColor: color,
            height: 6,
            borderRadius: 6,
            width: `${(100 * value) / max}%`,
          }}
        />
      </View>
      <Text style={[s.value, { minWidth: 36 }]}>{hasData ? value : "—"}</Text>
    </View>
  );
}
const s = StyleSheet.create({
  stack: { gap: 14, marginTop: 16 },
  segment: {
    flexDirection: "row",
    backgroundColor: "#e4ecee",
    padding: 3,
    borderRadius: 13,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 11,
    borderRadius: 10,
  },
  segmentActive: { backgroundColor: "white" },
  segmentText: { fontSize: 14, fontWeight: "600", color: "#535b6b" },
  monthButton: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#f5f8f8",
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e3eaeb",
    gap: 4,
  },
  monthName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#171b26",
    flexShrink: 1,
  },
  monthGrid: { gap: 8 },
  monthCells: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  monthCell: {
    width: "24%",
    paddingVertical: 12,
    borderRadius: 9,
    alignItems: "center",
  },
  periodValue: { width: 78, minWidth: 78, fontSize: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#dfe8e8",
    gap: 10,
  },
  heading: { fontSize: 19, fontWeight: "700", color: "#171b26" },
  small: { fontSize: 14, color: muted, lineHeight: 20 },
  metricLabel: { flex: 1, fontSize: 15, fontWeight: "600", color: "#171b26" },
  value: {
    minWidth: 53,
    textAlign: "right",
    fontSize: 15,
    color: "#171b26",
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "#edf4f3",
  },
  separator: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#dfe8e8",
  },
  track: { flex: 1, height: 6, backgroundColor: "#edf1f3", borderRadius: 6 },
  picker: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 10,
    backgroundColor: "#edf4f3",
    borderRadius: 12,
  },
});
