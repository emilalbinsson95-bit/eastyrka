export function firstSetInstruction(weight: number | null, targetRpe: number | null) {
  return weight == null
    ? `Välj första vikten efter ${targetRpe == null ? "dagens ordination" : `mål-RPE ${targetRpe}`}. Logga använd vikt, reps och faktisk RPE. Ingen automatisk höjning utifrån enbart RPE.`
    : `Första arbetssetet: börja på ${weight} kg. Logga faktisk RPE efter setet. Justera följande set för att hålla mål-RPE; sänk vid behov. Du ska inte pressa igenom en för tung vikt.`;
}
export function pushSetInstruction(weight: number | null, targetRpe: number | null) {
  const start = weight == null
    ? `Välj första vikten efter ${targetRpe == null ? "dagens ordination" : `mål-RPE ${String(targetRpe).replace(".", ",")}`}.`
    : `Första arbetssetet: börja på ${String(weight).replace(".", ",")} kg.`;
  if (targetRpe == null) return `${start} Logga använd vikt, reps och faktisk RPE. Följ dagens ordination; pressa inte igenom en för tung vikt.`;
  const target = String(targetRpe).replace(".", ",");
  return `${start} Målet är RPE ${target}, inte att maxa.
Lättare än RPE ${target}? Höj vikten lite på nästa set.
RPE ${target}? Behåll vikten.
Tyngre än RPE ${target}? Sänk vikten på nästa set.
Behåll de planerade repsen och tekniken. Logga faktisk vikt och RPE efter varje set.`;
}
export const pushDecisionLabels: Record<string, string> = {
  push: "Underlag för högre startvikt", hold: "Behåll startvikten", miss: "Missade reps registrerade",
  reset: "Startvikten räknas om nedåt", skip: "Ingen automatisk ändring", paused: "Viktökning pausad", none: "Ingen ändring",
};