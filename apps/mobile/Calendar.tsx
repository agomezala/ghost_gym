import { useRef, useState } from "react";
import {
  Platform,
  Modal,
  Pressable,
  Text,
  View,
  ScrollView,
} from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
const teal = "#006c63";
export function shift(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
}
export function diff(a: Date, b: Date) {
  return Math.round((shift(a, 0).getTime() - shift(b, 0).getTime()) / 86400000);
}
export function Calendar({
  title,
  date,
  today,
  onChange,
}: {
  title: string;
  date: Date;
  today: Date;
  onChange: (d: Date) => void;
}) {
  const tap = useRef<[number, number] | null>(null);
  function reveal() {
    setMonth(date);
    open(true);
  }
  const [visible, open] = useState(false),
    [month, setMonth] = useState(date);
  const start = (n: number) =>
    new Date(month.getFullYear(), month.getMonth() + n, 1, 12);
  const first = start(0),
    padding = (first.getDay() + 6) % 7;
  function pick(d: Date) {
    open(false);
    onChange(d);
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir calendario"
        onPress={reveal}
        onTouchStart={({ nativeEvent: e }) => {
          tap.current = [e.touches[0].pageX, e.touches[0].pageY];
        }}
        onTouchEnd={({ nativeEvent: e }) => {
          const point = e.changedTouches[0];
          if (
            Platform.OS === "web" &&
            tap.current &&
            Math.hypot(
              point.pageX - tap.current[0],
              point.pageY - tap.current[1],
            ) < 10
          )
            reveal();
        }}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        <Text
          style={{
            fontSize: 28,
            fontWeight: "700",
            color: "#171b26",
            letterSpacing: -1,
            textTransform: "capitalize",
          }}
        >
          {title}
        </Text>
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => open(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#13253755",
            padding: 12,
          }}
        >
          <Pressable
            accessibilityLabel="Cerrar calendario"
            style={{ position: "absolute", inset: 0 }}
            onPress={() => open(false)}
          />
          <View
            style={{
              width: "100%",
              maxWidth: 400,
              maxHeight: "90%",
              backgroundColor: "white",
              borderRadius: 26,
              padding: 12,
            }}
          >
            <ScrollView>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Pressable
                  accessibilityLabel="Mes anterior"
                  style={{ padding: 11 }}
                  onPress={() => setMonth(start(-1))}
                >
                  <ChevronLeft color={teal} />
                </Pressable>
                <Text
                  style={{
                    fontWeight: "600",
                    fontSize: 18,
                    textTransform: "capitalize",
                  }}
                >
                  {first.toLocaleDateString("es-ES", {
                    month: "long",
                    year: "numeric",
                  })}
                </Text>
                <Pressable
                  accessibilityLabel="Mes siguiente"
                  style={{ padding: 11 }}
                  onPress={() => setMonth(start(1))}
                >
                  <ChevronRight color={teal} />
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {Array.from("LMXJVSD", (c) => (
                  <Text
                    key={c}
                    style={{
                      width: "14.285%",
                      textAlign: "center",
                      color: "#656d78",
                      paddingVertical: 10,
                    }}
                  >
                    {c}
                  </Text>
                ))}
                {Array.from(
                  { length: padding + shift(start(1), -1).getDate() },
                  (_, i) => {
                    const d = shift(first, i - padding),
                      chosen = diff(d, date) === 0,
                      current = diff(d, today) === 0;
                    return i < padding ? (
                      <View key={i} style={{ width: "14.285%" }} />
                    ) : (
                      <Pressable
                        key={i}
                        accessibilityRole="button"
                        accessibilityState={{ selected: chosen }}
                        accessibilityLabel={d.toLocaleDateString("es-ES", {
                          dateStyle: "long",
                        })}
                        style={{
                          width: "14.285%",
                          height: 46,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        onPress={() => pick(d)}
                      >
                        <Text
                          style={{
                            width: 38,
                            lineHeight: 38,
                            borderRadius: 19,
                            overflow: "hidden",
                            textAlign: "center",
                            fontSize: 16,
                            color: chosen
                              ? "white"
                              : current
                                ? teal
                                : "#20232a",
                            backgroundColor: chosen
                              ? teal
                              : current
                                ? "#daf5ef"
                                : "transparent",
                          }}
                        >
                          {d.getDate()}
                        </Text>
                      </Pressable>
                    );
                  },
                )}
              </View>
              <Pressable style={{ padding: 14 }} onPress={() => pick(today)}>
                <Text
                  style={{
                    textAlign: "center",
                    fontWeight: "600",
                    color: teal,
                  }}
                >
                  Volver a hoy
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
