export const routineColors = [
  { name: "Turquesa", value: "#006c63" },
  { name: "Azul", value: "#245ba9" },
  { name: "Violeta", value: "#7653b6" },
  { name: "Rosa", value: "#a83768" },
  { name: "Naranja", value: "#9b5219" },
  { name: "Verde", value: "#386d36" },
] as const;

export function routineColor(name?: string, custom?: string): string {
  return (
    routineColors.find((option) => option.value === custom)?.value ??
    (name === "Pull" ? "#7653b6" : name === "Legs" ? "#9b5219" : "#006c63")
  );
}
