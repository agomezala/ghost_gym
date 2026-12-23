import { recoverBackupImport } from "./backup";

const key = "gym-ghost:demo:v1";
let recovered = false;
export function read(storageKey = key) {
  const storage = globalThis.localStorage;
  if (storage && !recovered) {
    recoverBackupImport(storage);
    recovered = true;
  }
  return storage?.getItem(storageKey);
}
export function write(value: string, storageKey = key) {
  globalThis.localStorage.setItem(storageKey, value);
}
