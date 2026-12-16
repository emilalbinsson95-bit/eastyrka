import type { TemplateExercise, TemplateWeek } from "./strengthTemplates";
import { volumeCategory } from "./strengthTemplates";
import { isBig3Lift } from "./eakoefficient";
import { isOneAndHalfRep } from "./exerciseVariants";
import { pctOf1RM } from "./intensity";
import { CALGARY_DROP_PROTOCOL, CALGARY_DROP_RULES, CALGARY_E1RM_PROTOCOL, calgaryE1rmRules, calgaryWave, isCalgarySetProtocol } from "./calgaryProtocols";

export const MAIN_SET_PROTOCOL_IDS = ["keep", "straight", "rep-drops", "ramping", "descending", "metabolic", CALGARY_DROP_PROTOCOL, CALGARY_E1RM_PROTOCOL, "double"] as const;
export const ACCESSORY_SET_PROTOCOL_IDS = ["keep", "straight", "rep-drops", "ramping", "descending", "metabolic", "double"] as const;
export const SET_PROTOCOLS = [
  { id: "keep", label: "Behåll mallens upplägg" },
  { id: "straight", label: "Samma vikt och reps" },
  { id: "rep-drops", label: "Samma vikt, färre reps vid trötthet" },
  { id: "ramping", label: "Stegrande vikt" },
  { id: "descending", label: "Fallande reps, stegrande vikt" },
  { id: "metabolic", label: "Topp-set + backoff" },
  { id: CALGARY_DROP_PROTOCOL, label: "Calgary: toppset + 5 % lastdrop" },
  { id: CALGARY_E1RM_PROTOCOL, label: "Calgary: bakset på dagens E1RM" },
  { id: "double", label: "Dubbel progression" },
] as const;
export type MainSetProtocol = (typeof MAIN_SET_PROTOCOL_IDS)[number];
export type AccessorySetProtocol = (typeof ACCESSORY_SET_PROTOCOL_IDS)[number];
export type SetProtocol = (typeof SET_PROTOCOLS)[number]["id"];
export type ProtocolGroup = "squat" | "bench" | "deadlift" | "accessories";
export type SetProtocolOptions = {
  squat: MainSetProtocol;
  bench: MainSetProtocol;
  deadlift: MainSetProtocol;
  accessories: AccessorySetProtocol;
};
export const DEFAULT_SET_PROTOCOLS: SetProtocolOptions = {
  squat: "keep", bench: "keep", deadlift: "keep", accessories: "keep",
};
export const PROTOCOL_GROUPS = [
  { id: "squat", label: "Knäböj och skivstångsvarianter" },
  { id: "bench", label: "Bänkpress och skivstångsvarianter" },
  { id: "deadlift", label: "Marklyft och skivstångsvarianter" },
  { id: "accessories", label: "Assistansövningar" },
] as const;
export const PROTOCOL_DESCRIPTION: Record<SetProtocol, string> = {
  keep: "Mallens ordinarie set, reps och ansträngning.",
  straight: "Samma reps och vikt. Första setet styr viktvalet; sänk vikten 5 % om ett set överstiger mål-RPE med 1 eller mer, eller når RPE 9.",
  "rep-drops": "Samma vikt som första setet. Anpassa därefter antalet reps till en lägre RPE, utan att gå till failure. Inte för arbete över cirka 85 % av 1RM.",
  ramping: "Samma reps, successivt högre RPE och vikt inom passet. Uppvärmningen är separat.",
  descending: "Färre reps för varje set, med högre vikt men bibehållen RPE. Aldrig färre än två reps.",
  metabolic: "Ett toppset följt av högst fem reps per backoff-set på mål-RPE 6–7. Vikten räknas från toppsetets uppskattade etta och RTS-tabellen. Extra set kräver coachens godkännande.",
  [CALGARY_DROP_PROTOCOL]: "Ett toppset på mallens RPE. Resterande set har samma reps och 5 % lägre vikt än det faktiska toppsetet. Mallens setantal behålls.",
  [CALGARY_E1RM_PROTOCOL]: "Toppset på 3/2/1/1 reps och mallens RPE. Bakseten följer Calgarys våg: 65/68/72/76 % av dagens E1RM med 5/5/4/3 reps. Mallens setantal behålls.",
  double: "Öka reps inom ett intervall. När alla set når övre gränsen inom mål-RPE, höj vikten nästa gång och börja på nedre gränsen.",
};

export function protocolGroup(e: TemplateExercise): ProtocolGroup | null {
  // Build exercises always keep their own double progression.
  if (e.builder_lift || e.target_pct != null || isOneAndHalfRep(e.exercise, e.variation) || e.target_reps < 2 ||
      /over-warm|opener/i.test(e.variation ?? "") ||
      /clean|snatch|jerk|jump|throw|ryck|stöt|vändning|hopp|kast/i.test(e.exercise)) return null;
  const category = volumeCategory(e);
  if (isBig3Lift(e.exercise)) {
    if (category === "squat") return "squat";
    if (category === "horizontal-press") return "bench";
    if (category === "hinge") return "deadlift";
  }
  if (category === "core") return null;
  return "accessories";
}

export interface ProtocolSet { reps: number; rpe: number; weight?: number }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const roundWeight = (v: number) => Math.round(v / 2.5) * 2.5;
const numberText = (v: number) => String(v).replace(".", ",");

/** Relative load changes use only the already prescribed weight for this exercise.
 * Never borrow a competition lift's baseline for a swapped-in variation. */
function adjustedWeight(e: TemplateExercise, reps: number, rpe: number): number | undefined {
  if (!e.target_weight_kg || e.target_weight_kg <= 0 || e.target_reps > 12 || reps > 12) return undefined;
  const oldRpe = e.intensity_metric === "rir" ? 10 - (e.target_rir ?? 3) : (e.target_rpe ?? 7);
  const originalPct = pctOf1RM(oldRpe, e.target_reps);
  const newPct = pctOf1RM(rpe, reps);
  if (!originalPct || !newPct) return undefined;
  return roundWeight(e.target_weight_kg * newPct / originalPct);
}

export function protocolSets(e: TemplateExercise, protocol: SetProtocol, workingWeek = 1): ProtocolSet[] {
  const count = Math.max(1, Math.round(e.target_sets));
  const rpe = clamp(e.intensity_metric === "rir" ? 10 - (e.target_rir ?? 3) : (e.target_rpe ?? 7), 5, 10);
  const reps = e.target_reps;
  const wave = calgaryWave(workingWeek);
  const calgaryTopWeight = adjustedWeight(e, wave.topReps, rpe);
  return Array.from({ length: count }, (_, i) => {
    let setReps = reps;
    let setRpe = rpe;
    if (protocol === "ramping") setRpe = Math.max(6, rpe - Math.min(2, (count - 1 - i) * 0.5));
    if (protocol === "descending") setReps = Math.max(2, reps - i);
    if (protocol === "rep-drops" && i > 0) { setReps = Math.max(2, reps - i); setRpe = Math.max(6, rpe - i); }
    if (protocol === "metabolic" && i > 0) { setRpe = 6; setReps = Math.min(5, reps); }
    if (protocol === CALGARY_E1RM_PROTOCOL) setReps = i === 0 ? wave.topReps : wave.backoffReps;
    let weight = adjustedWeight(e, setReps, setRpe);
    if (protocol === "rep-drops") weight = adjustedWeight(e, reps, rpe);
    if (protocol === CALGARY_DROP_PROTOCOL && i > 0) weight = e.target_weight_kg ? roundWeight(e.target_weight_kg * 0.95) : undefined;
    if (protocol === CALGARY_E1RM_PROTOCOL) weight = i === 0 ? calgaryTopWeight : undefined;
    return { reps: setReps, rpe: setRpe, weight };
  });
}

function applyProtocol(e: TemplateExercise, protocol: SetProtocol, workingWeek = 1): TemplateExercise {
  if (protocol === "keep" || e.target_sets < 2) return e;
  // Rep drops are not used with near-maximal work; leave that prescription intact.
  const originalRpe = e.intensity_metric === "rir" ? 10 - (e.target_rir ?? 3) : (e.target_rpe ?? 7);
  // A genuinely easy prescription must stay easy, not become a fake ramp.
  if (protocol === "ramping" && originalRpe <= 6) return e;
  if (protocol === "rep-drops" && (pctOf1RM(originalRpe, e.target_reps) ?? 100) > 85) return e;
  const sets = protocolSets(e, protocol, workingWeek);
  const first = sets[0];
  if (!first) return e;
  const name = SET_PROTOCOLS.find((p) => p.id === protocol)?.label ?? "";
  const lines = sets.map((s, i) => `Set ${i + 1}: ${s.reps} reps @ RPE ${numberText(s.rpe)}${s.weight == null ? "" : ` · ${numberText(s.weight)} kg`}.`);
  if (protocol === "rep-drops") {
    for (let i = 1; i < lines.length; i++) lines[i] = `Set ${i + 1}: samma vikt som set 1, ${sets[i]?.reps ?? 2} reps · mål RPE ${numberText(sets[i]?.rpe ?? 6)}. Sänk reps vid trötthet, inte till failure.`;
  }
  if (protocol === "metabolic") {
    const rest = protocolGroup(e) === "accessories" ? "2 minuter" : "3–5 minuter, längre vid behov";
    for (let i = 1; i < lines.length; i++) lines[i] = `Set ${i + 1}: ${sets[i]?.reps ?? 5} reps${sets[i]?.weight == null ? " · vikt från toppsetets e1RM och RTS" : ` · ${numberText(sets[i]?.weight ?? 0)} kg`} · mål RPE 6, högst RPE 7 · vila ${rest}. Sänk vikten om RPE-gränsen överskrids.`;
  }
  if (protocol === CALGARY_DROP_PROTOCOL) {
    lines[0] = lines[0]?.replace("Set 1:", "Set 1 (toppset):") ?? "";
    for (let i = 1; i < lines.length; i++) lines[i] = `Set ${i + 1}: ${sets[i]?.reps ?? first.reps} reps · 95 % av det loggade toppsetets vikt. RPE är frivilligt.`;
  }
  if (protocol === CALGARY_E1RM_PROTOCOL) {
    const wave = calgaryWave(workingWeek);
    lines[0] = lines[0]?.replace("Set 1:", "Set 1 (toppset):") ?? "";
    for (let i = 1; i < lines.length; i++) lines[i] = `Set ${i + 1}: ${wave.backoffReps} reps · ${numberText(wave.backoffPct)} % av dagens E1RM från det loggade toppsetet. RPE är frivilligt.`;
  }
  if (protocol === "double") {
    const hi = e.target_reps + 4;
    lines.splice(0, lines.length, `${e.target_sets} set × ${e.target_reps}–${hi} reps @ högst RPE ${numberText(first.rpe)}. Samma vikt i alla set.`, `När alla ${e.target_sets} set når ${hi} reps inom mål-RPE: höj med minsta tillgängliga viktsteg nästa gång och börja på ${e.target_reps} reps igen. Annars behåll vikten. Logga faktiskt utförda reps.`);
  }
  if (protocol === "straight") lines.push(`Behåll vikten. Om ett set når RPE ${numberText(Math.min(9, first.rpe + 1))}: sänk vikten 5 % i resterande set.`);
  if (protocol !== "metabolic") lines.push(protocolGroup(e) === "accessories" ? "Vila 2–3 minuter, längre om det behövs för mål-RPE." : "Vila 3–5 minuter mellan arbetsset, längre vid behov för bibehållen teknik och mål-RPE.");
  lines.push("Avbryt setet om position eller teknik inte kan hållas. Uppvärmningsset räknas inte in.");
  // Keep neutral technique cues, not conflicting legacy set/failure prescriptions.
  const cues = (e.notes ?? "").split(/(?<=[.!?])\s+|\n/).filter((line) =>
    !/\b(sets?|rpe|rir|failure|back.?off|top.?set|wave|amrap)\b|\d+\s*reps?\b|%|×/i.test(line)).join(" ").trim();
  return { ...e, target_reps: first.reps, target_rpe: first.rpe, target_rir: undefined,
    target_weight_kg: first.weight, intensity_metric: "rpe", lengthened_partials: false,
    rules_version: protocol === CALGARY_DROP_PROTOCOL ? CALGARY_DROP_RULES : protocol === CALGARY_E1RM_PROTOCOL ? calgaryE1rmRules(workingWeek) : e.rules_version,
    last_set_to_failure: false, notes: [cues, `Setupplägg: ${name}.`, ...lines].filter(Boolean).join("\n") };
}

/** Final, volume-neutral transformation: no new exercises, days, or working sets. */
export function applySetProtocols(weeks: TemplateWeek[], options: SetProtocolOptions): TemplateWeek[] {
  const doubleReferences = new Map<string, TemplateExercise>();
  let workingWeek = 0;
  return weeks.map((week) => {
    if (week.kind === "working") workingWeek += 1;
    if (week.kind !== "working" && week.kind !== "ramp") return week;
    return { ...week, sessions: week.sessions.map((session, sessionIndex) => ({ ...session,
      exercises: session.exercises.map((e) => {
        const group = protocolGroup(e);
        if (!group) return e;
        const protocol = options[group];
        // Calgary choices belong to ordinary SBD working weeks, never accessories or ramp/peak work.
        if (isCalgarySetProtocol(protocol) && (group === "accessories" || week.kind !== "working")) return e;
        if (protocol !== "double") return applyProtocol(e, protocol, Math.max(1, workingWeek));
        // Future performance is unknown: do not pre-schedule a load increase.
        // Keep each slot's starting range/load until the athlete earns progression.
        const key = `${sessionIndex}:${e.exercise}:${e.variation ?? ""}`;
        const reference = doubleReferences.get(key) ?? e;
        doubleReferences.set(key, reference);
        return applyProtocol({ ...e, target_reps: reference.target_reps,
          target_weight_kg: reference.target_weight_kg,
          target_rpe: Math.min(e.target_rpe ?? 8, reference.target_rpe ?? 8),
          target_rir: e.intensity_metric === "rir" ? Math.max(e.target_rir ?? 2, reference.target_rir ?? 2) : undefined,
        }, protocol);
      }),
    })) };
  });
}