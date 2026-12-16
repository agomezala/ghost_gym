const key = "gym-ghost:demo:v1";
export function read(storageKey = key) {
  return globalThis.localStorage?.getItem(storageKey);
}
export function write(value: string, storageKey = key) {
  globalThis.localStorage.setItem(storageKey, value);
}
