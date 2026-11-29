/** Display-only Swedish names for exercises and variations. Stored names never change. */
const NAMES: Record<string, string> = {
  "squat": "Knäböj", "back squat": "Knäböj", "competition squat": "Knäböj",
  "bench press": "Bänkpress", "bench": "Bänkpress", "competition bench": "Bänkpress",
  "deadlift": "Marklyft", "conventional deadlift": "Marklyft", "sumo deadlift": "Sumomarklyft",
  "close-grip bench": "Smalbänk", "close grip bench": "Smalbänk", "close-grip bench press": "Smalbänk",
  "dumbbell bench press": "Hantelbänk", "incline dumbbell press": "Lutande hantelpress",
  "overhead press": "Militärpress", "pause squat": "Pausböj", "front squat": "Frontböj",
  "tempo squat": "Tempoböj", "tempo bench": "Tempobänk", "spoto press": "Spotopress",
  "romanian deadlift": "Rumänsk marklyft", "deficit deadlift": "Underlägsmark",
  "double-overhand deadlift": "Marklyft med överhandsgrepp", "leg press": "Benpress",
  "lat pulldown": "Latsdrag", "barbell row": "Skivstångsrodd", "dumbbell row": "Hantelrodd",
  "cable row": "Sittande rodd", "pull-up": "Chins", "pull-ups": "Chins",
  "triceps pushdown": "Triceps i kabel", "biceps curl": "Bicepscurl", "dumbbell curl": "Hantelcurl",
  "leg curl": "Lårcurl", "leg extension": "Benspark", "plank": "Plankan", "dips": "Dips",
  "walking lunge": "Gående utfall", "bulgarian split squat": "Bulgarisk utfallsböj",
  "hip thrust": "Höftlyft", "good morning": "Good morning", "face pull": "Face pull",
};
const VARIATIONS: Record<string, string> = {
  "competition stance": "tävlingsstans", "competition grip & pause": "tävlingsgrepp och paus",
  "competition grip": "tävlingsgrepp", "pause": "paus", "paused": "paus",
  "over warm single": "efter uppvärmningssingel",
};
const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export function exerciseLabel(name: string): string { return NAMES[key(name)] ?? name; }
export function variationLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return VARIATIONS[key(v)] ?? v;
}
/** Strips English generator bookkeeping ("Wave week 2: 4 reps @ RPE 8.") that repeats the target line. */
export function athleteNote(note: string | null | undefined): string {
  if (!note) return "";
  return note.replace(/Wave week \d+:[^.]*(\.\d[^.]*)*\.\s*/gi, "").trim();
}

/** Hold/carry exercises are prescribed and logged in seconds; the reps column stores the seconds. */
export function isTimedExercise(name: string | null | undefined): boolean {
  return /\b(hold|holds|plank|planka|carry|carries|farmer|farmers|suitcase|dead ?hang|hang|wall ?sit|isometric|iso hold|l-?sit|hollow)\b|grepphåll|häng|bära|farmerwalk|statisk/i.test(name ?? "");
}
export function repsUnit(name: string | null | undefined): string { return isTimedExercise(name) ? "sek" : "reps"; }
/** "3×10" or "3×30 sek" */
export function setsText(sets: number, reps: number, name: string | null | undefined): string {
  return isTimedExercise(name) ? `${sets}×${reps} sek` : `${sets}×${reps}`;
}
