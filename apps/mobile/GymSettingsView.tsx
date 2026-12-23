import { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MapPin } from "lucide-react-native";
import {
  readGymSettings,
  saveGymSettings,
  type GymSettings,
} from "./gymSettings";

const teal = "#006c63";

export default function GymSettingsView({
  onChange,
}: {
  onChange: (settings: GymSettings) => void;
}) {
  const [settings, setSettings] = useState(readGymSettings);
  const [status, setStatus] = useState("");
  const [locating, setLocating] = useState(false);
  const [approximate, setApproximate] = useState<GymSettings["location"]>(null);
  const [manual, setManual] = useState(false);
  const [coordinates, setCoordinates] = useState("");
  const activeRequest = useRef<(() => void) | null>(null);
  useEffect(() => () => activeRequest.current?.(), []);
  function update(patch: Partial<GymSettings>, success = "Guardado") {
    const next = { ...readGymSettings(), ...patch };
    try {
      saveGymSettings(next);
      setSettings(next);
      onChange(next);
      setStatus(success);
    } catch {
      setStatus("No se pudo guardar en el dispositivo.");
    }
  }
  function saveLocation(location: NonNullable<GymSettings["location"]>) {
    setApproximate(null);
    setManual(false);
    update({ location }, "Ubicación guardada correctamente.");
  }
  function locate() {
    setApproximate(null);
    setManual(false);
    if (
      Platform.OS !== "web" ||
      !globalThis.navigator?.geolocation ||
      !globalThis.isSecureContext
    ) {
      setStatus(
        "La ubicación automática necesita una conexión HTTPS. También puedes introducir las coordenadas.",
      );
      return;
    }
    activeRequest.current?.();
    setLocating(true);
    setStatus("Buscando ubicación… Puede tardar unos segundos.");
    const geolocation = globalThis.navigator.geolocation;
    let best: GymSettings["location"] = null;
    let finished = false;
    let watch: number | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => {
      finished = true;
      if (watch !== undefined) geolocation.clearWatch(watch);
      clearTimeout(timer);
      activeRequest.current = null;
    };
    activeRequest.current = cancel;
    const finish = (error?: GeolocationPositionError) => {
      if (finished) return;
      cancel();
      setLocating(false);
      if (best) {
        if (best.accuracy <= 75) saveLocation(best);
        else {
          setApproximate(best);
          setStatus(
            `Precisión aproximada de ${Math.round(best.accuracy)} m. Puedes guardarla o intentar mejorar la señal.`,
          );
        }
      } else if (error?.code === 1) {
        setStatus(
          "Permiso de ubicación denegado. En el iPhone, permite el acceso a la ubicación en Safari y activa Ubicación exacta.",
        );
      } else if (error?.code === 2) {
        setStatus(
          "El dispositivo no puede obtener tu posición. Comprueba que la localización esté activada.",
        );
      } else {
        setStatus(
          "No se encontró tu posición a tiempo. Prueba cerca de una ventana o introduce las coordenadas.",
        );
      }
    };
    timer = setTimeout(() => finish(), 20000);
    try {
      watch = geolocation.watchPosition(
        (position) => {
          if (finished) return;
          const { latitude, longitude, accuracy } = position.coords;
          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            !Number.isFinite(accuracy) ||
            accuracy < 0
          )
            return;
          if (!best || accuracy < best.accuracy)
            best = { latitude, longitude, accuracy };
          if (best.accuracy <= 75) finish();
          else
            setStatus(`Mejorando la precisión… ${Math.round(best.accuracy)} m`);
        },
        (error) => {
          if (finished) return;
          if (error.code === 1 || !best) finish(error);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
      );
    } catch {
      finish();
    }
  }
  function saveCoordinates() {
    const values = coordinates.trim().split(/[ ,]+/);
    const [latitude, longitude] = values.map(Number);
    if (
      values.length !== 2 ||
      !values.every((value) => value && Number.isFinite(Number(value))) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      setStatus(
        "Introduce latitud y longitud válidas, separadas por coma y con punto decimal.",
      );
      return;
    }
    saveLocation({ latitude, longitude, accuracy: 0, source: "manual" });
  }
  return (
    <View style={s.stack}>
      <View style={s.card}>
        <Text style={s.heading}>Mi gimnasio</Text>
        <TextInput
          accessibilityLabel="Nombre del gimnasio"
          placeholder="Nombre del gimnasio"
          placeholderTextColor="#626c7c"
          value={settings.name}
          onChangeText={(name) => update({ name })}
          style={s.input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={locating}
          onPress={locate}
          style={[
            s.action,
            {
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            },
          ]}
        >
          <MapPin size={19} color={teal} />
          <Text style={s.actionText}>
            {locating
              ? "Buscando ubicación…"
              : settings.location
                ? "Actualizar con mi ubicación"
                : "Usar mi ubicación"}
          </Text>
        </Pressable>
        {settings.location ? (
          <Text style={s.small}>
            {settings.location.source === "manual"
              ? "Ubicación guardada · punto introducido manualmente"
              : `Ubicación guardada · precisión aproximada de ${Math.round(settings.location.accuracy)} m`}
          </Text>
        ) : (
          <Text style={s.small}>
            Guarda tu ubicación cuando estés en el gimnasio.
          </Text>
        )}
        {!!status && (
          <Text
            accessibilityLiveRegion="polite"
            style={[s.small, { color: teal }]}
          >
            {status}
          </Text>
        )}
        {locating && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              activeRequest.current?.();
              setLocating(false);
              setStatus("Búsqueda cancelada.");
            }}
            style={s.action}
          >
            <Text style={s.actionText}>Cancelar búsqueda</Text>
          </Pressable>
        )}
        {approximate && (
          <Pressable
            accessibilityRole="button"
            onPress={() => saveLocation(approximate)}
            style={s.action}
          >
            <Text style={s.actionText}>Guardar ubicación aproximada</Text>
          </Pressable>
        )}
        {!locating && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setManual(!manual);
              setApproximate(null);
              setStatus("");
            }}
            style={s.action}
          >
            <Text style={s.actionText}>
              {manual ? "Cerrar coordenadas" : "Introducir coordenadas"}
            </Text>
          </Pressable>
        )}
        {manual && (
          <View style={{ gap: 8 }}>
            <Text style={s.small}>
              Copia la latitud y longitud del punto del gimnasio en el mapa.
            </Text>
            <TextInput
              accessibilityLabel="Coordenadas del gimnasio"
              placeholder="40.1234, -3.1234"
              placeholderTextColor="#626c7c"
              value={coordinates}
              onChangeText={setCoordinates}
              style={s.input}
            />
            <Pressable
              accessibilityRole="button"
              onPress={saveCoordinates}
              style={s.action}
            >
              <Text style={s.actionText}>Guardar coordenadas</Text>
            </Pressable>
          </View>
        )}
        {settings.location &&
          settings.location.accuracy >
            Math.min(75, settings.radiusMeters / 2) && (
            <Text style={s.small}>
              La precisión guardada es baja para detectar la salida del
              gimnasio. Puedes actualizarla con una lectura más precisa o
              introducir las coordenadas del mapa.
            </Text>
          )}
        <Text style={s.label}>Radio del gimnasio</Text>
        <View style={s.options}>
          {[100, 150, 250].map((radius) => (
            <Chip
              key={radius}
              label={radius + " m"}
              selected={settings.radiusMeters === radius}
              onPress={() => update({ radiusMeters: radius })}
            />
          ))}
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.heading}>Al salir del gimnasio</Text>
        <View style={s.options}>
          {(
            [
              { label: "Desactivado", value: "off" },
              { label: "Preguntar", value: "ask" },
              { label: "Cerrar sesión", value: "auto" },
            ] as const
          ).map((item) => (
            <Chip
              key={item.value}
              label={item.label}
              selected={settings.exitMode === item.value}
              disabled={item.value !== "off" && !settings.location}
              onPress={() => update({ exitMode: item.value })}
            />
          ))}
        </View>
        <Text style={s.small}>
          Solo se comprueba la ubicación durante una sesión abierta, mientras la
          web está en primer plano. Se necesitan lecturas fiables dentro y fuera
          del radio durante al menos dos minutos para detectar la salida.
        </Text>
      </View>
      <View style={s.card}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel="Recordatorio tras dos horas"
          accessibilityState={{ checked: settings.remindAfterTwoHours }}
          onPress={() =>
            update({ remindAfterTwoHours: !settings.remindAfterTwoHours })
          }
          style={s.row}
        >
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={s.heading}>Recordatorio a las 2 h</Text>
            <Text style={s.small}>
              Avisa dentro de la app si el entrenamiento sigue abierto.
            </Text>
          </View>
          <View
            style={{
              width: 25,
              height: 25,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: teal,
              backgroundColor: settings.remindAfterTwoHours
                ? teal
                : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {settings.remindAfterTwoHours && (
              <Text style={{ color: "white", fontWeight: "700" }}>✓</Text>
            )}
          </View>
        </Pressable>
      </View>
    </View>
  );
}
function Chip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: 10,
        borderRadius: 22,
        backgroundColor: selected ? "#d4f3ec" : "#edf1f3",
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Text
        style={{
          color: selected ? teal : "#535b6b",
          fontWeight: "600",
          fontSize: 14,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
const s = StyleSheet.create({
  stack: { gap: 14, marginTop: 16 },
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#dfe8e8",
    gap: 10,
  },
  heading: { fontSize: 18, fontWeight: "700", color: "#171b26" },
  label: { fontSize: 15, fontWeight: "600", color: "#171b26" },
  small: { fontSize: 14, color: "#535b6b", lineHeight: 20 },
  input: {
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: "#f2f6f7",
    paddingHorizontal: 10,
    fontSize: 16,
    color: "#171b26",
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  action: { minHeight: 44, justifyContent: "center", paddingHorizontal: 6 },
  actionText: { fontSize: 15, fontWeight: "600", color: teal },
});
