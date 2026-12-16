import { Storage } from "expo-sqlite/kv-store";
const key = "gym-ghost:demo:v1";
export function read() {
  return Storage.getItemSync(key);
}
export function write(value: string) {
  Storage.setItemSync(key, value);
}
