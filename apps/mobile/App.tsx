import BackupView from "./BackupView";
import { readGymSettings } from "./gymSettings";
import useWorkoutGuard, { type GuardSession } from "./useWorkoutGuard";
import MoveExercises from "./MoveExercises";
import WorkoutDayMark, {
  workoutStatusLabel,
  type WorkoutDayInfo,
} from "./WorkoutDayMark";
import { routineColor } from "./routineColors";
import ProgressOverview from "./ProgressOverview";
import {
  progressionGoalMet,
  suggestDoubleProgression,
} from "./src/domain/planning";
import {
  asPerformance,
  dateKey,
  effectiveProgression,
  recordsForExercise,
  prepareScheduledWorkout,
  readAgenda,
  readWorkoutRecord,
  workoutStorageKey,
  type ScheduledWorkout,
  type LoggedPerformance,
} from "./scheduledWorkouts";
import Routines from "./Routines";
import { read, write } from "./sessionStore";
import { Calendar, shift, diff } from "./Calendar";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Platform,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import {
  DatabaseBackup,
  House,
  ClipboardList,
  History,
  ChartNoAxesColumn,
  ChevronDown,
  Timer,
  Ellipsis,
  Play,
  Square,
  Minus,
  Plus,
  Check,
} from "lucide-react-native";

const demoRoutine = [
  { name: "Press inclinado", kg: 30, rir: 2, range: "6–10", ghost: [10, 9, 8] },
  { name: "Press plano", kg: 40, rir: 2, range: "8–12", ghost: [12, 10, 9] },
  {
    name: "Cruce de poleas",
    kg: 12.5,
    rir: 1,
    range: "10–15",
    ghost: [14, 12, 11],
  },
  { name: "Press militar", kg: 25, rir: 2, range: "6–10", ghost: [9, 8, 7] },
  {
    name: "Elevaciones laterales",
    kg: 7.5,
    rir: 1,
    range: "12–15",
    ghost: [15, 14, 12],
  },
  {
    name: "Extensión de tríceps",
    kg: 20,
    rir: 1,
    range: "10–12",
    ghost: [12, 11, 10],
  },
];
function displayRoutine(workout?: ScheduledWorkout) {
  if (!workout)
    return demoRoutine.map((item) => ({
      ...item,
      targets: undefined,
      ghostDetails: undefined,
      seriesCount: item.ghost.length,
      restSeconds: 150,
      weightIncrementGrams: undefined,
    }));
  return workout.exercises.map((item) => {
    const goal = item.targets[0];
    return {
      name: item.name,
      kg: (goal?.weightGrams ?? 0) / 1000,
      rir: goal?.rir ?? 0,
      range: goal ? goal.minReps + "–" + goal.maxReps : "",
      ghost: item.ghost?.map((entry) => entry.reps) ?? [],
      ghostDetails: item.ghost,
      targets: item.targets,
      seriesCount: item.targets.length,
      restSeconds: item.restSeconds ?? 150,
      weightIncrementGrams: item.weightIncrementGrams,
    };
  });
}
type DisplayRoutine = ReturnType<typeof displayRoutine>;
const emptyLog = (routine: DisplayRoutine) => routine.map(() => [] as number[]);
const firstReps = (item: DisplayRoutine[number], index = 0) =>
  item.targets?.[index]?.minReps ?? item.ghost[0] ?? 1;
const format = (v: number) =>
  v.toFixed(1).replace(/\.0$/, "").replace(".", ",");
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function comparePerformance(
  reps: number[],
  exercise: DisplayRoutine[number],
  actual: Record<number, { kg: string; rir: string }>,
) {
  if (!exercise.ghost.length) return { percent: 0, metric: "", record: false };
  if (exercise.ghostDetails && exercise.targets) {
    const targets = exercise.targets;
    const previous = exercise.ghostDetails.filter(
      (_, i) => targets[i].kind !== "warmup",
    );
    const current = reps
      .map((count, i) => asPerformance(count, actual[i], targets[i]))
      .filter((_, i) => targets[i].kind !== "warmup");
    return compareRecordedPerformance(previous, current);
  }
  const priorPeak =
    Math.round(exercise.kg * (1 + Math.max(...exercise.ghost) / 30) * 10) / 10;
  const peak =
    Math.round(
      Math.max(
        0,
        ...reps.map((count, i) => {
          const raw = actual[i]?.kg;
          const kg =
            raw && Number.isFinite(Number(raw)) ? Number(raw) : exercise.kg;
          return kg * (1 + count / 30);
        }),
      ) * 10,
    ) / 10;
  if (peak !== priorPeak) {
    return {
      percent: ((peak - priorPeak) / priorPeak) * 100,
      metric: "e1RM estimado",
      record: peak > priorPeak,
    };
  }
  const priorReps = sum(exercise.ghost);
  return {
    percent: ((sum(reps) - priorReps) / priorReps) * 100,
    metric: "repeticiones totales",
    record: false,
  };
}

function compareRecordedPerformance(
  previous: LoggedPerformance[],
  current: LoggedPerformance[],
) {
  const top = (sets: LoggedPerformance[]) =>
    Math.round(
      Math.max(
        0,
        ...sets.map(
          (set) => ((set.weightGrams ?? 0) / 1000) * (1 + set.reps / 30),
        ),
      ) * 10,
    ) / 10;
  if (!previous.length || previous.length !== current.length)
    return { percent: 0, metric: "", record: false };
  const baseline = top(previous),
    today = top(current);
  if (baseline > 0 && today > 0 && baseline !== today)
    return {
      percent: ((today - baseline) * 100) / baseline,
      metric: "e1RM estimado",
      record: today > baseline,
    };
  if (!current.every((set, i) => set.weightGrams === previous[i].weightGrams))
    return { percent: 0, metric: "e1RM estimado", record: false };
  const oldReps = sum(previous.map((set) => set.reps));
  return {
    percent: ((sum(current.map((set) => set.reps)) - oldReps) * 100) / oldReps,
    metric: "repeticiones totales",
    record: false,
  };
}

function GhostResult({ percent, metric }: { percent: number; metric: string }) {
  const ahead = percent > 0;
  const tied = percent === 0;
  const color = tied ? "#535b6b" : ahead ? "#087452" : "#a83745";
  const backgroundColor = tied ? "#edf0f4" : ahead ? "#e4f6ed" : "#fcecef";
  const size = Math.abs(percent);
  const number = size > 0 && size < 0.05 ? "<0,1" : format(size);
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={[
        s.row,
        {
          backgroundColor,
          borderRadius: 16,
          marginTop: 16,
          padding: 14,
          flexWrap: "wrap",
        },
      ]}
    >
      <View>
        <Text style={[s.bold, { color }]}>
          {tied
            ? "Empate con tu Ghost"
            : ahead
              ? "Vas por delante"
              : "Ghost por delante"}
        </Text>
        <Text style={[s.previous, { color }]}>{metric}</Text>
      </View>
      <Text style={[s.bold, { color, fontSize: 21 }]}>
        {ahead ? "+" : tied ? "" : "−"}
        {number} %
      </Text>
    </View>
  );
}

const mint = "#006c63",
  muted = "#535b6b";
function Glass({ children }: { children: React.ReactNode }) {
  const style = [s.glass, s.row];
  return isLiquidGlassAvailable() ? (
    <GlassView colorScheme="light" style={style}>
      {children}
    </GlassView>
  ) : (
    <View
      style={[
        ...style,
        { backgroundColor: "#ffffffbd" },
        Platform.OS === "web"
          ? ({ backdropFilter: "blur(24px)" } as object)
          : null,
      ]}
    >
      {children}
    </View>
  );
}
const initialReps = (routine: DisplayRoutine) =>
  routine.map((item) => firstReps(item));
type MetricItem = { name: string; kg: number; ghost: number[] };
const groups: Record<string, MetricItem[]> = {
  Push: demoRoutine,
  Pull: [
    { name: "Jalón al pecho", kg: 50, ghost: [10, 9, 8] },
    { name: "Remo con barra", kg: 40, ghost: [10, 10, 9] },
    { name: "Remo en polea", kg: 35, ghost: [12, 11, 10] },
    { name: "Face pull", kg: 15, ghost: [15, 14, 12] },
    { name: "Curl con barra", kg: 20, ghost: [10, 9, 9] },
    { name: "Curl martillo", kg: 10, ghost: [12, 10, 9] },
  ],
  Legs: [
    { name: "Sentadilla", kg: 60, ghost: [8, 8, 7] },
    { name: "Prensa", kg: 100, ghost: [12, 11, 10] },
    { name: "Peso muerto rumano", kg: 50, ghost: [10, 9, 8] },
    { name: "Extensión de cuádriceps", kg: 35, ghost: [12, 12, 10] },
    { name: "Curl femoral", kg: 30, ghost: [12, 10, 10] },
    { name: "Elevación de gemelos", kg: 45, ghost: [15, 14, 12] },
  ],
};
const timestamp = Date.now;
type Sheet =
  "backup" | "move" | "start" | "menu" | "finish" | "discard" | "reset" | null;
function initialSession(routine: DisplayRoutine) {
  return {
    start: 0,
    paused: 0,
    excluded: 0,
    finish: 0,
    finishReason: null as "manual" | "gym-exit" | null,
    log: emptyLog(routine),
    actual: routine.map(
      () => ({}) as Record<number, { kg: string; rir: string }>,
    ),
    notes: routine.map(() => ""),
    active: 0,
    drafts: initialReps(routine),
    end: 0,
    snapshot: null as ScheduledWorkout | null,
    acceptedLoads: {} as Record<string, number>,
  };
}
function restore(
  routine: DisplayRoutine,
  key?: string,
): ReturnType<typeof initialSession> {
  const initial = initialSession(routine);
  try {
    const saved = JSON.parse(read(key) || "null");
    // Unstarted sessions with a stored snapshot include transfers. Empty drafts can be
    // recreated from the current routine version, including any exercises added to it.
    if (key && saved && !saved.start && !saved.snapshot) return initial;
    return { ...initial, ...saved };
  } catch {
    return initial;
  }
}
export default function App() {
  const [today] = useState(() => shift(new Date(), 0));
  const [date, changeDate] = useState(today);
  const [agenda, setAgenda] = useState(readAgenda);
  const [gymSettings, setGymSettings] = useState(readGymSettings);
  const plannedMode = agenda.usesPlanning;
  const plannedDay = agenda.dates.get(dateKey(date));
  const prepared = useMemo(
    () => prepareScheduledWorkout(plannedDay, dateKey(date), agenda.dates),
    [plannedDay, date, agenda],
  );
  const sessionKey = prepared ? workoutStorageKey(prepared) : undefined;
  const [initial] = useState(() => {
    const initialRoutine = displayRoutine(prepared);
    return plannedMode && !prepared
      ? initialSession(initialRoutine)
      : restore(initialRoutine, sessionKey);
  });
  const [startExercise, setStartExercise] = useState(0);
  const [sheet, open] = useState<Sheet>(null),
    [error, fail] = useState(false);
  const [actual, setActual] = useState(initial.actual);
  const [snapshot, setSnapshot] = useState(initial.snapshot);
  const [acceptedLoads, setAcceptedLoads] = useState(initial.acceptedLoads);
  const [notes, setNotes] = useState(initial.notes);
  const [notesOpen, showNotes] = useState(false);
  const [equipmentOpen, showEquipment] = useState(false);
  const [selectedSeries, setSelectedSeries] = useState<number | null>(null);
  const [seriesField, setSeriesField] = useState<"reps" | "rir" | "kg">("reps");
  function selectSeries(
    index: number | null,
    field: "reps" | "rir" | "kg" = "reps",
  ) {
    setSelectedSeries(index);
    setSeriesField(field);
  }
  const [start, begin] = useState(initial.start),
    [paused, pause] = useState(initial.paused),
    [excluded, exclude] = useState(initial.excluded),
    [finish, finishAt] = useState(initial.finish);
  const [finishReason, setFinishReason] = useState(initial.finishReason);
  const running = !!start && !finish;
  const scheduled =
    start && prepared && snapshot?.id === prepared.id
      ? {
          ...snapshot,
          name: prepared.name,
          exercises: snapshot.exercises.map((item) => {
            const current = prepared.exercises.find(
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
        }
      : prepared;
  const routine = displayRoutine(scheduled);

  const [page, go] = useState(0),
    [log, update] = useState(initial.log),
    [active, select] = useState(initial.active),
    [details, showDetails] = useState(false),
    [drafts, setDrafts] = useState(initial.drafts),
    [end, rest] = useState(initial.end),
    [now, tick] = useState(Date.now);
  const n = drafts[active];
  function set(value: number) {
    setDrafts((old) => old.map((v, i) => (i === active ? value : v)));
  }
  const exercise = routine[active],
    sets = log[active];
  function targetActual(index: number) {
    const target = exercise.targets?.[index];
    return target
      ? {
          kg:
            target.weightGrams === null
              ? ""
              : String(target.weightGrams / 1000),
          rir: target.rir === null ? "" : String(target.rir),
        }
      : { kg: String(exercise.kg), rir: String(exercise.rir) };
  }
  function actualFor(index: number) {
    return actual[active][index] ?? targetActual(index);
  }
  function changeActual(index: number, field: "kg" | "rir", raw: string) {
    const value = raw.replace(",", ".");
    if (
      field === "kg"
        ? !/^\d*(\.\d{0,3})?$/.test(value)
        : !/^([0-9]|10)?$/.test(value)
    )
      return;
    setActual((old) =>
      old.map((row, i) =>
        i === active
          ? { ...row, [index]: { ...actualFor(index), [field]: value } }
          : row,
      ),
    );
  }
  const editingSaved = selectedSeries !== null && selectedSeries < sets.length;
  const selectorIndex = selectedSeries ?? sets.length;
  const selectorEntry = actualFor(selectorIndex);
  const selectorLabel = { reps: "Reps", rir: "RIR", kg: "Kg" }[seriesField];
  const selectorDisplay =
    seriesField === "reps"
      ? editingSaved
        ? sets[selectedSeries]
        : n
      : selectorEntry[seriesField].replace(".", ",") || "—";
  const cycleIncrement =
    plannedDay?.cycle.progression?.kind === "double"
      ? plannedDay.cycle.progression.incrementGrams
      : undefined;
  const weightIncrement =
    (exercise.weightIncrementGrams ?? cycleIncrement ?? 2500) / 1000;
  function adjustSeriesValue(delta: number) {
    if (seriesField === "reps") {
      const value = Math.max(
        1,
        (editingSaved ? sets[selectedSeries] : n) + delta,
      );
      if (editingSaved)
        save(sets.map((reps, i) => (i === selectedSeries ? value : reps)));
      else set(value);
      return;
    }
    const current = Number(selectorEntry[seriesField]) || 0;
    const value =
      seriesField === "rir"
        ? Math.min(10, Math.max(0, current + delta))
        : Math.round(Math.max(0, current + delta * weightIncrement) * 1000) /
          1000;
    changeActual(selectorIndex, seriesField, String(value));
  }
  const complete = log.every(
      (row, i) => row.length === routine[i]?.seriesCount,
    ),
    started = !!start;
  const logged = log.flat().length,
    target = routine.reduce((acc, item) => acc + item.seriesCount, 0);
  useEffect(() => {
    if (plannedMode && !sessionKey) return;
    try {
      write(
        JSON.stringify({
          start,
          paused,
          excluded,
          finish,
          finishReason,
          log,
          actual,
          notes,
          active,
          drafts,
          end,
          complete,
          snapshot,
          acceptedLoads,
        }),
        sessionKey,
      );
      queueMicrotask(() => fail(false));
    } catch {
      queueMicrotask(() => fail(true));
    }
  }, [
    plannedMode,
    sessionKey,
    complete,
    start,
    paused,
    excluded,
    finish,
    log,
    actual,
    notes,
    active,
    drafts,
    end,
    snapshot,
    acceptedLoads,
    finishReason,
  ]);
  const seconds = Math.max(
    0,
    Math.floor(((finish || paused || now) - start - excluded) / 1000),
  );
  const clock =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  function requestWorkout(i: number) {
    if (timestamp() < suppressDatePressUntil.current) return;
    if (start || finish) {
      resume(i);
      return;
    }
    setStartExercise(i);
    open("start");
  }
  function resume(i: number) {
    if (finish) {
      choose(i);
      go(1);
      return;
    }
    const time = timestamp();
    tick(time);
    if (!start) {
      if (scheduled) setSnapshot(scheduled);
      begin(time);
    }
    if (paused) {
      exclude(excluded + time - paused);
      if (end) rest(end + time - paused);
      pause(0);
    }
    choose(i);
    open(null);
    go(1);
  }
  function reset() {
    begin(0);
    finishAt(0);
    setFinishReason(null);
    pause(0);
    exclude(0);
    rest(0);
    update(emptyLog(routine));
    setSnapshot(null);
    setAcceptedLoads({});
    setActual(initialSession(routine).actual);
    setNotes(initialSession(routine).notes);
    showNotes(false);
    setDrafts(initialReps(routine));
    choose(0);
    open(null);
    go(0);
  }
  const finishedExercises = log.filter(
    (row, i) => row.length === routine[i].seriesCount,
  ).length;
  const objectiveResults =
    scheduled?.exercises.map((item, i) => {
      const progression = effectiveProgression(
        plannedDay?.cycle.progression,
        item,
      );
      const records = recordsForExercise(item, log[i] ?? [], actual[i], finish);
      const met = progressionGoalMet(progression, item.targets, records);
      const proposal = suggestDoubleProgression(
        progression,
        item.targets,
        records,
      );
      return { name: item.name, met, proposal };
    }) ?? [];
  const achieved = objectiveResults.filter((result) => result.met);
  const selectedEquipment = scheduled?.exercises[active];
  const equipmentCatalog = agenda.exercises.find(
    (item) => item.id === selectedEquipment?.exerciseId,
  );
  const equipmentOptions = equipmentCatalog?.equipment ?? [];
  const equipmentName = selectedEquipment?.equipmentId
    ? (equipmentOptions.find(
        (item) => item.id === selectedEquipment.equipmentId,
      )?.name ?? selectedEquipment.equipmentName)
    : (equipmentCatalog?.defaultEquipmentName ?? "Habitual");
  const canChangeEquipment =
    running && !sets.length && !!plannedDay && !!scheduled;
  function changeEquipment(id?: string) {
    if (
      !canChangeEquipment ||
      !scheduled ||
      !plannedDay ||
      id === selectedEquipment?.equipmentId
    ) {
      showEquipment(false);
      return;
    }
    const option = equipmentOptions.find((item) => item.id === id);
    if (id && !option) return;
    const original =
      plannedDay.workout?.exercises.find(
        (item) =>
          item.id === selectedEquipment?.id &&
          item.exerciseId === selectedEquipment?.exerciseId,
      ) ?? selectedEquipment;
    if (!original) return;
    const recalculated = prepareScheduledWorkout(
      {
        ...plannedDay,
        workout: {
          ...scheduled,
          exercises: scheduled.exercises.map((item, index) =>
            index === active ? original : item,
          ),
        },
      },
      dateKey(date),
      agenda.dates,
      {
        index: active,
        equipment: option,
        defaultIncrementGrams: equipmentCatalog?.weightIncrementGrams,
      },
    );
    const next = recalculated?.exercises[active];
    if (!next) return;
    setSnapshot({
      ...scheduled,
      exercises: scheduled.exercises.map((item, index) =>
        index === active ? next : item,
      ),
    });
    setActual((old) => old.map((row, index) => (index === active ? {} : row)));
    setAcceptedLoads((old) =>
      Object.fromEntries(
        Object.entries(old).filter(([key]) => key !== selectedEquipment?.id),
      ),
    );
    selectSeries(null);
    showEquipment(false);
  }
  const pendingRecommendation = selectedEquipment?.recommendation;

  function decideRecommendation(accept: boolean) {
    if (
      !scheduled ||
      !pendingRecommendation ||
      pendingRecommendation.decision ||
      !running ||
      sets.length
    )
      return;
    const updated = {
      ...scheduled,
      exercises: scheduled.exercises.map((item, i) =>
        i === active
          ? {
              ...item,
              recommendation: {
                ...pendingRecommendation,
                decision: accept
                  ? ("accepted" as const)
                  : ("dismissed" as const),
              },
              targets: accept
                ? item.targets.map((target) =>
                    target.kind === "working"
                      ? {
                          ...target,
                          weightGrams:
                            pendingRecommendation.suggestedWeightGrams,
                        }
                      : target,
                  )
                : item.targets,
            }
          : item,
      ),
    };
    if (accept) {
      setActual((old) =>
        old.map((row, i) => {
          if (i !== active) return row;
          const revised = { ...row };
          updated.exercises[active].targets.forEach((target, index) => {
            if (target.kind === "working" && revised[index])
              revised[index] = {
                ...revised[index],
                kg: String(pendingRecommendation.suggestedWeightGrams / 1000),
              };
          });
          return revised;
        }),
      );
    }
    setSnapshot(updated);
  }
  const comparisons = log.map((row, i) =>
    comparePerformance(row, routine[i], actual[i]),
  );
  const prs = comparisons.filter((comparison) => comparison.record).length;
  const wins = comparisons.filter(
    (comparison, i) =>
      log[i].length === routine[i].seriesCount && comparison.percent > 0,
  ).length;
  function save(row: number[]) {
    update(log.map((old, i) => (i === active ? row : old)));
  }
  function choose(i: number) {
    selectSeries(null);
    showNotes(false);
    showEquipment(false);
    select(i);
    showDetails(false);
  }
  const left = Math.max(0, Math.ceil((end - now) / 1000)),
    done = sets.length === exercise.seriesCount;
  useEffect(() => {
    if (!running || paused) return;
    const id = setInterval(() => tick(timestamp()), 500);
    return () => clearInterval(id);
  }, [running, paused]);
  const weeks = 6,
    week = 3;
  const workout = page === 1;
  const [dateWidth, setDateWidth] = useState(0);
  const [dateSlide] = useState(() => new Animated.Value(0));
  const draggingDates = useRef(false);
  const draggingWorkoutSummary = useRef(false);
  const suppressDatePressUntil = useRef(0);
  function settleDates(weeksToMove: number) {
    draggingDates.current = false;
    Animated.timing(dateSlide, {
      toValue: -weeksToMove * dateWidth,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    }).start(({ finished }) => {
      if (!finished) return;
      if (weeksToMove) pick(shift(date, weeksToMove * 7));
      dateSlide.setValue(0);
    });
  }
  const minimizeFromTop = useRef(false);
  function markMinimizeArea() {
    if (workout) minimizeFromTop.current = true;
  }
  const touch = useRef<[number, number] | null>(null);
  const offset = diff(date, today);
  const preview = !plannedMode && page === 0 && offset !== 0;
  const demoKind = (distance: number) =>
    distance >= -14 && distance < 28
      ? ({ 0: "Push", 2: "Pull", 4: "Legs" } as Record<number, string>)[
          ((distance % 7) + 7) % 7
        ]
      : undefined;
  const cycleWeek = plannedMode
    ? plannedDay?.week
    : week + Math.floor(offset / 7);
  const inCycle = plannedMode
    ? !!plannedDay
    : (cycleWeek ?? 0) >= 1 && (cycleWeek ?? 0) <= weeks;
  const plan = plannedMode ? scheduled?.name : demoKind(offset);
  const routineName = scheduled?.name ?? "Push";
  function loadSession(
    workout: ScheduledWorkout | undefined,
    usePlan: boolean,
  ) {
    const next =
      usePlan && !workout
        ? initialSession(displayRoutine())
        : restore(
            displayRoutine(workout),
            workout ? workoutStorageKey(workout) : undefined,
          );
    begin(next.start);
    pause(next.paused);
    exclude(next.excluded);
    finishAt(next.finish);
    setFinishReason(next.finishReason);
    update(next.log);
    setSnapshot(next.snapshot);
    setAcceptedLoads(next.acceptedLoads);
    setActual(next.actual);
    setNotes(next.notes);
    setDrafts(next.drafts);
    select(next.active);
    rest(next.end);
    tick(timestamp());
    selectSeries(null);
    showNotes(false);
  }
  function pick(d: Date, nextAgenda = agenda) {
    const nextDay = nextAgenda.dates.get(dateKey(d));
    const next = prepareScheduledWorkout(nextDay, dateKey(d), nextAgenda.dates);
    if (
      next?.id !== scheduled?.id ||
      nextAgenda.usesPlanning !== plannedMode ||
      (nextAgenda !== agenda && !start)
    )
      loadSession(next, nextAgenda.usesPlanning);
    if (nextAgenda !== agenda) setAgenda(nextAgenda);
    changeDate(d);
    showDetails(false);
  }
  function dayInfo(d: Date): WorkoutDayInfo | undefined {
    const distance = diff(d, today);
    const workout = agenda.dates.get(dateKey(d))?.workout;
    const name = plannedMode ? workout?.name : demoKind(distance);
    const color = routineColor(name, workout?.color);
    if (!name) return undefined;
    if (!plannedMode)
      return {
        name,
        color,
        status:
          distance < 0 || (distance === 0 && finish && complete)
            ? ("complete" as const)
            : distance === 0 && finish
              ? ("partial" as const)
              : ("planned" as const),
      };
    if (!workout) return undefined;
    let stored: { finish?: number; complete?: boolean; start?: number } | null =
      null;
    try {
      stored = JSON.parse(read(workoutStorageKey(workout)) || "null");
    } catch {}
    const isCurrent = workout.id === scheduled?.id;
    const closed = isCurrent ? finish : stored?.finish;
    const closedComplete = isCurrent ? complete : stored?.complete;
    return {
      name,
      color,
      optional: workout.optional,
      status: closed
        ? closedComplete
          ? ("complete" as const)
          : ("partial" as const)
        : (isCurrent ? start : stored?.start)
          ? "active"
          : distance < 0 && !workout.optional
            ? "missed"
            : "planned",
    };
  }
  const dateTitle =
    offset === 0
      ? "Hoy"
      : offset === -1
        ? "Ayer"
        : offset === 1
          ? "Mañana"
          : date.toLocaleDateString("es-ES", { weekday: "long" });
  function deleteSelectedSeries() {
    if (!editingSaved) return;
    save(sets.filter((_, i) => i !== selectedSeries));
    setActual((old) =>
      old.map((row, i) => {
        if (i !== active) return row;
        const remaining: typeof row = {};
        for (const [key, entry] of Object.entries(row)) {
          const index = Number(key);
          if (index !== selectedSeries)
            remaining[index > selectedSeries ? index - 1 : index] = entry;
        }
        return remaining;
      }),
    );
    selectSeries(null);
  }
  function action() {
    if (editingSaved) {
      selectSeries(null);
      return;
    }
    if (done) {
      if (complete) open("finish");
      else {
        const next = log.findIndex(
          (row, i) => i > active && row.length < routine[i].seriesCount,
        );
        choose(
          next < 0
            ? log.findIndex((row, i) => row.length < routine[i].seriesCount)
            : next,
        );
      }
      return;
    }
    const entry = actualFor(sets.length);
    if (
      !scheduled &&
      (!entry.kg || !entry.rir || !Number.isFinite(Number(entry.kg)))
    ) {
      selectSeries(sets.length);
      return;
    }
    if (
      scheduled &&
      selectedEquipment?.equipmentId &&
      (!entry.kg.trim() || !Number.isFinite(Number(entry.kg)))
    ) {
      selectSeries(sets.length, "kg");
      return;
    }
    if (scheduled) {
      setActual((old) =>
        old.map((row, i) =>
          i === active ? { ...row, [sets.length]: entry } : row,
        ),
      );
    }
    save([...sets, n]);
    selectSeries(null);
    tick(timestamp());
    if (scheduled && sets.length + 1 < exercise.seriesCount)
      set(firstReps(exercise, sets.length + 1));
    rest(
      sets.length + 1 === exercise.seriesCount
        ? 0
        : timestamp() + exercise.restSeconds * 1000,
    );
  }
  function getGuardSession(): GuardSession | undefined {
    if (running)
      return {
        key: sessionKey ?? "gym-ghost:demo:v1",
        start,
        name: routineName,
        date: dateKey(date),
        hasSeries: logged > 0,
      };
    const activeSessions = agenda.workouts.flatMap((entry) => {
      const workout = entry.day.workout;
      if (!workout) return [];
      const record = readWorkoutRecord(workout);
      if (!record?.start || record.finish) return [];
      return [
        {
          key: workoutStorageKey(workout),
          start: record.start,
          name: workout.name,
          date: entry.date,
          hasSeries: !!record.log?.some((row) => row.length > 0),
        },
      ];
    });
    return activeSessions.sort((a, b) => b.start - a.start)[0];
  }
  function finishFromGym(session: GuardSession) {
    const time = timestamp();
    if (
      session.key === (sessionKey ?? "gym-ghost:demo:v1") &&
      start === session.start &&
      running
    ) {
      if (!logged) return false;
      if (paused) exclude(excluded + time - paused);
      pause(0);
      finishAt(time);
      setFinishReason("gym-exit");
      rest(0);
      open(null);
      if (page === 1) go(0);
      return true;
    }
    try {
      const record = JSON.parse(read(session.key) || "null");
      if (
        !record ||
        record.finish ||
        record.start !== session.start ||
        !record.log?.some((row: number[]) => row.length)
      )
        return false;
      write(
        JSON.stringify({
          ...record,
          finish: time,
          finishReason: "gym-exit",
          paused: 0,
          end: 0,
          excluded:
            (record.excluded ?? 0) + (record.paused ? time - record.paused : 0),
        }),
        session.key,
      );
      setAgenda(readAgenda());
      return true;
    } catch {
      return false;
    }
  }
  const guard = useWorkoutGuard(gymSettings, getGuardSession, finishFromGym);
  function reviewGuardSession(session: GuardSession) {
    if (
      session.key !== (sessionKey ?? "gym-ghost:demo:v1") ||
      start !== session.start
    )
      pick(new Date(session.date + "T12:00:00"), readAgenda());
    guard.dismiss();
    open(session.hasSeries ? "finish" : "discard");
  }

  return (
    <SafeAreaProvider>
      <LinearGradient
        colors={["#eaf8f6", "#f6f7fa", "#f6f7fa", "#eeedf9"]}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1 }}>
          <StatusBar style="dark" />
          {guard.notice && (
            <View
              accessibilityLiveRegion="polite"
              style={{
                alignSelf: "center",
                width: "94%",
                maxWidth: 470,
                backgroundColor: "#d4f3ec",
                borderRadius: 16,
                padding: 12,
                marginTop: 8,
                gap: 6,
              }}
            >
              <Text style={[s.bold, { color: mint }]}>
                {guard.notice.kind === "closed"
                  ? "Sesión cerrada al salir del gimnasio"
                  : guard.notice.kind === "exit"
                    ? "¿Has salido del gimnasio?"
                    : "Llevas 2 h con el entrenamiento abierto"}
              </Text>
              <Text style={s.small}>{guard.notice.session.name}</Text>
              <View style={s.row}>
                {guard.notice.kind !== "closed" && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => reviewGuardSession(guard.notice!.session)}
                    style={{
                      minHeight: 44,
                      justifyContent: "center",
                      paddingHorizontal: 6,
                    }}
                  >
                    <Text style={[s.bold, { color: mint }]}>Finalizar</Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={guard.dismiss}
                  style={{
                    minHeight: 44,
                    justifyContent: "center",
                    paddingHorizontal: 6,
                  }}
                >
                  <Text style={s.small}>
                    {guard.notice.kind === "closed"
                      ? "Cerrar aviso"
                      : "Seguir entrenando"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {error && (
            <Text style={{ color: "#aa2432", textAlign: "center" }}>
              Sin almacenamiento local. Los cambios se perderán al recargar.
            </Text>
          )}
          <Modal
            visible={sheet !== null}
            transparent
            animationType="fade"
            onRequestClose={() => open(null)}
          >
            <View
              style={{
                flex: 1,
                justifyContent: "flex-end",
                alignItems: "center",
                backgroundColor: "#15203855",
              }}
            >
              <Pressable
                style={StyleSheet.absoluteFill}
                accessibilityLabel="Cerrar"
                onPress={() => open(null)}
              />
              <View
                style={{
                  backgroundColor: "#fafbfd",
                  width: "100%",
                  maxWidth: 470,
                  maxHeight: "90%",
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 28,
                  padding: 22,
                  paddingBottom: 32,
                }}
              >
                <ScrollView>
                  <Text
                    style={[s.bold, { textAlign: "center", marginBottom: 14 }]}
                  >
                    {sheet === "backup"
                      ? "Copias de seguridad"
                      : sheet === "move"
                        ? "Mover ejercicios"
                        : sheet === "start"
                          ? "¿Iniciar entrenamiento?"
                          : sheet === "menu"
                            ? routineName + " · " + clock
                            : sheet === "finish"
                              ? "Finalizar entrenamiento"
                              : sheet === "reset"
                                ? "¿Repetir el entrenamiento?"
                                : "¿Descartar entrenamiento?"}
                  </Text>
                  {sheet === "backup" ? (
                    <BackupView />
                  ) : sheet === "move" ? (
                    <MoveExercises
                      date={date}
                      today={today}
                      dates={agenda.dates}
                      onMoved={(destination) => {
                        const nextAgenda = readAgenda();
                        loadSession(
                          prepareScheduledWorkout(
                            nextAgenda.dates.get(dateKey(destination)),
                            dateKey(destination),
                            nextAgenda.dates,
                          ),
                          true,
                        );
                        setAgenda(nextAgenda);
                        changeDate(destination);
                        open(null);
                        go(0);
                      }}
                    />
                  ) : sheet === "start" ? (
                    <>
                      <Text
                        style={[
                          s.small,
                          { textAlign: "center", marginBottom: 16 },
                        ]}
                      >
                        {routineName} · {routine[startExercise]?.name}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => resume(startExercise)}
                        style={s.button}
                      >
                        <Play size={17} color="white" fill="white" />
                        <Text style={[s.bold, { color: "white" }]}>
                          Iniciar sesión
                        </Text>
                      </Pressable>
                    </>
                  ) : sheet === "menu" ? (
                    <>
                      {[
                        {
                          title: "Pausar entrenamiento",
                          fn: () => {
                            pause(timestamp());
                            open(null);
                            go(0);
                          },
                        },
                        {
                          title: "Finalizar entrenamiento",
                          fn: () => open("finish"),
                        },
                        ...(sets.length
                          ? [
                              {
                                title: "Deshacer serie",
                                fn: () => {
                                  set(sets[sets.length - 1]);
                                  save(sets.slice(0, -1));
                                  rest(0);
                                  open(null);
                                },
                              },
                            ]
                          : []),
                        {
                          title: "Descartar entrenamiento",
                          fn: () => open("discard"),
                        },
                      ].map((item) => (
                        <Pressable
                          key={item.title}
                          onPress={item.fn}
                          style={{
                            padding: 15,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderColor: "#dde1ea",
                          }}
                        >
                          <Text
                            style={[
                              s.bold,
                              {
                                textAlign: "center",
                                color: item.title.startsWith("Descartar")
                                  ? "#bf2838"
                                  : mint,
                              },
                            ]}
                          >
                            {item.title}
                          </Text>
                        </Pressable>
                      ))}
                    </>
                  ) : sheet === "finish" ? (
                    <>
                      {[
                        ["Duración", clock],
                        [
                          "Ejercicios completados",
                          finishedExercises + "/" + routine.length,
                        ],
                        ["Series", logged + "/" + target],
                        ["Ghost superados", wins],
                        ["Récords de e1RM", prs],
                      ].map(([label, value]) => (
                        <View
                          key={label}
                          style={[s.row, { paddingVertical: 8 }]}
                        >
                          <Text style={s.small}>{label}</Text>
                          <Text style={s.bold}>{value}</Text>
                        </View>
                      ))}
                      {!!achieved.length && (
                        <View style={{ marginVertical: 8, gap: 6 }}>
                          <Text style={[s.bold, { color: mint }]}>
                            Objetivos superados · {achieved.length}
                          </Text>
                          {achieved.map((item, i) => (
                            <View key={i} style={{ gap: 3 }}>
                              <Text style={s.small}>✓ {item.name}</Text>
                              {item.proposal && (
                                <Text style={s.previous}>
                                  Próxima sesión: sugerencia de{" "}
                                  {format(
                                    item.proposal.suggestedWeightGrams / 1000,
                                  )}{" "}
                                  kg
                                </Text>
                              )}
                            </View>
                          ))}
                        </View>
                      )}
                      <Text style={[s.small, { marginVertical: 16 }]}>
                        {!logged
                          ? "Registra al menos una serie para guardar."
                          : complete
                            ? "Todas las series completadas."
                            : "Quedan " +
                              (target - logged) +
                              " series. Se guardará como sesión parcial."}
                      </Text>
                      <Pressable
                        disabled={!logged}
                        style={[s.button, { opacity: logged ? 1 : 0.4 }]}
                        onPress={() => {
                          const time = timestamp();
                          if (paused) exclude(excluded + time - paused);
                          pause(0);
                          finishAt(time);
                          setFinishReason("manual");
                          rest(0);
                          open(null);
                          go(2);
                        }}
                      >
                        <Text style={[s.bold, { color: "white" }]}>
                          Guardar entrenamiento
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text
                        style={[
                          s.small,
                          { textAlign: "center", marginBottom: 20 },
                        ]}
                      >
                        Se eliminarán los datos de esta sesión.
                      </Text>
                      <Pressable
                        style={[s.button, { backgroundColor: "#b52839" }]}
                        onPress={reset}
                      >
                        <Text style={[s.bold, { color: "white" }]}>
                          {sheet === "reset" ? "Empezar de nuevo" : "Descartar"}
                        </Text>
                      </Pressable>
                    </>
                  )}
                  <Pressable onPress={() => open(null)} style={{ padding: 12 }}>
                    <Text
                      style={[s.bold, { color: mint, textAlign: "center" }]}
                    >
                      Cancelar
                    </Text>
                  </Pressable>
                </ScrollView>
              </View>
            </View>
          </Modal>
          <View
            style={s.wrap}
            onTouchStart={({ nativeEvent: e }) => {
              suppressDatePressUntil.current = 0;
              touch.current =
                page < 2 && !sheet && e.touches.length === 1
                  ? [e.touches[0].pageX, e.touches[0].pageY]
                  : null;
            }}
            onTouchMove={({ nativeEvent: e }) => {
              const start = touch.current;
              if (
                (!draggingDates.current && !draggingWorkoutSummary.current) ||
                !start
              )
                return;
              const dx = e.pageX - start[0];
              const dy = e.pageY - start[1];
              if (Math.abs(dx) > Math.abs(dy) * 1.6) {
                if (Math.abs(dx) > 10)
                  suppressDatePressUntil.current = timestamp() + 350;
                if (draggingDates.current)
                  dateSlide.setValue(
                    Math.max(-dateWidth, Math.min(dateWidth, dx)),
                  );
              }
            }}
            onTouchCancel={() => {
              touch.current = null;
              minimizeFromTop.current = false;
              draggingWorkoutSummary.current = false;
              if (draggingDates.current) settleDates(0);
            }}
            onTouchEnd={({ nativeEvent: e }) => {
              const start = touch.current;
              const canMinimize = minimizeFromTop.current;
              const canChangeDay = draggingWorkoutSummary.current;
              draggingWorkoutSummary.current = false;
              touch.current = null;
              minimizeFromTop.current = false;
              if (!start || page >= 2) return;
              const dx = e.changedTouches[0].pageX - start[0],
                dy = e.changedTouches[0].pageY - start[1];
              if (
                workout &&
                canMinimize &&
                dy > 65 &&
                dy > Math.abs(dx) * 1.5
              ) {
                go(0);
                return;
              }
              const swipe =
                Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.6;
              const step = dx < 0 ? 1 : -1;
              if (draggingDates.current) {
                if (Math.abs(dx) > 10 || Math.abs(dy) > 10)
                  suppressDatePressUntil.current = timestamp() + 350;
                settleDates(swipe ? step : 0);
                return;
              }
              if (!swipe || Math.abs(dx) <= 55) return;
              if (!workout && canChangeDay) {
                suppressDatePressUntil.current = timestamp() + 350;
                pick(shift(date, step));
              } else if (workout && routine[active + step])
                choose(active + step);
            }}
          >
            <ScrollView
              style={
                Platform.OS === "web"
                  ? ({ touchAction: "pan-y pinch-zoom" } as object)
                  : undefined
              }
              key={page + "-" + (workout ? active : 0)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 16 }}
              showsVerticalScrollIndicator={false}
            >
              <View
                onTouchStart={markMinimizeArea}
                style={
                  workout && Platform.OS === "web"
                    ? ({ touchAction: "none" } as object)
                    : undefined
                }
              >
                {workout && (
                  <View
                    style={[
                      s.row,
                      { height: 62 },
                      Platform.OS === "web" &&
                        ({ touchAction: "none" } as object),
                    ]}
                  >
                    <Pressable
                      accessibilityLabel="Volver a Hoy"
                      onPress={() => go(0)}
                    >
                      <Glass>
                        <ChevronDown color="#171b26" />
                      </Glass>
                    </Pressable>
                    <Text style={[s.bold, { flex: 1, marginLeft: 9 }]}>
                      {clock}
                    </Text>
                    {running && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Opciones de sesión"
                        style={s.circle}
                        onPress={() => open("menu")}
                      >
                        <Ellipsis size={20} color={mint} />
                      </Pressable>
                    )}
                  </View>
                )}
                {page === 0 ? (
                  <View style={s.row}>
                    <Calendar
                      today={today}
                      date={date}
                      onChange={pick}
                      dayInfo={dayInfo}
                      title={dateTitle}
                    />
                    <Text
                      numberOfLines={1}
                      style={[s.small, { flex: 1, textAlign: "right" }]}
                    >
                      {plannedMode
                        ? (plannedDay?.cycle.name ?? "")
                        : "Ciclo 2 · PPL"}
                    </Text>
                  </View>
                ) : (
                  <View style={s.row}>
                    <Text style={[s.title, { flexShrink: 1 }]}>
                      {workout
                        ? exercise.name
                        : page === 3
                          ? "Plan"
                          : "Progreso"}
                    </Text>
                    {page === 3 && Platform.OS === "web" && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Copias de seguridad"
                        style={s.circle}
                        onPress={() => open("backup")}
                      >
                        <DatabaseBackup size={20} color={mint} />
                      </Pressable>
                    )}
                  </View>
                )}
                {page < 2 && (
                  <Text style={s.small}>
                    {workout
                      ? `Ejercicio ${active + 1} de ${routine.length}`
                      : date.toLocaleDateString("es-ES", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        }) +
                        (inCycle
                          ? " · Semana " +
                            cycleWeek +
                            " de " +
                            (plannedDay?.cycle.weeks ?? weeks)
                          : "")}
                  </Text>
                )}
              </View>
              {page === 0 && (
                <>
                  <View
                    style={{ marginVertical: 22, overflow: "hidden" }}
                    onLayout={(e) => setDateWidth(e.nativeEvent.layout.width)}
                    onTouchStart={() => {
                      dateSlide.stopAnimation();
                      dateSlide.setValue(0);
                      draggingDates.current = true;
                    }}
                  >
                    <Animated.View
                      style={[
                        s.row,
                        {
                          gap: 0,
                          width: dateWidth ? dateWidth * 3 : "100%",
                          marginLeft: -dateWidth,
                          transform: [{ translateX: dateSlide }],
                        },
                      ]}
                    >
                      {Array.from({ length: 21 }, (_, i) => {
                        const d = shift(
                            date,
                            i - 7 - ((date.getDay() + 6) % 7),
                          ),
                          chosen = diff(d, date) === 0;
                        const info = dayInfo(d);
                        return (
                          <Pressable
                            key={i}
                            accessibilityRole="button"
                            accessibilityState={{ selected: chosen }}
                            accessibilityLabel={d.toLocaleDateString("es-ES", {
                              dateStyle: "full",
                            })}
                            accessibilityHint={
                              info
                                ? info.name +
                                  (info.optional ? ", opcional, " : ", ") +
                                  workoutStatusLabel[info.status]
                                : undefined
                            }
                            onTouchEnd={({ nativeEvent: e }) => {
                              const start = touch.current;
                              const point = e.changedTouches[0];
                              if (
                                Platform.OS === "web" &&
                                start &&
                                Math.hypot(
                                  point.pageX - start[0],
                                  point.pageY - start[1],
                                ) < 10 &&
                                timestamp() >= suppressDatePressUntil.current
                              ) {
                                suppressDatePressUntil.current =
                                  timestamp() + 350;
                                pick(d);
                              }
                            }}
                            onPress={() => {
                              if (timestamp() >= suppressDatePressUntil.current)
                                pick(d);
                            }}
                            style={{
                              flex: 1,
                              borderRadius: 22,
                              alignItems: "center",
                              paddingVertical: 10,
                              gap: 6,
                              backgroundColor: chosen
                                ? mint
                                : diff(d, today) === 0
                                  ? "#d4f1ed"
                                  : "transparent",
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 12,
                                color: chosen ? "#fff" : muted,
                              }}
                            >
                              {"DLMXJVS"[d.getDay()]}
                            </Text>
                            <Text
                              style={[
                                s.bold,
                                { color: chosen ? "white" : "#171b26" },
                              ]}
                            >
                              {d.getDate()}
                            </Text>
                            <WorkoutDayMark info={info} selected={chosen} />
                          </Pressable>
                        );
                      })}
                    </Animated.View>
                  </View>
                  <View
                    style={{ paddingHorizontal: 4 }}
                    onTouchStart={() => {
                      draggingWorkoutSummary.current = true;
                    }}
                  >
                    <Text style={s.tag}>
                      {!inCycle
                        ? "FUERA DEL CICLO"
                        : !plan
                          ? "RECUPERACIÓN"
                          : preview
                            ? offset < 0
                              ? "SESIÓN ANTERIOR"
                              : "SESIÓN PREVISTA"
                            : finish
                              ? complete
                                ? "SESIÓN COMPLETADA"
                                : "SESIÓN PARCIAL"
                              : started
                                ? paused
                                  ? "EN PAUSA"
                                  : "EN CURSO"
                                : "ENTRENAMIENTO DE HOY"}
                    </Text>
                    <View
                      style={[
                        s.row,
                        {
                          justifyContent: "space-between",
                          gap: 8,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          s.title,
                          { fontSize: 40, marginTop: 5, flex: 1, minWidth: 0 },
                          !!plan && {
                            color: routineColor(
                              plan,
                              plannedDay?.workout?.color,
                            ),
                          },
                        ]}
                      >
                        {plan ?? (inCycle ? "Descanso" : "Sin sesión")}
                      </Text>
                      {!preview &&
                        (scheduled || plan === "Push") &&
                        !finish && (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                              if (timestamp() < suppressDatePressUntil.current)
                                return;
                              if (running) open(logged ? "finish" : "discard");
                              else requestWorkout(0);
                            }}
                            style={[
                              s.row,
                              {
                                minHeight: 44,
                                flexShrink: 0,
                                paddingHorizontal: 13,
                                borderRadius: 22,
                                backgroundColor: running
                                  ? "#fcecef"
                                  : "#d4f3ec",
                              },
                            ]}
                          >
                            {running ? (
                              <Square
                                size={13}
                                color="#a83745"
                                fill="#a83745"
                              />
                            ) : (
                              <Play size={14} color={mint} fill={mint} />
                            )}
                            <Text
                              style={[
                                s.small,
                                {
                                  color: running ? "#a83745" : mint,
                                  fontWeight: "600",
                                },
                              ]}
                            >
                              {running ? "Detener" : "Iniciar"}
                            </Text>
                          </Pressable>
                        )}
                    </View>
                    <Text style={[s.small, { fontSize: 17 }]}>
                      {scheduled
                        ? scheduled.exercises.length +
                          " ejercicios · " +
                          target +
                          " series" +
                          (scheduled.optional ? " · Opcional" : "")
                        : plan === "Push"
                          ? "Pecho, hombro y tríceps"
                          : plan === "Pull"
                            ? "Espalda y bíceps"
                            : plan === "Legs"
                              ? "Piernas y glúteos"
                              : inCycle
                                ? "Día libre de entrenamiento"
                                : "No hay entrenamiento programado"}
                    </Text>
                    {plannedMode && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => open("move")}
                        style={{
                          alignSelf: "flex-start",
                          minHeight: 44,
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            color: mint,
                            fontWeight: "600",
                            fontSize: 15,
                          }}
                        >
                          Mover ejercicios
                        </Text>
                      </Pressable>
                    )}
                    {!preview && started && (
                      <View style={{ marginTop: 20 }}>
                        <Text style={s.bold}>
                          {logged} de {target} series completadas
                          {running ? ` · ${clock}` : ""}
                        </Text>
                        <View
                          style={{
                            height: 6,
                            borderRadius: 6,
                            backgroundColor: "#dfe6eb",
                            marginVertical: 10,
                          }}
                        >
                          <View
                            style={{
                              borderRadius: 6,
                              height: 6,
                              backgroundColor: mint,
                              width: `${(100 * logged) / target}%`,
                            }}
                          />
                        </View>
                        {running && !complete && (
                          <Text style={s.small}>
                            Continuar · {exercise.name}
                          </Text>
                        )}
                      </View>
                    )}
                    {!!finish && finishReason === "gym-exit" && !preview && (
                      <Text style={[s.previous, { marginTop: 8 }]}>
                        Finalizada al salir del gimnasio
                      </Text>
                    )}
                    {!plannedMode && !preview && !!finish && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => open("reset")}
                        style={{
                          alignSelf: "flex-start",
                          justifyContent: "center",
                          minHeight: 44,
                          marginTop: 8,
                        }}
                      >
                        <Text style={[s.bold, { color: mint }]}>
                          Repetir entrenamiento
                        </Text>
                      </Pressable>
                    )}
                    {scheduled || plan === "Push" ? (
                      <View
                        style={[
                          s.card,
                          { paddingHorizontal: 14, paddingBottom: 6 },
                        ]}
                      >
                        <View
                          style={[
                            s.row,
                            { marginBottom: 8, paddingHorizontal: 10 },
                          ]}
                        >
                          <Text style={s.previous}>Ejercicio</Text>
                          <Text style={s.previous}>Series</Text>
                        </View>
                        {routine.map((item, i) => (
                          <Pressable
                            disabled={preview}
                            accessibilityRole={preview ? undefined : "button"}
                            accessibilityHint={
                              preview
                                ? undefined
                                : finish
                                  ? "Ver detalle del ejercicio"
                                  : started
                                    ? "Reanudar aquí"
                                    : "Empezar aquí"
                            }
                            onPress={() => {
                              requestWorkout(i);
                            }}
                            key={item.name}
                            style={[
                              s.row,
                              {
                                minHeight: 45,
                                paddingVertical: 8,
                                paddingHorizontal: 8,
                                borderWidth: 2,
                                borderColor: "transparent",
                              },
                              !preview && running && active === i
                                ? { borderColor: "#4c9f92", borderRadius: 12 }
                                : {
                                    borderTopColor: "#dfe5e9",
                                    borderTopWidth: StyleSheet.hairlineWidth,
                                  },
                            ]}
                          >
                            <Text
                              style={{
                                flex: 1,
                                fontWeight: "500",
                                fontSize: 15,
                                color: "#171b26",
                              }}
                            >
                              {item.name}
                            </Text>
                            <Text
                              style={[
                                s.small,
                                { fontVariant: ["tabular-nums"] },
                              ]}
                            >
                              {!preview && started
                                ? `${log[i].length}/${item.seriesCount}`
                                : item.seriesCount}
                            </Text>
                            {!preview && log[i].length === item.seriesCount && (
                              <View
                                accessible
                                accessibilityLabel="Ejercicio completado"
                              >
                                <Check size={16} color={mint} />
                              </View>
                            )}
                          </Pressable>
                        ))}
                      </View>
                    ) : (
                      plan && (
                        <View style={s.card}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ expanded: details }}
                            onPress={() => showDetails(!details)}
                            style={s.row}
                          >
                            <Text style={s.bold}>
                              {groups[plan].length} ejercicios
                            </Text>
                            <Text style={[s.small, { flex: 1 }]}>
                              · {groups[plan].length * 3} series
                            </Text>
                            <ChevronDown
                              color={mint}
                              size={19}
                              style={{
                                transform: [
                                  { rotate: details ? "180deg" : "0deg" },
                                ],
                              }}
                            />
                          </Pressable>
                          {details &&
                            groups[plan].map((item, i) => (
                              <View
                                key={item.name}
                                style={[s.row, { marginTop: 14 }]}
                              >
                                <Text style={s.small}>{item.name}</Text>
                                {!preview && started && (
                                  <Text style={s.previous}>
                                    {log[i].length}/3
                                  </Text>
                                )}
                              </View>
                            ))}
                        </View>
                      )
                    )}
                  </View>
                </>
              )}
              {page === 3 && <Routines onGymChange={setGymSettings} />}
              {page === 2 && !!finish && !!achieved.length && (
                <View style={s.card}>
                  <Text style={s.tag}>
                    OBJETIVOS SUPERADOS · {achieved.length}
                  </Text>
                  {achieved.map((item, i) => (
                    <View key={i} style={{ paddingVertical: 6, gap: 5 }}>
                      <Text style={s.bold}>✓ {item.name}</Text>
                      {item.proposal && (
                        <Text style={s.small}>
                          Próxima sesión: sugerencia de{" "}
                          {format(item.proposal.suggestedWeightGrams / 1000)} kg
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}
              {page === 2 && (
                <ProgressOverview
                  workouts={agenda.workouts}
                  catalog={agenda.exercises}
                  today={today}
                  currentRecord={
                    scheduled && finish
                      ? {
                          workoutId: scheduled.id,
                          record: { finish, complete, log, actual, snapshot },
                        }
                      : undefined
                  }
                />
              )}
              {workout && (
                <>
                  {(equipmentOptions.length > 0 ||
                    selectedEquipment?.equipmentId ||
                    equipmentCatalog?.defaultEquipmentName) && (
                    <View style={{ marginTop: 12, gap: 6 }}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Cambiar equipamiento"
                        accessibilityState={{
                          expanded: equipmentOpen,
                          disabled: !canChangeEquipment,
                        }}
                        disabled={!canChangeEquipment}
                        onPress={() => showEquipment(!equipmentOpen)}
                        style={[
                          s.row,
                          {
                            alignSelf: "flex-start",
                            backgroundColor: "#edf4f3",
                            paddingHorizontal: 12,
                            minHeight: 40,
                            borderRadius: 16,
                          },
                        ]}
                      >
                        <Text style={{ color: mint, fontWeight: "600" }}>
                          {equipmentName}
                        </Text>
                        {canChangeEquipment && (
                          <ChevronDown size={16} color={mint} />
                        )}
                      </Pressable>
                      {equipmentOpen && canChangeEquipment && (
                        <View style={[s.card, { gap: 5 }]}>
                          {[
                            {
                              id: undefined,
                              name:
                                equipmentCatalog?.defaultEquipmentName ||
                                "Habitual",
                            },
                            ...equipmentOptions,
                          ].map((item) => (
                            <Pressable
                              key={item.id ?? "default"}
                              accessibilityRole="button"
                              accessibilityState={{
                                selected:
                                  item.id === selectedEquipment?.equipmentId,
                              }}
                              onPress={() => changeEquipment(item.id)}
                              style={[
                                s.row,
                                { minHeight: 44, paddingHorizontal: 8 },
                              ]}
                            >
                              <Text style={s.bold}>{item.name}</Text>
                              {item.id === selectedEquipment?.equipmentId && (
                                <Check size={18} color={mint} />
                              )}
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                  <View
                    onTouchStart={markMinimizeArea}
                    style={[
                      s.row,
                      { marginTop: 16 },
                      Platform.OS === "web" &&
                        ({ touchAction: "none" } as object),
                    ]}
                  >
                    <Text style={[s.small, { flex: 1 }]}>
                      {exercise.targets?.length
                        ? (() => {
                            const goal =
                              exercise.targets[
                                selectedSeries ??
                                  Math.min(
                                    sets.length,
                                    exercise.seriesCount - 1,
                                  )
                              ];
                            return [
                              "Objetivo",
                              (goal.minReps === goal.maxReps
                                ? goal.minReps
                                : goal.minReps + "–" + goal.maxReps) + " reps",
                              goal.rir === null
                                ? ""
                                : "RIR " +
                                  goal.rir +
                                  (goal.maxRir && goal.maxRir > goal.rir
                                    ? "–" + goal.maxRir
                                    : ""),
                              goal.weightGrams === null
                                ? ""
                                : format(goal.weightGrams / 1000) + " kg",
                            ]
                              .filter(Boolean)
                              .join(" · ");
                          })()
                        : [
                            "Objetivo",
                            exercise.range + " reps",
                            "RIR " + exercise.rir,
                            format(exercise.kg) + " kg",
                          ].join(" · ")}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: notesOpen }}
                      onPress={() => showNotes(!notesOpen)}
                      style={{
                        minHeight: 44,
                        justifyContent: "center",
                        paddingHorizontal: 10,
                      }}
                    >
                      <Text style={{ color: mint, fontWeight: "600" }}>
                        Nota{notes[active] ? " •" : ""}
                      </Text>
                    </Pressable>
                  </View>
                  {running &&
                    !sets.length &&
                    pendingRecommendation &&
                    !pendingRecommendation.decision && (
                      <View
                        style={[
                          s.card,
                          { marginTop: 8, borderColor: "#9bc9bf", gap: 6 },
                        ]}
                      >
                        <Text style={[s.bold, { color: mint }]}>
                          Objetivo anterior superado
                        </Text>
                        <Text style={s.small}>
                          {format(
                            pendingRecommendation.previousWeightGrams / 1000,
                          )}{" "}
                          →{" "}
                          {format(
                            pendingRecommendation.suggestedWeightGrams / 1000,
                          )}{" "}
                          kg
                        </Text>
                        <View style={[s.row, { gap: 8 }]}>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => decideRecommendation(false)}
                            style={{
                              flex: 1,
                              minHeight: 44,
                              justifyContent: "center",
                              alignItems: "center",
                              borderRadius: 22,
                              backgroundColor: "#edf1f3",
                            }}
                          >
                            <Text style={[s.small, { fontWeight: "600" }]}>
                              Mantener peso
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => decideRecommendation(true)}
                            style={{
                              flex: 1,
                              minHeight: 44,
                              justifyContent: "center",
                              alignItems: "center",
                              borderRadius: 22,
                              backgroundColor: mint,
                            }}
                          >
                            <Text style={{ color: "white", fontWeight: "600" }}>
                              Aplicar{" "}
                              {format(
                                pendingRecommendation.suggestedWeightGrams /
                                  1000,
                              )}{" "}
                              kg
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    )}
                  {notesOpen && (
                    <TextInput
                      multiline
                      editable={running}
                      accessibilityLabel="Nota del ejercicio"
                      placeholder="Añade una nota"
                      placeholderTextColor="#626c7c"
                      value={notes[active]}
                      onChangeText={(value) =>
                        setNotes((old) =>
                          old.map((note, i) => (i === active ? value : note)),
                        )
                      }
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        backgroundColor: "#f3f6f7",
                        color: "#171b26",
                        fontSize: 16,
                        lineHeight: 22,
                        minHeight: 72,
                        textAlignVertical: "top",
                      }}
                    />
                  )}
                </>
              )}
              {workout &&
                (() => {
                  const item = exercise,
                    j = active;
                  return (
                    <View style={s.card}>
                      <View style={s.row}>
                        {["Serie", "Reps", "RIR", "Kg"].map((label) => (
                          <Text
                            key={label}
                            style={[s.cell, s.small, { fontSize: 13 }]}
                          >
                            {label}
                          </Text>
                        ))}
                      </View>
                      {Array.from({ length: item.seriesCount }, (_, i) => {
                        const current =
                          workout && !finish && i === log[j].length;
                        const value = log[j][i] ?? (current ? n : undefined);
                        const editable = running && value !== undefined;
                        const selected = editable && selectedSeries === i;
                        const entry = actualFor(i);
                        return (
                          <View key={i}>
                            <View
                              style={[
                                s.row,
                                s.line,
                                (selected ||
                                  (current && selectedSeries === null)) && {
                                  borderRadius: 13,
                                  backgroundColor: "#e9f8f4",
                                },
                              ]}
                            >
                              <Pressable
                                disabled={!editable}
                                accessibilityRole={
                                  editable ? "button" : undefined
                                }
                                accessibilityLabel={
                                  editable
                                    ? `Seleccionar serie ${i + 1}, ${value} repeticiones${i < log[j].length ? ", guardada" : ", pendiente"}`
                                    : undefined
                                }
                                accessibilityState={
                                  editable ? { selected } : undefined
                                }
                                onPress={() =>
                                  selectSeries(
                                    selected && seriesField === "reps"
                                      ? null
                                      : i,
                                  )
                                }
                                style={[
                                  s.column,
                                  {
                                    flexDirection: "row",
                                    minHeight: 44,
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 4,
                                  },
                                ]}
                              >
                                <Text style={s.small}>{i + 1}</Text>
                                {i < log[j].length && (
                                  <Check size={13} color={mint} />
                                )}
                              </Pressable>
                              <Pressable
                                disabled={!editable}
                                accessibilityRole={
                                  editable ? "button" : undefined
                                }
                                accessibilityLabel={
                                  editable
                                    ? `Editar repeticiones de la serie ${i + 1}`
                                    : undefined
                                }
                                onPress={() =>
                                  selectSeries(
                                    selected && seriesField === "reps"
                                      ? null
                                      : i,
                                  )
                                }
                                style={[
                                  s.column,
                                  {
                                    minHeight: 44,
                                    alignItems: "center",
                                    justifyContent: "center",
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    s.bold,
                                    {
                                      color:
                                        current || selected ? mint : "#171b26",
                                    },
                                  ]}
                                >
                                  {value ?? "—"}
                                </Text>
                              </Pressable>
                              <Pressable
                                disabled={!editable}
                                accessibilityRole={
                                  editable ? "button" : undefined
                                }
                                accessibilityLabel={
                                  editable
                                    ? `Editar RIR de la serie ${i + 1}`
                                    : undefined
                                }
                                accessibilityHint={
                                  editable
                                    ? entry.rir
                                      ? `RIR actual ${entry.rir}`
                                      : "RIR sin registrar"
                                    : undefined
                                }
                                onPress={() => selectSeries(i, "rir")}
                                accessibilityState={
                                  editable
                                    ? {
                                        selected:
                                          selected && seriesField === "rir",
                                      }
                                    : undefined
                                }
                                style={[
                                  s.column,
                                  {
                                    minHeight: 44,
                                    alignItems: "center",
                                    justifyContent: "center",
                                  },
                                ]}
                              >
                                <Text
                                  style={[s.bold, editable && { color: mint }]}
                                >
                                  {value === undefined ? "—" : entry.rir || "—"}
                                </Text>
                              </Pressable>
                              <Pressable
                                disabled={!editable}
                                accessibilityRole={
                                  editable ? "button" : undefined
                                }
                                accessibilityLabel={
                                  editable
                                    ? `Editar kilos de la serie ${i + 1}`
                                    : undefined
                                }
                                accessibilityState={
                                  editable
                                    ? {
                                        selected:
                                          selected && seriesField === "kg",
                                      }
                                    : undefined
                                }
                                onPress={() => selectSeries(i, "kg")}
                                style={[
                                  s.column,
                                  {
                                    minHeight: 44,
                                    alignItems: "center",
                                    justifyContent: "center",
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    s.bold,
                                    editable
                                      ? { color: mint }
                                      : value === undefined
                                        ? { color: muted }
                                        : undefined,
                                  ]}
                                >
                                  {entry.kg.replace(".", ",") || "—"}
                                </Text>
                              </Pressable>
                            </View>
                            {!!item.ghost.length && (
                              <View
                                accessible
                                accessibilityLabel={`Sesión anterior, serie ${i + 1}: ${item.ghost[i]} repeticiones con ${item.ghostDetails ? (item.ghostDetails[i].weightGrams === null ? "carga sin registrar" : format(item.ghostDetails[i].weightGrams! / 1000) + " kilos") : format(item.kg) + " kilos"}`}
                                style={[
                                  s.row,
                                  {
                                    minHeight: 25,
                                    paddingBottom: 3,
                                    borderBottomWidth:
                                      i < item.ghost.length - 1
                                        ? StyleSheet.hairlineWidth
                                        : 0,
                                    borderBottomColor: "#dfe5e9",
                                  },
                                ]}
                              >
                                <View
                                  style={[s.column, { alignItems: "center" }]}
                                >
                                  <History
                                    size={13}
                                    strokeWidth={1.7}
                                    color="#697383"
                                  />
                                </View>
                                <Text
                                  style={[s.cell, s.previous, { fontSize: 12 }]}
                                >
                                  {item.ghost[i]}
                                </Text>
                                <Text
                                  style={[s.cell, s.previous, { fontSize: 12 }]}
                                >
                                  {item.ghostDetails?.[i]?.rir ?? "—"}
                                </Text>
                                <Text
                                  style={[s.cell, s.previous, { fontSize: 12 }]}
                                >
                                  {item.ghostDetails
                                    ? item.ghostDetails[i].weightGrams === null
                                      ? "—"
                                      : format(
                                          item.ghostDetails[i].weightGrams! /
                                            1000,
                                        )
                                    : format(item.kg)}
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  );
                })()}
              {workout && done && objectiveResults[active]?.met && (
                <View
                  style={[
                    s.row,
                    {
                      backgroundColor: "#d4f3ec",
                      borderRadius: 13,
                      padding: 12,
                      marginTop: 10,
                    },
                  ]}
                >
                  <Check size={18} color={mint} />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.bold, { color: mint }]}>
                      Objetivo superado
                    </Text>
                    {!!objectiveResults[active].proposal && (
                      <Text style={s.small}>
                        Sugerencia próxima sesión:{" "}
                        {format(
                          objectiveResults[active].proposal!
                            .suggestedWeightGrams / 1000,
                        )}{" "}
                        kg
                      </Text>
                    )}
                  </View>
                </View>
              )}
              {workout &&
                done &&
                !!exercise.ghost.length &&
                !!comparisons[active].metric && (
                  <GhostResult {...comparisons[active]} />
                )}
            </ScrollView>
            {workout && !finish && (!done || editingSaved) && (
              <View style={{ alignItems: "center", gap: 10 }}>
                {left > 0 ? (
                  <Pressable
                    accessibilityLabel="Omitir descanso"
                    onPress={() => rest(0)}
                  >
                    <Glass>
                      <Timer size={18} color={mint} />
                      <Text style={[s.bold, { color: mint }]}>
                        Descanso {Math.floor(left / 60)}:
                        {String(left % 60).padStart(2, "0")} · Omitir
                      </Text>
                    </Glass>
                  </Pressable>
                ) : null}
                <View style={[s.row, { width: "85%", marginBottom: 15 }]}>
                  <Pressable
                    accessibilityLabel={
                      seriesField === "reps"
                        ? "Restar repetición"
                        : "Restar " + selectorLabel
                    }
                    onPress={() => adjustSeriesValue(-1)}
                  >
                    <Glass>
                      <Minus size={30} color="#171b26" />
                    </Glass>
                  </Pressable>
                  <View style={{ alignItems: "center" }}>
                    {seriesField === "kg" ? (
                      <TextInput
                        accessibilityLabel="Escribir peso en kg"
                        keyboardType="decimal-pad"
                        selectTextOnFocus
                        value={selectorEntry.kg.replace(".", ",")}
                        placeholder="—"
                        placeholderTextColor={muted}
                        onChangeText={(value) =>
                          changeActual(selectorIndex, "kg", value)
                        }
                        style={[
                          s.title,
                          {
                            fontSize: 40,
                            marginTop: 0,
                            minWidth: 100,
                            maxWidth: 160,
                            textAlign: "center",
                            padding: 0,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderColor: "#4c9f92",
                          },
                        ]}
                      />
                    ) : (
                      <Text style={[s.title, { fontSize: 44, marginTop: 0 }]}>
                        {selectorDisplay}
                      </Text>
                    )}
                    <Text style={s.small}>
                      {seriesField === "kg"
                        ? "Kg · ±" + String(weightIncrement).replace(".", ",")
                        : selectorLabel}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel={
                      seriesField === "reps"
                        ? "Sumar repetición"
                        : "Sumar " + selectorLabel
                    }
                    onPress={() => adjustSeriesValue(1)}
                  >
                    <Glass>
                      <Plus size={30} color="#171b26" />
                    </Glass>
                  </Pressable>
                </View>
              </View>
            )}
            {preview ? (
              <Pressable style={s.button} onPress={() => pick(today)}>
                <Text style={[s.bold, { color: "white" }]}>Volver a hoy</Text>
              </Pressable>
            ) : (
              workout &&
              !finish && (
                <View style={[s.row, { gap: 10 }]}>
                  {editingSaved && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Borrar serie ${selectedSeries + 1}`}
                      onPress={deleteSelectedSeries}
                      style={({ pressed }) => [
                        s.button,
                        {
                          flex: 1,
                          backgroundColor: "#a83745",
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <Text style={[s.bold, { color: "#ffffff" }]}>Borrar</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={action}
                    style={({ pressed }) => [
                      s.button,
                      {
                        flex: editingSaved ? 2 : 1,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  >
                    <Check color="#ffffff" />
                    <Text style={[s.bold, { color: "#ffffff" }]}>
                      {editingSaved
                        ? "Editar"
                        : done
                          ? complete
                            ? "Finalizar entrenamiento"
                            : "Siguiente ejercicio"
                          : "Guardar serie"}
                    </Text>
                  </Pressable>
                </View>
              )
            )}
            {page === 2 && !plannedMode && !!finish && (
              <Pressable
                style={{ alignSelf: "center", padding: 12 }}
                onPress={() => open("reset")}
              >
                <Text style={s.small}>Repetir demo</Text>
              </Pressable>
            )}
            {!workout && (
              <Glass>
                {[
                  { Icon: House, id: 0, label: "Hoy" },
                  { Icon: ClipboardList, id: 3, label: "Plan" },
                  { Icon: ChartNoAxesColumn, id: 2, label: "Progreso" },
                ].map(({ Icon, id, label }) => (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: page === id }}
                    onPress={() => {
                      if (id === 0) pick(today, readAgenda());
                      else if (id === 2 && page === 3) pick(date, readAgenda());
                      go(id);
                    }}
                    style={[
                      s.tab,
                      {
                        backgroundColor:
                          page === id ? "#d9f4ef" : "transparent",
                      },
                    ]}
                  >
                    <Icon size={20} color={page === id ? mint : muted} />
                    <Text
                      style={[s.small, { color: page === id ? mint : muted }]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </Glass>
            )}
          </View>
        </SafeAreaView>
      </LinearGradient>
    </SafeAreaProvider>
  );
}
const s = StyleSheet.create({
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d4f3ec",
  },
  wrap: {
    width: "100%",
    maxWidth: 470,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  glass: {
    borderRadius: 44,
    borderColor: "#28365318",
    borderWidth: 1,
    padding: 9,
  },
  title: {
    fontSize: 33,
    fontWeight: "700",
    letterSpacing: -1,
    color: "#171b26",
    marginTop: 12,
    marginBottom: 4,
  },
  bold: {
    color: "#171b26",
    fontWeight: "600",
    fontSize: 17,
    fontVariant: ["tabular-nums"],
  },
  small: { color: muted, fontSize: 15 },
  tag: { fontSize: 12, letterSpacing: 1, fontWeight: "700", color: mint },
  card: {
    padding: 18,
    borderRadius: 26,
    marginTop: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#28365312",
  },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  cell: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  previous: { color: "#626c7c", fontSize: 14, fontVariant: ["tabular-nums"] },
  line: { minHeight: 42, marginTop: 4 },
  tab: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderRadius: 32,
    height: 44,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    height: 56,
    borderRadius: 32,
    backgroundColor: mint,
    marginBottom: 14,
  },
});
