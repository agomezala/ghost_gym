const prefix = "gym-ghost:";
const journalKey = prefix + "backup-import-journal:v1";
const libraryKey = prefix + "routines:v1";
const moveKey = prefix + "move-journal:v1";
const fixedKeys = [
  libraryKey,
  prefix + "demo:v1",
  prefix + "gym:v1",
  prefix + "workout-guard:v1",
];

type Entries = Record<string, unknown>;
export type Backup = {
  format: "gym-ghost-backup";
  version: 1;
  exportedAt: string;
  data: Entries;
};
const object = (value: unknown): value is Entries =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const list = (value: unknown, test: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(test);
const named = (value: unknown) =>
  object(value) &&
  typeof value.id === "string" &&
  typeof value.name === "string";
const target = (value: unknown) =>
  object(value) &&
  typeof value.minReps === "number" &&
  typeof value.maxReps === "number";
const scheduled = (value: unknown) =>
  named(value) &&
  object(value) &&
  list(
    value.exercises,
    (item) =>
      object(item) &&
      typeof item.name === "string" &&
      list(item.targets, target),
  );
const cycle = (value: unknown) =>
  named(value) &&
  object(value) &&
  typeof value.startsOn === "string" &&
  typeof value.weeks === "number" &&
  list(
    value.days,
    (item) =>
      object(item) &&
      typeof item.weekday === "number" &&
      typeof item.routineId === "string" &&
      typeof item.routineVersionId === "string",
  );
const retained = (value: unknown) =>
  object(value) &&
  typeof value.date === "string" &&
  object(value.day) &&
  cycle(value.day.cycle) &&
  (value.day.workout === undefined || scheduled(value.day.workout));
const plannedKey = (key: string) =>
  key.startsWith(prefix + "planned:v1:") && /:\d{4}-\d{2}-\d{2}$/.test(key);
const backupKey = (key: string) => fixedKeys.includes(key) || plannedKey(key);

function validRecord(key: string, value: unknown): boolean {
  if (!object(value)) return false;
  if (key === libraryKey)
    return (
      list(value.exercises, named) &&
      list(
        value.routines,
        (item) =>
          object(item) &&
          typeof item.id === "string" &&
          Array.isArray(item.versions) &&
          item.versions.length > 0 &&
          list(
            item.versions,
            (version) =>
              named(version) &&
              object(version) &&
              list(
                version.exercises,
                (exercise) =>
                  object(exercise) &&
                  typeof exercise.exerciseId === "string" &&
                  list(exercise.sets, target),
              ),
          ),
      ) &&
      (value.cycles === undefined || list(value.cycles, cycle)) &&
      (value.retainedWorkouts === undefined ||
        list(value.retainedWorkouts, retained)) &&
      (value.workoutOverrides === undefined ||
        list(value.workoutOverrides, retained))
    );
  if (key === prefix + "gym:v1")
    return (
      (value.location == null ||
        (object(value.location) &&
          ["latitude", "longitude", "accuracy"].every(
            (field) => typeof (value.location as Entries)[field] === "number",
          ))) &&
      (value.name === undefined || typeof value.name === "string")
    );
  if (key === prefix + "workout-guard:v1")
    return Object.values(value).every(object);
  return (
    (value.log === undefined ||
      list(value.log, (row) =>
        list(row, (item) => typeof item === "number"),
      )) &&
    (value.actual === undefined ||
      list(
        value.actual,
        (row) =>
          object(row) &&
          Object.values(row).every(
            (item) =>
              object(item) &&
              typeof item.kg === "string" &&
              typeof item.rir === "string",
          ),
      )) &&
    (value.notes === undefined ||
      list(value.notes, (item) => typeof item === "string")) &&
    (value.snapshot == null || scheduled(value.snapshot)) &&
    (value.drafts === undefined ||
      list(value.drafts, (item) => typeof item === "number")) &&
    (value.active === undefined || typeof value.active === "number")
  );
}

export function parseBackup(raw: string): Backup {
  const backup: unknown = JSON.parse(raw);
  if (
    !object(backup) ||
    backup.format !== "gym-ghost-backup" ||
    backup.version !== 1 ||
    typeof backup.exportedAt !== "string" ||
    !Number.isFinite(Date.parse(backup.exportedAt)) ||
    !object(backup.data) ||
    !Object.entries(backup.data).every(
      ([key, value]) => backupKey(key) && validRecord(key, value),
    )
  )
    throw new Error(
      "El archivo no es una copia válida de Gym Ghost o contiene datos incompatibles.",
    );
  return {
    format: "gym-ghost-backup",
    version: 1,
    exportedAt: backup.exportedAt,
    data: backup.data,
  };
}

function keys(storage: Storage) {
  return Array.from({ length: storage.length }, (_, index) =>
    storage.key(index)!,
  ).filter((key) => backupKey(key) || key === moveKey);
}

function storedEntries(storage: Storage) {
  return keys(storage).map((key) => [key, storage.getItem(key)!] as const);
}

function replace(
  storage: Storage,
  entries: readonly (readonly [string, string])[],
) {
  for (const key of keys(storage)) storage.removeItem(key);
  for (const [key, value] of entries) storage.setItem(key, value);
}

export function recoverBackupImport(storage: Storage) {
  const raw = storage.getItem(journalKey);
  if (!raw) return;
  const entries: unknown = JSON.parse(raw);
  if (
    !Array.isArray(entries) ||
    !entries.every(
      (item) =>
        Array.isArray(item) &&
        item.length === 2 &&
        typeof item[0] === "string" &&
        (backupKey(item[0]) || item[0] === moveKey) &&
        typeof item[1] === "string",
    )
  )
    throw new Error("No se pudo recuperar una importación interrumpida.");
  replace(storage, entries);
  storage.removeItem(journalKey);
}

export function createBackup(storage: Storage): Backup {
  recoverBackupImport(storage);
  if (storage.getItem(moveKey) && storage.getItem(moveKey) !== "null")
    throw new Error(
      "Hay un traslado de ejercicios pendiente. Recarga la app antes de exportar.",
    );
  const data = Object.fromEntries(
    storedEntries(storage)
      .filter(([key]) => backupKey(key))
      .map(([key, raw]) => [key, JSON.parse(raw)]),
  );
  return parseBackup(
    JSON.stringify({
      format: "gym-ghost-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    }),
  );
}

export function restoreBackup(storage: Storage, backup: Backup) {
  const validated = parseBackup(JSON.stringify(backup));
  recoverBackupImport(storage);
  const previous = storedEntries(storage);
  const incoming = Object.entries(validated.data).map(
    ([key, value]) => [key, JSON.stringify(value)] as const,
  );
  storage.setItem(journalKey, JSON.stringify(previous));
  try {
    replace(storage, incoming);
    storage.removeItem(journalKey);
  } catch (error) {
    recoverBackupImport(storage);
    throw error;
  }
}

export function backupCounts(backup: Backup) {
  const library = backup.data[libraryKey];
  return {
    exercises:
      object(library) && Array.isArray(library.exercises)
        ? library.exercises.length
        : 0,
    routines:
      object(library) && Array.isArray(library.routines)
        ? library.routines.length
        : 0,
    cycles:
      object(library) && Array.isArray(library.cycles)
        ? library.cycles.length
        : 0,
    sessions: Object.entries(backup.data).filter(
      ([key, value]) =>
        (plannedKey(key) || key === prefix + "demo:v1") &&
        object(value) &&
        (value.start ||
          value.finish ||
          (Array.isArray(value.log) &&
            value.log.some((row) => Array.isArray(row) && row.length))),
    ).length,
  };
}
