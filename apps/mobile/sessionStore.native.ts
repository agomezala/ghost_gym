import { Storage } from "expo-sqlite/kv-store";
const key = "gym-ghost:demo:v1";
export function read(storageKey = key) {
  return Storage.getItemSync(storageKey);
}
export function write(value: string, storageKey = key) {
  Storage.setItemSync(storageKey, value);
}
