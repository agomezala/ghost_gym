import { Text, View } from "react-native";

export type WorkoutDayStatus =
  "planned" | "active" | "complete" | "partial" | "missed";
export type WorkoutDayInfo = {
  name: string;
  color: string;
  optional?: boolean;
  status: WorkoutDayStatus;
};

export const workoutStatusLabel: Record<WorkoutDayStatus, string> = {
  planned: "prevista",
  active: "en curso",
  complete: "completada",
  partial: "parcial",
  missed: "sin realizar",
};

export default function WorkoutDayMark({
  info,
  selected = false,
}: {
  info?: WorkoutDayInfo;
  selected?: boolean;
}) {
  const symbol = info
    ? { planned: "", active: "·", complete: "✓", partial: "−", missed: "×" }[
        info.status
      ]
    : "";
  const outlined = info?.status === "missed" || !!info?.optional;
  return (
    <View
      style={{
        width: 14,
        height: 14,
        borderRadius: 7,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: info && !outlined ? info.color : "transparent",
        borderWidth: info && (outlined || selected) ? 1 : 0,
        borderStyle: info?.optional ? "dashed" : "solid",
        borderColor: outlined && !selected ? info?.color : "white",
      }}
    >
      {!!symbol && (
        <Text
          style={{
            color: outlined && !selected ? info?.color : "white",
            fontSize: 10,
            lineHeight: 11,
            fontWeight: "700",
          }}
        >
          {symbol}
        </Text>
      )}
    </View>
  );
}
