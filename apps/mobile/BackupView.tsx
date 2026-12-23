import { useState } from "react";
import { Download, Upload } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  backupCounts,
  createBackup,
  parseBackup,
  restoreBackup,
  type Backup,
} from "./backup";

export default function BackupView() {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  function download() {
    setError("");
    setMessage("");
    try {
      const current = createBackup(globalThis.localStorage);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(current, null, 2)], {
          type: "application/json",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `gym-ghost-${current.exportedAt.slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage("Copia preparada. Guárdala en Archivos.");
    } catch {
      setError("No se pudo preparar la copia. Tus datos siguen guardados.");
    }
  }
  function pickFile() {
    setError("");
    setMessage("");
    setBackup(null);
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("cancel", () => input.remove(), { once: true });
    input.addEventListener(
      "change",
      async () => {
        const file = input.files?.[0];
        input.remove();
        if (!file) return;
        try {
          setBackup(parseBackup(await file.text()));
        } catch {
          setError("El archivo no es una copia válida de Gym Ghost.");
        }
      },
      { once: true },
    );
    input.click();
  }
  function restore() {
    if (!backup) return;
    try {
      restoreBackup(globalThis.localStorage, backup);
      globalThis.location.reload();
    } catch {
      setError(
        "No se pudo restaurar la copia. Comprueba el espacio disponible e inténtalo de nuevo.",
      );
    }
  }
  const counts = backup && backupCounts(backup);
  return (
    <View style={styles.container}>
      <Text style={styles.secondary}>
        Guarda todos tus datos y llévalos a otro dispositivo. La copia incluye
        el historial y los ajustes del gimnasio.
      </Text>
      <Pressable
        accessibilityRole="button"
        style={styles.action}
        onPress={download}
      >
        <Download size={20} color="#006c63" />
        <Text style={styles.label}>Exportar copia</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={styles.action}
        onPress={pickFile}
      >
        <Upload size={20} color="#006c63" />
        <Text style={styles.label}>Importar copia</Text>
      </Pressable>
      {backup && counts && (
        <View style={styles.preview}>
          <Text style={styles.label}>
            Copia del {new Date(backup.exportedAt).toLocaleDateString("es-ES")}
          </Text>
          <Text style={styles.secondary}>
            {counts.exercises} ejercicios · {counts.routines} rutinas ·{" "}
            {counts.cycles} ciclos · {counts.sessions} sesiones
          </Text>
          <Text style={styles.secondary}>
            Al restaurarla se reemplazarán los datos de Gym Ghost de este
            navegador. Puedes exportar una copia de los datos actuales antes de
            continuar.
          </Text>
          <Pressable
            accessibilityRole="button"
            style={styles.confirm}
            onPress={restore}
          >
            <Text
              style={[styles.label, { color: "white", textAlign: "center" }]}
            >
              Restaurar copia
            </Text>
          </Pressable>
          <Pressable onPress={() => setBackup(null)}>
            <Text style={[styles.label, { textAlign: "center" }]}>
              Cancelar importación
            </Text>
          </Pressable>
        </View>
      )}
      {!!message && <Text style={styles.secondary}>{message}</Text>}
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={{ color: "#b52839", fontSize: 14 }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: { gap: 12 },
  secondary: { fontSize: 14, lineHeight: 20, color: "#536074" },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    backgroundColor: "#e5f4f0",
    borderRadius: 16,
  },
  label: { color: "#006c63", fontSize: 16, fontWeight: "600" },
  preview: {
    gap: 12,
    borderWidth: 1,
    borderColor: "#d8e2e5",
    padding: 15,
    borderRadius: 18,
  },
  confirm: { backgroundColor: "#006c63", padding: 14, borderRadius: 15 },
});
