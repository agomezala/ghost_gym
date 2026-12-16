const key = "gym-ghost:demo:v1";
export function read() {
  return globalThis.localStorage?.getItem(key);
}
export function write(value: string) {
  globalThis.localStorage.setItem(key, value);
}
