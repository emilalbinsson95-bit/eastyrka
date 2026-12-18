import { dMinus21, frozenPeakBaseline } from "@/lib/taperFollowup";
import { applyPushProgression, selectedBlockPush, PUSH_RULES_VERSION, type PushConfig, type PushExercise } from "@/lib/pushProgression";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { format, addDays, startOfWeek, parseISO } from "date-fns";
import { Dumbbell, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { resolveVariantExercise } from "@/lib/exerciseVariants";
import { WEAK_POINTS, applyDeadliftStyle, applyWeakPoints, getWeakPoints, normalizeWeakIds } from "@/lib/weakPoints";
import { applyVolumeGuards } from "@/lib/volumeGuards";
import { applyBuilders, type BuilderChoices, type BuilderLift } from "@/lib/builderExercises";
import { applyWeeklyLoadPush, fillSuggestedLoads, finishLightWeeks } from "@/lib/blockFinish";
import { orderWeeks } from "@/lib/exerciseOrder";
import { BuilderExercisesPanel } from "@/components/BuilderExercisesPanel";
import { PushSettingsButton } from "@/components/PushProgressionCard";
import { volumeFactorForCategory } from "@/lib/strengthVolumeProfile";
import { applySessionSetBudget } from "@/lib/sessionSetBudget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { STRENGTH_TEMPLATES, getTemplate } from "@/lib/strengthTemplates";
import {
  applyAdjustments,
  enforceTemplateFloors,
  buildAdjustments,
  categoryLabel,
  templateWeeklySets,
  volumeWarnings,
  DEFAULT_TUNING,
  type CoachTuning,
  type Adjustment,
  type HistoryInputs,
} from "@/lib/individualisation";
import {
  applyOverload,
  overloadSummary,
  overloadTouched,
  DEFAULT_OVERLOAD,
  type OverloadOptions,
} from "@/lib/overload";
import { applyCoachSingles } from "@/lib/coachSingles";
import { applyPeakSingles, suggestOpeners, OPENER_LABELS } from "@/lib/peakOpeners";
import { compLiftKey, isCompLift } from "@/lib/liftIdentity";
import { cn } from "@/lib/utils";
import { DEFAULT_STRENGTH_VOLUME, volumeProfileFromRow } from "@/lib/strengthVolumeProfile";
import { applyBlockVolume, evaluateBlock, type VolumeTolerance } from "@/lib/blockVolume";
import { eakStatus, eakVolumeAdvice } from "@/lib/eakStatus";
import { summarizePeaking, peakingBasis, PEAK_REFERENCE_LABEL, type PeakReference } from "@/lib/peaking";
import { buildD0Weeks } from "@/lib/taperAdapter";
import { DEFAULT_TAPER_SETTINGS } from "@/lib/taperModel";
import { SetProtocolPicker } from "@/components/SetProtocolPicker";
import { applySetProtocols, DEFAULT_SET_PROTOCOLS, type SetProtocolOptions } from "@/lib/setProtocols";
import { generatorSettingsSchema, type GeneratorSettings } from "@/lib/seasonPlanning";
import type { Json } from "@/integrations/supabase/types";
import { resizeTemplateWeeks, templateShape, MAX_WORKING_WEEKS } from "@/lib/blockLength";
import { buildFixedWeeks, isFixedTemplate } from "@/lib/fixedTemplate";
import { buildVolumeBenchWeeks, DEFAULT_VOLUME_BENCH, VOLUME_BENCH_ID, type VolumeBenchOptions } from "@/lib/volumeBench";
import { BlockMetricsPanel } from "@/components/BlockMetricsPanel";
import { LIGHT_PHASES, compBaseline, metricLiftKey } from "@/lib/liftMetrics";
import { pctWeightKg } from "@/lib/percentRows";
import { isCalgaryRules } from "@/lib/calgaryProtocols";
import { applyPercentLadder, ladderBlocksPush, ladderWavePct, type LadderChoices, type LadderOverrides } from "@/lib/percentLadder";
import { lookupBaseline } from "@/lib/eakoefficient";
import { peakStartDate, peakFinalSessionDates, validPeakDate, peakPeriodDays, peakWeekStartDates } from "@/lib/peakingDates";


export function GenerateStrengthTemplateDialog({
  athleteId,
  coachId,
  athleteName,
  onCreated,
  defaultTemplateId,
  defaultStartDate,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger,
  defaultDaysPerWeek, defaultPeakWeeks, defaultEndDate, blockName, blockNotes, blockFocus, defaultCompetitionDate, defaultWorkingWeeks, defaultDeload,
}: {
  athleteId: string;
  coachId: string;
  athleteName: string;
  onCreated?: (mesoId: string) => void;
  /** Preselect a template (e.g. "peak-3w" when launched from a competition). */
  defaultTemplateId?: string;
  /** Preselect a start date (yyyy-MM-dd). */
  defaultStartDate?: string;
  /** Controlled open state — use together with hideTrigger. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  defaultDaysPerWeek?: number;
  defaultPeakWeeks?: number;
  defaultEndDate?: string;
  defaultCompetitionDate?: string;
  blockName?: string;
  blockNotes?: string;
  blockFocus?: "volume" | "strength" | "competition";
  defaultWorkingWeeks?: number;
  defaultDeload?: boolean;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [templateId, setTemplateId] = useState<string>(defaultTemplateId ?? STRENGTH_TEMPLATES[0].id);
  const nextMonday = useMemo(
    () => format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 7), "yyyy-MM-dd"),
    [],
  );
  const [startDate, setStartDate] = useState(defaultStartDate ?? nextMonday);

  const template = getTemplate(templateId);
  const [competitionDate, setCompetitionDate] = useState(defaultCompetitionDate ?? "");
  const [peakEndDate, setPeakEndDate] = useState(defaultEndDate ?? (defaultCompetitionDate ? format(addDays(parseISO(defaultCompetitionDate), -1), "yyyy-MM-dd") : format(addDays(parseISO(defaultStartDate ?? nextMonday), (defaultPeakWeeks ?? 3) * 7 - 1), "yyyy-MM-dd")));
  const [peakStart, setPeakStart] = useState(defaultStartDate ?? (defaultCompetitionDate ? peakStartDate(defaultCompetitionDate, defaultPeakWeeks ?? 3) : nextMonday));
  const effectiveStartDate = template?.buildFromHistory ? peakStart : startDate;
  const peakDays = peakPeriodDays(peakStart, peakEndDate);
  const peakWeeks = Math.ceil(peakDays / 7) || 3;
  const peakDateError = template?.buildFromHistory
    ? !peakDays ? "Välj en toppning på 14–42 dagar." : !validPeakDate(competitionDate) || peakEndDate !== format(addDays(parseISO(competitionDate), -1), "yyyy-MM-dd") ? "Ange tävlingsdatum och slutdatum dagen före tävlingen." : null
    : null;
  const peakWeekStarts = peakWeekStartDates(peakStart, peakEndDate);
  const historyAnchor = template?.buildFromHistory && peakStart < format(new Date(), "yyyy-MM-dd") ? peakStart : format(new Date(), "yyyy-MM-dd");
  const [daysPerWeek, setDaysPerWeek] = useState<number>(template?.daysPerWeek ?? 4);

  // When template changes, reset days-per-week to that template's default.
  useEffect(() => {
    if (template) setDaysPerWeek(defaultDaysPerWeek ?? template.daysPerWeek);
  }, [templateId, template, defaultDaysPerWeek]);

  const today = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const since28 = useMemo(() => format(addDays(new Date(), -28), "yyyy-MM-dd"), []);
  // Logs go back 3 months: the 4-week engine filters internally, the peaking
  // block needs the full quarter.
  const since92 = useMemo(() => format(addDays(parseISO(historyAnchor), -92), "yyyy-MM-dd"), [historyAnchor]);

  // ---- athlete history (drives individualisation) ----
  const historyQuery = useQuery({
    queryKey: ["individualisation-history", athleteId, since92, historyAnchor],
    enabled: open,
    queryFn: async (): Promise<HistoryInputs & { deloadWeekStarts: string[];overloadDates:string[];lightWeekStarts:string[] }> => {
      const [logs, readiness, baselines, unavail, deloads] = await Promise.all([
        supabase
          .from("training_logs")
          .select("date, exercise, variation, reps, weight_kg, rpe, set_number, is_warmup_reference, is_technique")
          .eq("athlete_id", athleteId)
          .gte("date", since92),
        supabase
          .from("readiness_surveys")
          .select("date, fatigue, work_stress, life_stress, daily_form, sleep_hours")
          .eq("athlete_id", athleteId)
          .gte("date", since92),
        supabase.from("baselines").select("exercise, one_rm_kg").eq("athlete_id", athleteId),
        supabase
          .from("athlete_unavailability")
          .select("start_date, end_date, reason")
          .eq("athlete_id", athleteId)
          .gte("end_date", since28),
        supabase.from("week_plans").select("week_start_date, is_deload, training_phase").eq("athlete_id", athleteId).gte("week_start_date", since92),
      ]);
      if (deloads.error) throw deloads.error;
      if (logs.error) throw logs.error;
      if (readiness.error) throw readiness.error;
      if (baselines.error) throw baselines.error;
      if (unavail.error) throw unavail.error;
      const merged = new Map<string, number>();
      try {
        const { deriveBaselinesFromLogs } = await import("@/lib/baselineFromLogs");
        for (const d of await deriveBaselinesFromLogs(athleteId)) merged.set(d.exercise, d.oneRmKg);
      } catch {
        /* ignore */
      }
      for (const b of baselines.data ?? []) {
        if (Number(b.one_rm_kg) > 0) merged.set(b.exercise, Number(b.one_rm_kg));
      }
      return {
        today: historyAnchor,
        deloadWeekStarts: (deloads.data ?? []).filter(w=>w.is_deload).map((w) => w.week_start_date),
        lightWeekStarts: (deloads.data ?? []).filter(w=>w.is_deload||LIGHT_PHASES.has((w.training_phase??"").toLowerCase())||w.training_phase==="overbelastning").map((w) => w.week_start_date),
        overloadDates:(deloads.data??[]).filter(w=>w.training_phase==="overbelastning").flatMap(w=>Array.from({length:7},(_,i)=>format(addDays(parseISO(w.week_start_date),i),"yyyy-MM-dd"))),
        logs: (logs.data ?? []) as HistoryInputs["logs"],
        readiness: (readiness.data ?? []) as HistoryInputs["readiness"],
        baselines: [...merged].map(([exercise, one_rm_kg]) => ({ exercise, one_rm_kg })),
        unavailability: (unavail.data ?? []) as HistoryInputs["unavailability"],
      };
    },
  });

  const volumeProfileQuery = useQuery({
    queryKey: ["strength-volume-profile", athleteId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("athlete_strength_volume_profiles")
        .select("squat_factor, bench_factor, deadlift_factor, volume_tolerance, weekly_set_cap").eq("athlete_id", athleteId).maybeSingle();
      if (error) throw error;
      return { ...volumeProfileFromRow(data), tolerance: (data?.volume_tolerance ?? "normal") as VolumeTolerance, cap: data?.weekly_set_cap ?? null };
    },
  });
  const volumeProfile = volumeProfileQuery.data ?? DEFAULT_STRENGTH_VOLUME;
  const pushQuery = useQuery({ queryKey: ["push-state-generator", athleteId], enabled: open, queryFn: async () => {
    const {data,error}=await supabase.from("push_state").select("*").eq("athlete_id",athleteId);
    if(error)throw error;
    return (data??[]) as PushConfig[];
  }});

  // Latest EAk signal per competition lift, shown next to the volume choice.
  const eakQuery = useQuery({ queryKey: ["eak-evals-generator", athleteId], enabled: open, queryFn: async () => {
    const { data, error } = await supabase.from("eak_meso_evaluations").select("lift,status,eak_m,coach_decision,created_at").eq("athlete_id", athleteId).order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    const latest = new Map<string, { status: string; eak_m: number | null; coach_decision: string }>();
    for (const row of data ?? []) if (!latest.has(row.lift)) latest.set(row.lift, row);
    return latest;
  }});

  const [weakIds, setWeakIds] = useState<string[]>([]);
  const styleQuery = useQuery({
    queryKey: ["deadlift-style", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase.from("athlete_strength_volume_profiles").select("deadlift_style").eq("athlete_id", athleteId).maybeSingle();
      if (error) throw error;
      return (data?.deadlift_style ?? null) as "conventional" | "sumo" | null;
    },
  });
  const weakQuery = useQuery({
    queryKey: ["athlete-weak-points", athleteId],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("athlete_weak_points")
        .select("weak_points").eq("athlete_id", athleteId).maybeSingle();
      if (error) throw error;
      return (data?.weak_points ?? []) as string[];
    },
  });
  useEffect(() => {
    if (weakQuery.data) setWeakIds(normalizeWeakIds(weakQuery.data));
  }, [weakQuery.data]);
  const toggleWeak = (id: string) =>
    setWeakIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : normalizeWeakIds([id, ...prev]),
    );

  const [peakReference, setPeakReference] = useState<PeakReference>("work3");
  const [taperSettings,setTaperSettings]=useState(DEFAULT_TAPER_SETTINGS);
  const peakSummary = useMemo(() => {
    if (!template?.buildFromHistory || !historyQuery.data) return null;
    return summarizePeaking({
      today: historyQuery.data.today,
      startDate: peakStart,
      deloadWeekStarts: historyQuery.data.deloadWeekStarts,
      logs: historyQuery.data.logs,
      baselines: historyQuery.data.baselines,
    }, peakReference);
  }, [template, historyQuery.data, peakReference, peakStart]);

  const [peakOptions, setPeakOptions] = useState<GeneratorSettings["peak"]>({ singles: "unset", rpe: 8, weeks: [1, 2, 3], openers: {} });
  const openerSuggestions = useMemo(() => historyQuery.data ? suggestOpeners(historyQuery.data, styleQuery.data) : [], [historyQuery.data, styleQuery.data]);
  const chosenOpeners = Object.fromEntries(openerSuggestions.map((s) => [s.key, peakOptions.openers[s.key] ?? s.kg ?? undefined]));

  const d0Plan = useMemo(() => {
    if (!template?.buildFromHistory || peakDateError) return null;
    return buildD0Weeks({start:peakStart,end:peakEndDate,competition:competitionDate,days:daysPerWeek,summary:peakSummary,singles:peakOptions.singles==="yes",settings:{...taperSettings,heavyRpe:Math.min(8.5,peakOptions.rpe)}});
  }, [template, peakDateError, peakStart, peakEndDate, competitionDate, daysPerWeek, peakSummary, peakOptions.singles, peakOptions.rpe, taperSettings]);
  const defaultShape = useMemo(() => template && !template.buildFromHistory ? templateShape(template.buildWeeks(template.daysPerWeek)) : null, [template]);
  const [workingWeeks, setWorkingWeeks] = useState<number | null>(defaultWorkingWeeks ?? null);
  const [withDeload, setWithDeload] = useState<boolean | null>(defaultDeload ?? null);
  const effWorking = workingWeeks ?? defaultShape?.workingWeeks ?? 3;
  const effDeload = withDeload ?? defaultShape?.deload ?? false;
  const [vbOptions, setVbOptions] = useState<VolumeBenchOptions>(DEFAULT_VOLUME_BENCH);
  const [vbSeen, setVbSeen] = useState(false);
  const isVolumeBench = template?.id === VOLUME_BENCH_ID;
  useEffect(() => setVbSeen(false), [vbOptions, template?.id]);
  const baseWeeks = useMemo(() => {
    if (!template) return [];
    if (template.id === VOLUME_BENCH_ID) return applyDeadliftStyle(buildVolumeBenchWeeks(vbOptions), styleQuery.data);
    if (template.buildFromHistory) return d0Plan?.weeks ?? [];
    if (isFixedTemplate(template)) return buildFixedWeeks(template, daysPerWeek, styleQuery.data);
    // Coach-chosen length first, so every later step sees the real block.
    const sized = resizeTemplateWeeks(template.buildWeeks(daysPerWeek), effWorking, effDeload);
    // Apply the athlete's competition style before loads so sumo/conventional get their own 1RM.
    if (template.skipVolumeFloors) return applyDeadliftStyle(sized, styleQuery.data);
    return applyDeadliftStyle(enforceTemplateFloors(sized), styleQuery.data);
  }, [template, daysPerWeek, styleQuery.data, d0Plan, effWorking, effDeload, vbOptions]);


  const suggestion = useMemo(() => {
    if (!historyQuery.data || baseWeeks.length === 0) return null;
    return buildAdjustments(baseWeeks, historyQuery.data);
  }, [historyQuery.data, baseWeeks]);

  const [offIds, setOffIds] = useState<Set<string>>(new Set());
  // Reset opt-outs whenever the suggestion set changes.
  const suggestionKey = suggestion?.adjustments.map((a) => a.id).join("|") ?? "";
  useEffect(() => {
    setOffIds(new Set());
  }, [suggestionKey]);

  const isPeaking = Boolean(template?.buildFromHistory);
  const isTimeLimited = Boolean(template?.sessionSetBudget);
  const isFixed = isFixedTemplate(template);

  // A peak is already derived from history — only the load prescription and
  // genuine fatigue cuts apply; never let the engine add volume back into a taper.
  const visibleAdjustments: Adjustment[] = useMemo(
    () =>
      (suggestion?.adjustments ?? []).filter(
        (a) => !isPeaking || a.kind === "loads" || (a.kind === "global-volume" && (a.multiplier ?? 1) < 1),
      ),
    [suggestion, isPeaking],
  );

  const activeAdjustments: Adjustment[] = useMemo(
    () => visibleAdjustments.filter((a) => a.defaultOn && !offIds.has(a.id)),
    [visibleAdjustments, offIds],
  );
  const loadsOn = activeAdjustments.some((a) => a.kind === "loads");
  const rampWeeks = Math.max(0, ...activeAdjustments.filter((a) => a.kind === "ramp-in").map((a) => a.rampWeeks ?? 0));

  const toggle = (id: string) =>
    setOffIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ---- coach tuning sliders ----
  const [tuning, setTuning] = useState<CoachTuning>(DEFAULT_TUNING);
  const setTune = (k: keyof CoachTuning, v: number) =>
    setTuning((t) => ({ ...t, [k]: v }));
  const tuningTouched =
    tuning.volume !== 1 || tuning.intensity !== 0 || tuning.accessory !== 1 || tuning.mainLifts !== 1;

  const emptyHistory: HistoryInputs = useMemo(
    () => ({ today, logs: [], readiness: [], baselines: [], unavailability: [] }),
    [today],
  );

  const finalWeeks = useMemo(
    () =>
      isPeaking || isFixed ? baseWeeks : baseWeeks.length === 0
        ? []
        : applyAdjustments(
            baseWeeks,
            activeAdjustments,
            historyQuery.data ?? emptyHistory,
            // Runner strength keeps its fixed dose: coach tuning may lower
            // volume but never raise it (running takes priority).
            template?.skipVolumeFloors
              ? { ...tuning, volume: Math.min(1, tuning.volume), mainLifts: Math.min(1, tuning.mainLifts), accessory: Math.min(1, tuning.accessory) }
              : tuning,
             volumeProfile,
            { skipFloors: template?.skipVolumeFloors === true, shortSessions: isTimeLimited },
          ),
    [baseWeeks, activeAdjustments, historyQuery.data, emptyHistory, tuning, volumeProfile, template, isTimeLimited, isFixed],
  );

  const [overload, setOverload] = useState<OverloadOptions>(DEFAULT_OVERLOAD);
  const [usePush, setUsePush] = useState(false);
  const blockPush = useMemo(() => selectedBlockPush(pushQuery.data ?? [], usePush && !isPeaking && !isFixed && !isTimeLimited && !template?.skipVolumeFloors), [pushQuery.data, usePush, isPeaking, isFixed, isTimeLimited, template]);
  useEffect(() => { if (daysPerWeek < 4) setOverload((o) => (o.benchConsolidation ? { ...o, benchConsolidation: false } : o)); }, [daysPerWeek]);
  const [setProtocols, setSetProtocols] = useState<SetProtocolOptions>(DEFAULT_SET_PROTOCOLS);
  const [heavySingles, setHeavySingles] = useState<GeneratorSettings["heavySingles"]>({ enabled: false, rpe: 8, weeks: [2, 3] });
  const [volumeDeltas, setVolumeDeltas] = useState({ squat: 0, bench: 0, deadlift: 0 });
  const [extraSets,setExtraSets]=useState({squat:false,bench:false,deadlift:false});
  const [roundingKg,setRoundingKg]=useState<2.5|1.25|1>(2.5);
  const [builders, setBuilders] = useState<BuilderChoices>({});
  const [ladder, setLadder] = useState<LadderChoices>({});
  const [ladderOverrides, setLadderOverrides] = useState<LadderOverrides>({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const preferencesQuery = useQuery({
    queryKey: ["generator-preferences", athleteId], enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("athlete_generator_preferences").select("settings").eq("athlete_id", athleteId).maybeSingle();
      if (error) throw error;
      return data ? generatorSettingsSchema.parse(data.settings) : null;
    },
  });
  useEffect(() => {
    if (settingsLoaded || !preferencesQuery.isSuccess) return;
    const saved = preferencesQuery.data;
    if (saved) { setUsePush(saved.usePush); setTuning(saved.tuning); setSetProtocols(saved.setProtocols); if (saved.overload) setOverload(saved.overload); setVolumeDeltas(saved.volumeDeltas); setHeavySingles(saved.heavySingles); setPeakOptions(saved.peak); setExtraSets(saved.extraSets);setRoundingKg(saved.roundingKg); setBuilders(saved.builders ?? {}); setLadder(saved.ladder ?? {}); }
    setSettingsLoaded(true);
  }, [preferencesQuery.isSuccess, preferencesQuery.data, settingsLoaded]);
  const settings: GeneratorSettings = { usePush, tuning, overload, setProtocols, volumeDeltas, heavySingles, peak: peakOptions,extraSets,roundingKg, builders, ladder };
  const savePreferences = useMutation({
    mutationFn: async () => {
      const parsed = generatorSettingsSchema.parse(settings);
      const { error } = await supabase.from("athlete_generator_preferences").upsert({ athlete_id: athleteId, settings: parsed as unknown as NonNullable<Json>, updated_by: coachId, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["generator-preferences", athleteId] }); toast.success("Coachvalen är sparade för nästa block"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const blockEvals = useMemo(() => {
    const h = historyQuery.data;
    if (!h) return [];
    const bl = Object.fromEntries(h.baselines.map((b) => [b.exercise, Number(b.one_rm_kg)]));
    return evaluateBlock(h.logs, bl, volumeProfileQuery.data?.tolerance ?? "normal", h.today);
  }, [historyQuery.data, volumeProfileQuery.data]);
  const blockResult = useMemo(
    () => {
      // Coach intensity tuning is already baked into target_rpe by
      // applyAdjustments — the wave applies its RPE as a relative offset, so
      // no extra intensityOffset is passed here.
      // Fixed weeks (start week) keep their RPE 10 triples exactly as written.
      if (isFixed) return { weeks: finalWeeks, warnings: [] as string[] };
      const weeks = applyDeadliftStyle(isPeaking || isTimeLimited ? finalWeeks : applyWeakPoints(applyOverload(finalWeeks, overload, 0, rampWeeks), weakIds), styleQuery.data);
      if (isPeaking) return { weeks: applyVolumeGuards(weeks, volumeProfile), warnings: d0Plan?.warnings ?? [] };
      if (template?.sessionSetBudget) return {
        weeks: applyVolumeGuards(applySetProtocols(applySessionSetBudget(weeks, baseWeeks, template.sessionSetBudget), setProtocols), volumeProfile, { skipFloors: true }),
        warnings: [] as string[],
      };
      // Runner strength keeps its fixed dose: no data-driven extra sets.
      // Suggestions are displayed, but only coach-approved deltas alter the plan.
      // Byggövning: same step as weak points, only for full templates (never runner/short/start/peak).
      const pushLifts = new Set<BuilderLift>(blockPush.map((c) => (c.lift === "sumo" || c.lift === "conventional" ? "deadlift" : c.lift) as BuilderLift));
      const floor = Object.fromEntries((["squat", "bench", "deadlift"] as const).map((l) => [l, Math.round(6 * Math.min(1, volumeFactorForCategory(l === "squat" ? "squat" : l === "bench" ? "horizontal-press" : "hinge", volumeProfile)))]));
      // Procenttrappa (steg 9): coach-chosen per lift, never together with push on the same lift.
      const laddered = template?.skipVolumeFloors ? weeks : applyPercentLadder(weeks, Object.fromEntries(Object.entries(ladder).filter(([l]) => !pushLifts.has(l as BuilderLift))), { overrides: ladderOverrides, topSetScale: tuning.volume * tuning.mainLifts });
      const built = template?.skipVolumeFloors ? { weeks, warnings: [] as string[] } : applyBuilders(laddered, builders, { pushLifts, floor, protect: getWeakPoints(weakIds).flatMap((w) => [w.variation.exercise, w.accessory.exercise]) });
      let adapted = { weeks: built.weeks, warnings: [...built.warnings] };
      if (!template?.skipVolumeFloors) {
        for (let step = 0; step < 6; step++) {
          const evals = blockEvals.map((ev) => ({ ...ev, delta: (Math.abs(volumeDeltas[ev.lift]) > step ? Math.sign(volumeDeltas[ev.lift]) : 0) as -1 | 0 | 1 }));
          const next = applyBlockVolume(adapted.weeks, evals, volumeProfileQuery.data?.cap);
          adapted = { weeks: next.weeks, warnings: [...new Set([...adapted.warnings, ...next.warnings])] };
        }
      }
      const effProtocols = overload.waveLoading ? { ...setProtocols, squat: "keep" as const, bench: "keep" as const, deadlift: "keep" as const } : setProtocols;
      const guarded = applyVolumeGuards(adapted.weeks, volumeProfile);
      const changedByGuards = guarded.some((w, wi) => w.sessions.some((session, si) => session.exercises.some((e, ei) => e.target_sets !== adapted.weeks[wi]?.sessions[si]?.exercises[ei]?.target_sets)));
      return { weeks: applyVolumeGuards(applyCoachSingles(applySetProtocols(guarded, effProtocols), heavySingles, Boolean(template?.skipVolumeFloors)),volumeProfile), warnings: [...adapted.warnings, ...(changedByGuards ? guarded.flatMap((w,wi)=>w.sessions.flatMap((session,si)=>session.exercises.flatMap((e,ei)=>{const before=adapted.weeks[wi]?.sessions[si]?.exercises[ei]?.target_sets;return before!=null&&before!==e.target_sets?[`${e.exercise}: ${before} → ${e.target_sets} set (slutvakt: pass/vecka).`]:[]}))) : [])] };
    },
    [finalWeeks, overload, rampWeeks, tuning.intensity, isPeaking, isTimeLimited, isFixed, template, baseWeeks, weakIds, styleQuery.data, setProtocols, blockEvals, volumeDeltas, heavySingles, volumeProfileQuery.data, volumeProfile, peakOptions, openerSuggestions, builders, blockPush, ladder, ladderOverrides, tuning.volume, tuning.mainLifts],
  );
  const plannedWeeks = useMemo(() => {
    const pushed = isPeaking || isFixed || template?.skipVolumeFloors || isTimeLimited ? blockResult.weeks : applyPushProgression(blockResult.weeks, blockPush.filter((c) => !ladderBlocksPush(ladder, c.lift)), styleQuery.data, rampWeeks);
    // Fixed start week keeps its RPE 10 triples without weights; peaks keep their own loads.
    if (isFixed || isPeaking) return orderWeeks(pushed);
    const finished = finishLightWeeks(pushed, rampWeeks);
    // Suggested weights follow the coach's "working weights from 1RM" choice.
    if (!loadsOn) return orderWeeks(finished);
    const filled = fillSuggestedLoads(finished, historyQuery.data?.baselines ?? [], styleQuery.data ?? null);
    // Deliberate 1–2 %/week push on suggested weights; runner/short templates keep flat loads.
    return orderWeeks(template?.skipVolumeFloors || isTimeLimited ? filled : applyWeeklyLoadPush(filled, rampWeeks));
  }, [blockResult.weeks,blockPush,styleQuery.data,rampWeeks,loadsOn,isPeaking,isFixed,isTimeLimited,template,ladder,historyQuery.data]);

  const weeklySets = useMemo(() => {
    const m = templateWeeklySets(plannedWeeks);
    return Array.from(m.entries())
      .map(([cat, sets]) => ({ cat, sets: Math.round(sets) }))
      .filter((r) => r.sets > 0)
      .sort((a, b) => b.sets - a.sets);
  }, [plannedWeeks]);

  const warnings = useMemo(
    () => (isPeaking || isTimeLimited || isFixed ? [] : volumeWarnings(plannedWeeks, volumeProfile)),
    [plannedWeeks, volumeProfile, isPeaking, isTimeLimited, isFixed],
  );

  const mutation = useMutation({
    mutationFn: async () => {
      if (!template) throw new Error("Pick a template");
      if (!validPeakDate(effectiveStartDate)) throw new Error("Kontrollera startdatumet.");
      if (peakDateError) throw new Error(peakDateError);
      if (isPeaking && (peakOptions.singles === "unset" || (peakOptions.singles === "yes" && !peakOptions.weeks.some((w) => w < peakWeeks)))) throw new Error("Välj om atleten behöver singlar och minst en vecka om svaret är ja.");
      if (!settingsLoaded || preferencesQuery.isError) throw new Error("Coachvalen kunde inte laddas. Försök igen.");
      if (usePush && (pushQuery.isLoading || pushQuery.isError)) throw new Error("Viktprogressionen kunde inte laddas. Försök igen.");
      if (volumeProfileQuery.isLoading || volumeProfileQuery.isError || historyQuery.isLoading || historyQuery.isError) throw new Error("Athlete history or volume profile is not available yet. Try again.");
      const weeks = plannedWeeks.length > 0 ? plannedWeeks : baseWeeks;
      if (isVolumeBench && !vbSeen) throw new Error("Kryssa i \"Jag har sett mängden\" innan utkastet sparas.");
      if (!isPeaking && !isTimeLimited && !isFixed) {
        const { error: wpErr } = await supabase.from("athlete_weak_points").upsert(
          { athlete_id: athleteId, weak_points: weakIds, updated_at: new Date().toISOString() },
          { onConflict: "athlete_id" },
        );
        if (wpErr) throw wpErr;
      }


      // 1. Mesocycle
      const { data: meso, error: mesoErr } = await supabase
        .from("mesocycles")
        .insert({
          coach_id: coachId,
          athlete_id: athleteId,
          generator_version: "generator-push-1.0",
          rules_version: PUSH_RULES_VERSION,
          name: blockName ?? template.name,
          template_id: template.id,
          goal: blockFocus ? `${blockFocus === "volume" ? "Volymfokus" : blockFocus === "strength" ? "Styrkefokus" : "Tävlingsförberedelse"}. ${template.goal}` : template.goal,
          start_date: effectiveStartDate,
          total_weeks: weeks.length,
          days_per_week: daysPerWeek,
          notes: `${isPeaking ? `Toppningsperiod: ${peakStart} – ${peakEndDate}. Referens: ${peakSummary?.referenceLabel}; arbetsveckor ${peakSummary?.referenceWeeks?.join(", ") || "saknar underlag"}.\nÖppningsvikter (coachens preliminära val): ${openerSuggestions.map((s) => `${OPENER_LABELS[s.key]} ${chosenOpeners[s.key] ?? "saknar underlag"}${chosenOpeners[s.key] ? " kg" : ""}`).join(", ")}. Toppningssinglar: ${peakOptions.singles === "yes" ? `ja, RPE ${peakOptions.rpe}, veckor ${peakOptions.weeks.filter((w) => w < peakWeeks).join(", ")}` : "nej"}.\n` : ""}${blockNotes ? `${blockNotes}\n` : ""}Template: ${template.name} · Inspiration: ${template.inspiration}. All sessions editable.${
            activeAdjustments.length > 0
              ? ` Individualised from history: ${activeAdjustments.map((a) => a.title).join("; ")}.`
              : ""
          } Athlete volume profile: squat ×${volumeProfile.squat.toFixed(2)}, bench ×${volumeProfile.bench.toFixed(2)}, deadlift ×${volumeProfile.deadlift.toFixed(2)}.${
            tuningTouched
              ? ` Coach tuning: volume ×${tuning.volume.toFixed(2)}, main lifts ×${tuning.mainLifts.toFixed(2)}, accessories ×${tuning.accessory.toFixed(2)}, RPE ${tuning.intensity >= 0 ? "+" : ""}${tuning.intensity}.`
              : ""
          }${
            overloadTouched(overload)
              ? ` Overload: ${overloadSummary(overload).join("; ")}.`
              : ""
          }`,

        })
        .select("id")
        .single();
      if (mesoErr) throw mesoErr;

      // 2. Week plans
      const weekRows = weeks.map((w) => ({
        coach_id: coachId,
        athlete_id: athleteId,
        mesocycle_id: meso.id,
        week_index: w.week_index,
        week_start_date: isPeaking ? (d0Plan?.weekStarts[w.week_index - 1] ?? peakWeekStarts[w.week_index - 1]) : format(addDays(parseISO(effectiveStartDate), (w.week_index - 1) * 7), "yyyy-MM-dd"),
        status: "draft" as const,
        is_deload:w.kind==="deload",
        training_phase:isPeaking ? w.sessions[0]?.notes?.match(/Fas: ([^.]+)/)?.[1]??"peak" : w.kind,
        notes: w.notes ?? null,
      }));
      // Weeks may overlap with other plans/templates on the same dates — that's allowed.
      const { data: insertedWeeks, error: wErr } = await supabase
        .from("week_plans")
        .insert(weekRows)
        .select("id, week_index");
      if (wErr) throw wErr;


      const weekIdByIdx = new Map<number, string>();
      for (const r of insertedWeeks ?? []) {
        if (r.week_index != null) weekIdByIdx.set(r.week_index, r.id);
      }

      // 3. Sessions + exercises, per week. Templates already own day placement +
      // frequency shaping (see strengthTemplates.ts adaptSessions). Wipe any
      // pre-existing planned_sessions on these week_plans first so re-running
      // (or recovering from a partial failure) doesn't stack duplicates.
      const wpIds = Array.from(weekIdByIdx.values());
      if (wpIds.length > 0) {
        const { error: delErr } = await supabase
          .from("planned_sessions")
          .delete()
          .in("week_plan_id", wpIds);
        if (delErr) throw delErr;
      }

      for (const w of weeks) {
        const wpId = weekIdByIdx.get(w.week_index);
        if (!wpId) continue;

        const mapped = [...w.sessions]
          .sort((a, b) => a.day_of_week - b.day_of_week)
          .map((s) => ({
            day: s.day_of_week,
            title: s.title,
            notes: s.notes ?? null,
            exercises: s.exercises,
          }));


        for (const s of mapped) {
          const { data: ps, error: psErr } = await supabase
            .from("planned_sessions")
            .insert({
              week_plan_id: wpId,
              day_of_week: s.day,
              title: s.title,
              notes: s.notes,
              generator_version: "generator-push-1.0",
              rules_version: PUSH_RULES_VERSION,
            })
            .select("id")
            .single();
          if (psErr) throw psErr;

          const pctBaselines = Object.fromEntries((historyQuery.data?.baselines ?? []).map((b) => [b.exercise, Number(b.one_rm_kg)]));
          const exRows = s.exercises.map((source, idx) => { const e = source as PushExercise; return ({
            planned_session_id: ps.id,
            ...resolveVariantExercise(e.exercise, e.variation),
            target_sets: e.target_sets,
            target_reps: e.target_reps,
            // Percent rows: fixed % of baseline, rounded last to the coach's step; RPE/RIR stay empty.
            target_pct: e.target_pct ?? null,
            target_rpe: e.target_pct != null ? null : e.target_rpe ?? null,
            target_rir: e.target_pct != null ? null : e.target_rir ?? null,
            target_weight_kg: e.target_pct != null && e.push_main && e.target_weight_kg != null ? e.target_weight_kg : e.target_pct != null ? pctWeightKg(lookupBaseline(pctBaselines, e.exercise) ?? (() => { const l = metricLiftKey(e.exercise, e.variation); return l ? compBaseline(pctBaselines, l, e.exercise, e.variation) : null; })(), e.target_pct, roundingKg) : e.target_weight_kg == null ? null : e.push_lift ? e.target_weight_kg : Math.round(e.target_weight_kg / roundingKg) * roundingKg,
            push_lift: e.push_lift ?? null,
            push_main: e.push_main ?? false,
            push_load_pct: e.push_load_pct ?? null,
            plan_e1rm_used: e.plan_e1rm_used ?? null,
            push_block_start: e.plan_e1rm_used ?? null,
            generator_version: "generator-push-1.0",
            rules_version: e.rules_version ?? PUSH_RULES_VERSION,
            rpe_cap: e.rpe_cap ?? null,
            last_set_max_reps: e.last_set_max_reps ?? false,
            intensity_metric: e.intensity_metric,
            lengthened_partials: e.lengthened_partials ?? false,
            last_set_to_failure: e.last_set_to_failure ?? false,
            is_technique:e.variation==="Teknikpass – ej EAk",
            builder_lift: e.builder_lift ?? null,
            target_reps_max: e.target_reps_max ?? null,
            weight_step_kg: isCalgaryRules(e.rules_version) ? roundingKg : e.weight_step_kg ?? null,
            notes: e.notes ?? null,
            order_index: idx,
          }); });
          if (exRows.length > 0) {
            const { error: exErr } = await supabase.from("planned_exercises").insert(exRows);
            if (exErr) throw exErr;
          }
        }
      }

      if (isPeaking) {
        const {data: baselineHistory,error:historyError}=await supabase.from("baseline_history").select("exercise,one_rm_kg,recorded_at").eq("athlete_id",athleteId);
        const target=dMinus21(competitionDate);
        const frozen=target<=format(new Date(),"yyyy-MM-dd")&&!historyError?frozenPeakBaseline(competitionDate,Object.fromEntries((historyQuery.data?.baselines??[]).map(b=>[b.exercise,Number(b.one_rm_kg)])),baselineHistory??[]):null;
        const {error:trackingError}=await supabase.from("taper_followups").insert({mesocycle_id:meso.id,athlete_id:athleteId,competition_date:competitionDate,settings:{...taperSettings,heavyRpe:Math.min(8.5,peakOptions.rpe)} as unknown as NonNullable<Json>,openers:Object.fromEntries(Object.entries(chosenOpeners).filter(([,value])=>value!=null)) as NonNullable<Json>,flags:(d0Plan?.warnings??[]).map(message=>({id:crypto.randomUUID(),message,decision:"pending"})) as NonNullable<Json>,updated_by:coachId,...(frozen&&Object.keys(frozen).length?{frozen_at:target,frozen_baselines:frozen as NonNullable<Json>}:{})});
        if(trackingError)toast.error("Passen är skapade, men toppningsuppföljningen kunde inte sparas. Öppna Toppning och spara där.");
        qc.invalidateQueries({queryKey:["peaking-followup",athleteId]});
      }
      const { error: settingsError } = await supabase.from("athlete_generator_preferences").upsert({ athlete_id: athleteId, settings: generatorSettingsSchema.parse(settings) as unknown as NonNullable<Json>, updated_by: coachId, updated_at: new Date().toISOString() });
      if (settingsError) toast.error("Programmet skapades, men coachvalen kunde inte sparas för nästa block.");
      return meso.id;
    },
    onSuccess: (mesoId) => {
      toast.success(
        activeAdjustments.length > 0
          ? `${template?.name} generated — ${activeAdjustments.length} individual adjustment(s) applied`
          : `${template?.name} generated`,
      );
      qc.invalidateQueries({ queryKey: ["mesocycles", athleteId] });
      qc.invalidateQueries({ queryKey: ["generator-preferences", athleteId] });
      onCreated?.(mesoId);
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline">
            <Dumbbell className="mr-1 h-4 w-4" />
            Generate from template
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> Strength templates
          </DialogTitle>
          <DialogDescription>
            För {athleteName}. Mallarna styr ansträngningen med RPE och prioriterar tävlingslyften.
            Inga avlastningsveckor läggs in automatiskt. Allt går att redigera efter genereringen.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {STRENGTH_TEMPLATES.map((t) => (
              <Button
                key={t.id}
                type="button"
                variant="outline"
                aria-pressed={templateId === t.id}
                disabled={Boolean(blockName) && templateId !== t.id}
                onClick={() => setTemplateId(t.id)}
                className={cn(
                  "h-auto flex-col items-stretch whitespace-normal rounded-lg border p-3 text-left transition-colors hover:border-primary/50",
                  templateId === t.id
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{t.name}</div>
                  <Badge variant="outline" className="text-[10px]">
                    {t.daysPerWeek}d × {templateShape(t.buildWeeks(t.daysPerWeek)).workingWeeks}w
                  </Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{t.short}</div>
                <div className="mt-2 text-[11px] text-muted-foreground italic">
                  {t.inspiration}
                </div>
              </Button>
            ))}
          </div>

          {template && (
            <div className="rounded-md border bg-muted/30 p-3 text-xs">
              <div className="mb-1 font-medium text-foreground">Goal</div>
              <p className="text-muted-foreground">{template.goal}</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="tpl-start">Startdatum</Label>
              <Input
                id="tpl-start"
                disabled={Boolean(blockName)}
                type="date"
                value={effectiveStartDate}
                onChange={(e) => isPeaking ? setPeakStart(e.target.value) : setStartDate(e.target.value)}
              />
            </div>
            <div hidden={isVolumeBench}>
              <Label htmlFor="tpl-dpw">Training days / week</Label>
              <select
                id="tpl-dpw"
                disabled={Boolean(blockName)}
                value={daysPerWeek}
                onChange={(e) => setDaysPerWeek(Number(e.target.value))}
                className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {Array.from(
                  { length: (template?.maxDays ?? 6) - (template?.minDays ?? 3) + 1 },
                  (_, i) => (template?.minDays ?? 3) + i,
                ).map((n) => (
                  <option key={n} value={n}>
                    {n} days{template && n === template.daysPerWeek ? " (template default)" : ""}
                  </option>
                ))}
              </select>
              {template && !isPeaking && !isFixed && daysPerWeek < template.daysPerWeek && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Fewer days than the template — key work is folded into the remaining sessions
                  (volume +{Math.round((Math.min(1.25, 1 + 0.1 * (template.daysPerWeek - daysPerWeek)) - 1) * 100)}% per day).
                </p>
              )}
              {template && !isPeaking && !isFixed && daysPerWeek > template.daysPerWeek && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Extra days added as targeted hypertrophy / weak-point work; main-lift sets trimmed
                  ~{Math.round((1 - Math.max(0.8, 1 - 0.075 * (daysPerWeek - template.daysPerWeek))) * 100)}% to keep weekly load in range.
                </p>
              )}
            </div>
          </div>

          {isVolumeBench && (
            <div className="space-y-3 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Volymblock bänk skapas som fast dos</p>
              <p>21 pass utan avlastningsvecka. Inga volymgolv, volymvakter, push, svagpunkter, byggövningar, setprotokoll, tunga singlar eller historikförslag. Passen görs i ordning. Du kan redigera alla rader i utkastet efteråt.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="vb-schedule">Schema</Label>
                  <select id="vb-schedule" className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground" value={vbOptions.schedule} onChange={(e) => setVbOptions((o) => ({ ...o, schedule: e.target.value as VolumeBenchOptions["schedule"] }))}>
                    <option value="every-other-day">Varannan dag (6 veckor)</option>
                    <option value="three-per-week">3 dagar per vecka (7 veckor)</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="vb-dose">Setdos pass 1–10 (5–10 set × 10)</Label>
                  <Input id="vb-dose" className="mt-1" type="number" min={5} max={10} step={1} value={vbOptions.setDose} onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 5 && v <= 10) setVbOptions((o) => ({ ...o, setDose: v })); }} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-foreground"><Checkbox checked={vbOptions.rampIn} onCheckedChange={(v) => setVbOptions((o) => ({ ...o, rampIn: v === true }))} />Trappa in: pass 1 får 6 set, pass 2 får 8 set</label>
              <label className="flex items-center gap-2 text-foreground"><Checkbox checked={vbOptions.measureSingle} onCheckedChange={(v) => setVbOptions((o) => ({ ...o, measureSingle: v === true }))} />Mätsingel @ RPE 7 första passet varje vecka i del 1 (ger EAk ett mätset)</label>
              <label className="flex items-center gap-2 text-foreground"><Checkbox checked={vbOptions.maintenance} onCheckedChange={(v) => setVbOptions((o) => ({ ...o, maintenance: v === true }))} />Underhåll böj och mark: 3 × 3 @ RPE 7 en gång var per vecka, efter bänken</label>
              <BlockMetricsPanel
                athleteId={athleteId}
                athleteName={athleteName}
                weeks={baseWeeks}
                logs={historyQuery.data?.logs ?? []}
                baselines={historyQuery.data?.baselines ?? []}
                lightWeekStarts={historyQuery.data?.lightWeekStarts ?? []}
                today={today}
                checkHeavy={false}
                rampWeeks={0}
              />
              <label className="flex items-center gap-2 font-medium text-foreground"><Checkbox checked={vbSeen} onCheckedChange={(v) => setVbSeen(v === true)} aria-label="Jag har sett mängden" />Jag har sett mängden</label>
            </div>
          )}
          {isFixed && !isVolumeBench && (
            <div className="space-y-1 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Startveckan skapas exakt som mallen</p>
              <p>En vecka med en maximal trea på RPE 10 i knäböj, bänk och marklyft. Marken följer atletens stans. Viktprogression, svagpunkter, setprotokoll, tunga singlar, volymjusteringar och historikförslag används inte, så treorna ändras inte. Du kan redigera passen efteråt.</p>
            </div>
          )}
          {!isFixed && <>
          {template && !isPeaking && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="tpl-weeks">Arbetsveckor</Label>
                <select id="tpl-weeks" disabled={Boolean(blockName)} value={effWorking} onChange={(e) => setWorkingWeeks(Number(e.target.value))} className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
                  {Array.from({ length: MAX_WORKING_WEEKS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "vecka" : "veckor"}{n === defaultShape?.workingWeeks ? " (mallens)" : ""}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 pt-6 text-sm"><input type="checkbox" disabled={Boolean(blockName)} checked={effDeload} onChange={(e) => setWithDeload(e.target.checked)} />Avlastningsvecka sist (valfritt)</label>
              <p className="text-[11px] text-muted-foreground sm:col-span-2">Ingen avlastning läggs in automatiskt. Kryssa i rutan bara om du vill avsluta blocket med en lätt vecka.</p>
              {defaultShape && effWorking > defaultShape.workingWeeks && <p className="text-[11px] text-muted-foreground sm:col-span-2">{overload.waveLoading ? `Vågladdningen fördelas över ${effWorking} arbetsveckor, med tyngsta steget sist.` : `Set, reps och RPE stiger över alla ${effWorking} arbetsveckor, med mallens tyngsta vecka sist.`} Totalt {effWorking + (effDeload ? 1 : 0)} veckor.</p>}
            </div>
          )}

          {/* ---- peaking options ---- */}
          {!isPeaking && <SetProtocolPicker value={setProtocols} onChange={setSetProtocols} shortSessions={isTimeLimited} />}
          {isPeaking && (
            <div className="rounded-lg border bg-card">
              <div className="border-b px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-primary">
                Peaking options
              </div>
              <div className="space-y-3 p-3">
                <div><Label htmlFor="peak-end">Slutdatum</Label><Input id="peak-end" type="date" disabled={Boolean(blockName)} value={peakEndDate} onChange={(e) => setPeakEndDate(e.target.value)} /></div>
                <div><Label htmlFor="peak-meet">Tävlingsdatum</Label><Input id="peak-meet" type="date" disabled={Boolean(blockName)} value={competitionDate} onChange={(e) => { setCompetitionDate(e.target.value); if (validPeakDate(e.target.value)) setPeakEndDate(format(addDays(parseISO(e.target.value), -1), "yyyy-MM-dd")); }} /></div>
                {validPeakDate(competitionDate) && <p className="text-xs text-muted-foreground">Sista lätta pass före anpassning till träningsdagar: mark D−7, böj D−4, bänk D−3. Vila D−2 och D−1.</p>}
                {peakDateError && <p className="text-sm text-destructive">{peakDateError}</p>}
                <p className="text-sm">{peakDays || "–"} dagar · {peakWeeks} träningsperioder</p>
                <div>
                  <Label>Referensvolym</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(["work3", "recent", "median", "robust"] as PeakReference[]).map((r) => (
                      <Button key={r} type="button" size="sm" variant={peakReference === r ? "default" : "outline"} aria-pressed={peakReference === r} onClick={() => setPeakReference(r)}>{r === "work3" ? "3 arbetsveckor" : r === "recent" ? "6-veckorssnitt" : r === "median" ? "12-veckorsmedian" : "Högsta referensen"}</Button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{PEAK_REFERENCE_LABEL[peakReference]}. Loggade avlastningsveckor räknas inte som arbetsveckor. Framtida toppning använder senaste tillgängliga arbete; kontrollera underlaget igen när starten närmar sig.</p>
                </div>
                <fieldset className="space-y-3">
                  <legend className="text-sm font-medium">Behöver atleten tunga singlar under toppningen?</legend>
                  <div className="flex gap-2">
                    {(["yes", "no"] as const).map((choice) => <Button key={choice} type="button" variant={peakOptions.singles === choice ? "default" : "outline"} aria-pressed={peakOptions.singles === choice} onClick={() => setPeakOptions((p) => ({ ...p, singles: choice }))}>{choice === "yes" ? "Ja, tunga singlar" : "Nej, utan singlar"}</Button>)}
                  </div>
                  {peakOptions.singles === "unset" && <p className="text-xs text-muted-foreground">Coachen behöver välja ja eller nej före generering.</p>}
                  {peakOptions.singles === "yes" && <>
                    <div><Label htmlFor="peak-single-rpe">Sista tunga passets högsta RPE</Label><Input id="peak-single-rpe" type="number" min={7} max={8.5} step={.5} value={peakOptions.rpe} onChange={(e) => setPeakOptions((p) => ({ ...p, rpe: Math.round(Math.max(7, Math.min(8.5, Number(e.target.value) || 8)) * 2) / 2 }))} /></div>
                    <p className="text-xs text-muted-foreground">Singlar placeras på lyftets sista tunga pass och ersätter arbete. Aldrig över RPE 8,5.</p>
                  </>}
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="taper-days">Taper, dagar</Label><Input id="taper-days" type="number" min={7} max={14} value={taperSettings.taperDays} onChange={e=>setTaperSettings(s=>({...s,taperDays:Math.max(7,Math.min(14,Number(e.target.value)||9))}))}/></div><div><Label htmlFor="taper-cut">Volymsänkning, procent</Label><Input id="taper-cut" type="number" min={30} max={60} value={Math.round(taperSettings.volumeCut*100)} onChange={e=>setTaperSettings(s=>({...s,volumeCut:Math.max(30,Math.min(60,Number(e.target.value)||50))/100}))}/></div></div>
                <fieldset className="space-y-3 border-t border-border pt-3">
                  <legend className="text-sm font-medium">Preliminära öppningsvikter</legend>
                  <p className="text-xs text-muted-foreground">RTS-tabellens singel @ RPE 8 från medianen av upp till tre senaste mätset inom 42 dagar, avrundat nedåt till 2,5 kg. Ett beräknat förslag, inte ett officiellt RTS-recept eller en garanti.</p>
                  <div className="grid gap-3 sm:grid-cols-3">{openerSuggestions.map((s) => <div key={s.key}>
                    <Label htmlFor={`opener-${s.key}`}>{OPENER_LABELS[s.key]} (kg)</Label>
                    <Input id={`opener-${s.key}`} type="number" min={2.5} step={2.5} value={chosenOpeners[s.key] ?? ""} placeholder="Coachens vikt" onChange={(e) => setPeakOptions((p) => ({ ...p, openers: { ...p.openers, [s.key]: e.target.value === "" ? undefined : Math.max(2.5, Number(e.target.value) || 2.5) } }))} />
                    <p className="mt-1 text-xs text-muted-foreground">{s.kg ? `Förslag ${s.kg} kg · ${s.count} mätset · datum ${s.sources.map(source=>source.date).join(", ")}${s.count < 3 ? " · begränsat underlag" : ""}` : "Inget aktuellt mätset med RPE 7–10 och 1–5 reps. Ange vikten själv."}</p>
                  </div>)}</div>
                  <Button type="button" size="sm" variant="outline" onClick={() => setPeakOptions((p) => ({ ...p, openers: {} }))}>Återställ historikförslagen</Button>
                </fieldset>
              </div>
            </div>
          )}

          {!isPeaking && !isTimeLimited && !template?.skipVolumeFloors && <fieldset className="space-y-3 border-t border-border pt-3">
            <legend className="text-sm font-medium">Coachvalda tunga singlar</legend>
            <div className="flex items-center gap-2"><Checkbox id="heavy-singles" checked={heavySingles.enabled} onCheckedChange={(v) => setHeavySingles((s) => ({ ...s, enabled: v === true }))} /><Label htmlFor="heavy-singles">En singel per huvudlyft och vald vecka</Label></div>
            {heavySingles.enabled && <><div><Label htmlFor="heavy-single-rpe">Singelns RPE</Label><Input id="heavy-single-rpe" type="number" min={8} max={9.5} step={.5} value={heavySingles.rpe} onChange={(e) => setHeavySingles((s) => ({ ...s, rpe: Math.max(8, Math.min(9.5, Number(e.target.value) || 8)) }))} /></div><div className="flex flex-wrap gap-4">{[1,2,3].map((n) => <label key={n} className="flex items-center gap-2"><Checkbox checked={heavySingles.weeks.includes(n)} onCheckedChange={(v) => setHeavySingles((s) => ({ ...s, weeks: v === true ? [...s.weeks, n] : s.weeks.filter((w) => w !== n) }))} />Vecka {n}</label>)}</div></>}
          </fieldset>}
          {/* ---- overload pushing ---- */}
          {!isPeaking && !isFixed && !isTimeLimited && !template?.skipVolumeFloors && <div className="space-y-2 rounded-lg border border-border p-3" data-testid="generator-push-choice">
            <label className="flex items-center gap-2 text-sm font-medium"><Checkbox checked={usePush} onCheckedChange={v => setUsePush(v === true)} disabled={!settingsLoaded} />Använd push i detta block</label>
            <PushSettingsButton athleteId={athleteId} />
            {!usePush && <p className="text-sm font-medium">Vanlig RPE-stegring används i detta block. Huvudlyften kan nå RPE 8,5; push-valen nedan används inte.</p>}
            <p className="text-sm">{pushQuery.isLoading ? "Laddar sparade push-val…" : pushQuery.isError ? "Push-valen kunde inte laddas." : (pushQuery.data ?? []).some(c => c.enabled) ? `Sparade push-val: ${(pushQuery.data ?? []).filter(c => c.enabled).map(c => c.lift === "squat" ? "knäböj" : c.lift === "bench" ? "bänkpress" : c.lift === "sumo" ? "sumomarklyft" : "konventionellt marklyft").join(", ")}.` : "Push är av. Huvudlyften följer mallens vanliga progression."}</p>
            <p className="text-xs text-muted-foreground">Push håller sitt mål-RPE och höjer startvikten efter genomförda set. Kryssa i blockvalet för att använda de sparade lyftinställningarna i stället för mallens progression. Procenttrappa och push kan inte användas på samma lyft.</p>
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-2 text-left font-medium">Huvudlyftens planerade ansträngning</caption><thead><tr><th>Vecka</th><th>Böj</th><th>Bänk</th><th>Mark</th></tr></thead><tbody>{plannedWeeks.map(w => <tr key={w.week_index}><td className="py-1">{w.week_index}{w.kind === "deload" ? " · avlastning" : ""}</td>{(["squat","bench","deadlift"] as const).map(lift => {
              const row=w.sessions.flatMap(s=>s.exercises).find(e=>e.target_reps>1 && isCompLift(e.exercise,e.variation) && compLiftKey(e.exercise)===lift);
              return <td key={lift}>{row?.target_pct != null ? `${String(row.target_pct).replace(".",",")} %` : row?.target_rpe != null ? `RPE ${String(row.target_rpe).replace(".",",")}` : "—"}</td>;
            })}</tr>)}</tbody></table></div>
          </div>}
          {!isPeaking && !isTimeLimited && (
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-primary">
                Tillägg
              </div>
              {overloadTouched(overload) && (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline"
                  onClick={() => setOverload(DEFAULT_OVERLOAD)}
                >
                  Reset
                </button>
              )}
            </div>
            <div className="space-y-2 p-3">
              {(
                [
                  {
                    key: "overWarmSingles" as const,
                    title: "Tung singel (RPE 8)",
                    desc: "En ren singel på cirka 90–92 % före arbetsseten. Singeln blir dagens mätset för EAk.",
                  },
                  {
                    key: "waveLoading" as const,
                    title: "Vågladdning",
                    desc: "Vågen fördelas över blockets arbetsveckor, från 5/4 reps @ RPE 7 till 3/2 reps @ RPE 8,5. Sista veckan är tyngst. Vågen styr huvudlyften; valt setupplägg gäller då bara assistansen.",
                  },
                  {
                    key: "benchConsolidation" as const,
                    title: "Bänkkonsolidering",
                    desc: "Samlar bänken i ett tungt pausbänkpass, ett volympass och ett pass med smal grepp i stället för flera halvtunga. Visas vid 4 eller fler dagar.",
                  },
                ]
              ).filter((o) => o.key !== "benchConsolidation" || daysPerWeek >= 4).map((o) => {
                const on = overload[o.key];
                return (
                  <label
                    key={o.key}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-md border p-2 transition-colors",
                      on ? "border-primary/40 bg-primary/5" : "border-border",
                    )}
                  >
                    <Checkbox
                      checked={on}
                      onCheckedChange={(v) =>
                        setOverload((prev) => ({ ...prev, [o.key]: v === true }))
                      }
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{o.title}</div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{o.desc}</p>
                    </div>
                  </label>
                );
              })}

              <div className="rounded-md border p-2">
                <Label htmlFor="stance" className="text-sm font-medium">
                  Commit to one deadlift stance
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Trains one stance for the whole block; the second pull of the week becomes an RDL
                  or deficit builder instead of splitting main-stance adaptations.
                </p>
                <select
                  id="stance"
                  value={overload.deadliftStance}
                  onChange={(e) =>
                    setOverload((prev) => ({
                      ...prev,
                      deadliftStance: e.target.value as OverloadOptions["deadliftStance"],
                    }))
                  }
                  className="mt-2 flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="keep">Keep template (both stances / as written)</option>
                  <option value="conventional">Conventional only</option>
                  <option value="sumo">Sumo only</option>
                </select>
              </div>
            </div>
          </div>
          )}

          {!isPeaking && !isTimeLimited && (
            <div className="rounded-lg border bg-card">
              <div className="border-b px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-primary">
                {t("generate.weakPointsTitle")}
              </div>
              <div className="space-y-3 p-3">
                <p className="text-xs text-muted-foreground">
                  {t("generate.weakPointsDesc")}
                </p>
                {(["squat", "bench", "deadlift"] as const).map((lift) => (
                  <div key={lift}>
                    <div className="mb-1 text-xs font-medium capitalize">{lift}</div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {WEAK_POINTS.filter((w) => w.lift === lift).map((w) => {
                        const on = weakIds.includes(w.id);
                        return (
                          <label key={w.id} className={cn("flex cursor-pointer gap-2 rounded-md border p-2", on ? "border-primary/40 bg-primary/5" : "border-border")}>
                            <Checkbox checked={on} onCheckedChange={() => toggleWeak(w.id)} className="mt-0.5" aria-label={w.label} />
                            <div className="min-w-0">
                              <div className="text-sm">{w.label}</div>
                              <p className="text-[11px] text-muted-foreground">{w.variation.exercise} + {w.accessory.exercise}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isPeaking && !isTimeLimited && !isFixed && !template?.skipVolumeFloors && (
            <BuilderExercisesPanel coachId={coachId} value={builders} onChange={setBuilders} />
          )}

          {!isPeaking && !isTimeLimited && !isFixed && !template?.skipVolumeFloors && !template?.sessionSetBudget && (
            <div className="rounded-lg border bg-card">
              <div className="border-b px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-primary">Procenttrappa</div>
              <div className="space-y-3 p-3 text-sm">
                <p className="text-muted-foreground">Styr ett huvudlyft med procent i stället för RPE. Tyngsta dagen: upptrappning 50/60/67,5 % och toppset 70/75/80/85 % vecka för vecka. Övriga dagar 62,5 % 5 × 4. Avlastning 70 % med halva seten.</p>
                {(["squat", "bench", "deadlift"] as const).map((lift) => {
                  const pushOn = blockPush.some((c) => c.lift === lift || (lift === "deadlift" && (c.lift === "sumo" || c.lift === "conventional")));
                  const workingWeeks = finalWeeks.filter((w) => w.kind === "working");
                  return (
                    <div key={lift} className="space-y-2 border-t pt-2 first:border-t-0 first:pt-0">
                      <label className="flex items-center gap-2">
                        <Checkbox checked={!!ladder[lift] && !pushOn} disabled={pushOn} onCheckedChange={(v) => setLadder((c) => ({ ...c, [lift]: v === true }))} />
                        <span className="font-medium">{lift === "squat" ? "Knäböj" : lift === "bench" ? "Bänkpress" : "Marklyft"}</span>
                        {pushOn && <span className="text-xs text-muted-foreground">Push är på för lyftet. Stäng av push först.</span>}
                      </label>
                      {ladder[lift] && !pushOn && workingWeeks.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {workingWeeks.map((w, i) => (
                            <label key={w.week_index} className="flex items-center gap-1 text-xs">
                              V{w.week_index}
                              <Input className="h-8 w-20" type="number" step={2.5} min={50} max={95} aria-label={`Toppset vecka ${w.week_index}`}
                                value={ladderOverrides[lift]?.[w.week_index] ?? ladderWavePct(i + 1)}
                                onChange={(e) => { const v = Number(e.target.value); setLadderOverrides((o) => ({ ...o, [lift]: { ...(o[lift] ?? {}), [w.week_index]: Number.isFinite(v) && v >= 50 && v <= 95 ? v : ladderWavePct(i + 1) } })); }} />
                              %
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ---- what the peak is based on ---- */}
          {isPeaking && (
            <div className="rounded-lg border bg-card">
              <div className="border-b px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-primary">
                Volymunderlag och nedtrappning
              </div>
              <div className="space-y-1 p-3 text-xs text-muted-foreground">
                {historyQuery.isLoading && <p>Reading training history…</p>}
                {peakSummary?.thin && (
                  <p className="text-destructive">
                    Ofullständigt underlag: {peakSummary.referenceWeeks?.length ?? 0} arbetsveckor. Kontrollera volym och vikter före publicering.
                  </p>
                )}
                {peakSummary && peakingBasis(peakSummary).map((line) => <p key={line}>{line}</p>)}
                {blockResult.warnings.map(w=><p key={w} className="text-destructive">{w}</p>)}
                <div className="overflow-x-auto"><table className="w-full text-left"><caption className="text-left font-medium text-foreground">Planerade arbetsset per lyft</caption><thead><tr><th>Period</th><th>Böj</th><th>Bänk</th><th>Mark</th></tr></thead><tbody>{plannedWeeks.map((w, i) => <tr key={w.week_index}><td>{d0Plan?.weekStarts[i] ?? peakWeekStarts[i]}</td>{(["squat", "bench", "deadlift"] as const).map((key) => <td key={key}>{w.sessions.flatMap((session) => session.exercises).filter((e) => compLiftKey(e.exercise) === key).reduce((n, e) => n + e.target_sets, 0)}</td>)}</tr>)}</tbody></table></div>
                <p>Kurvan är ett coachförslag. Styrkeforskningen stödjer minskad volym, men inte dessa exakta veckoprocent. Set, reps och tonnage är inte samma volymmått.</p>
                <p><a className="text-primary underline" href="https://doi.org/10.1519/SSC.0000000000000125" target="_blank" rel="noreferrer">Pritchard m.fl. 2015: maximal styrka och toppning</a> · <a className="text-primary underline" href="https://pubmed.ncbi.nlm.nih.gov/34846328/" target="_blank" rel="noreferrer">Enkät om styrkelyftares toppning</a>. RTS-tabellen används för viktskattning, inte som forskningsstöd för kurvan.</p>
              </div>
            </div>
          )}

          {!isPeaking && !isTimeLimited && blockEvals.length > 0 && (() => {
            const rows = blockEvals.map((e) => { const ev = eakQuery.data?.get(e.lift); return { e, ev, advice: eakVolumeAdvice(e.delta, ev?.status) }; });
            const editable = !template?.skipVolumeFloors;
            const allApplied = rows.every((r) => volumeDeltas[r.e.lift] === r.advice.delta);
            const fmt = (d: number) => d > 0 ? `+${d}` : d < 0 ? `−${Math.abs(d)}` : "±0";
            return <div className="space-y-3 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-sm font-medium text-foreground">EAk och volym per lyft</p><p>Förslag från förra blocket och senaste EAk. Inget ändras förrän du väljer.</p></div>
                {editable && <Button type="button" size="sm" variant="outline" disabled={allApplied} onClick={() => setVolumeDeltas((prev) => ({ ...prev, ...Object.fromEntries(rows.map((r) => [r.e.lift, r.advice.delta])) }))}>Använd alla förslag</Button>}
              </div>
              {eakQuery.isError && <p role="alert" className="text-destructive">Kunde inte hämta EAk. Volymförslaget bygger bara på förra blocket.</p>}
              {rows.map(({ e, ev, advice }) => {
                const name = e.lift === "squat" ? "Knäböj" : e.lift === "bench" ? "Bänk" : "Mark";
                const st = eakStatus(ev?.status);
                const value = volumeDeltas[e.lift];
                return <div key={e.lift} className="space-y-1 border-t border-border pt-2 first:border-t-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${st.cls}`}>{ev ? st.label : "Ingen EAk än"}</span>
                    {ev?.eak_m != null && <span className="tabular-nums text-foreground">EAk {Number(ev.eak_m).toFixed(0)} %</span>}
                    {ev?.coach_decision === "pending" && <span>· obesvarat förslag under Analys</span>}
                  </div>
                  <p><b className="text-foreground">Förslag: {fmt(advice.delta)} set/vecka.</b> {advice.byEak ? st.text : e.reason}</p>
                  {editable && <div className="flex flex-wrap items-center gap-2">
                    <span>Ditt val:</span>
                    <Button type="button" size="sm" variant="outline" className="h-7 w-7 p-0" aria-label={`Ett set mindre ${name}`} disabled={value <= -6} onClick={() => setVolumeDeltas((prev) => ({ ...prev, [e.lift]: Math.max(-6, prev[e.lift] - 1) }))}>−</Button>
                    <span className="min-w-12 text-center font-medium tabular-nums text-foreground" aria-live="polite" id={`delta-${e.lift}`}>{fmt(value)} set</span>
                    <Button type="button" size="sm" variant="outline" className="h-7 w-7 p-0" aria-label={`Ett set mer ${name}`} disabled={value >= 6} onClick={() => setVolumeDeltas((prev) => ({ ...prev, [e.lift]: Math.min(6, prev[e.lift] + 1) }))}>+</Button>
                    {value !== advice.delta && <Button type="button" size="sm" variant="ghost" className="h-7" onClick={() => setVolumeDeltas((prev) => ({ ...prev, [e.lift]: advice.delta }))}>Använd förslaget</Button>}
                  </div>}
                </div>;
              })}
              {blockResult.warnings.map((w) => <p key={w} className="text-destructive">{w}</p>)}
            </div>;
          })()}
          {!isPeaking && !isTimeLimited && !template?.skipVolumeFloors && blockEvals.length === 0 && <div className="space-y-2 border-t border-border pt-3">
            <h3 className="text-sm font-medium">Godkänd setjustering per vecka</h3>
            <div className="grid grid-cols-3 gap-2">{(["squat", "bench", "deadlift"] as const).map((lift) => <div key={lift}><Label htmlFor={`delta-${lift}`}>{lift === "squat" ? "Knäböj" : lift === "bench" ? "Bänk" : "Mark"}</Label><Input id={`delta-${lift}`} type="number" min={-6} max={6} step={1} value={volumeDeltas[lift]} onChange={(e) => setVolumeDeltas((prev) => ({ ...prev, [lift]: Math.max(-6, Math.min(6, Math.trunc(Number(e.target.value)))) }))} /></div>)}</div>
            {blockResult.warnings.map((w) => <p key={w} className="text-xs text-destructive">{w}</p>)}
          </div>}
          <div className="space-y-3 border-t border-border pt-3">
            <h3 className="text-sm font-medium">Tillåt extra set efter dagens ordination</h3>
            <div className="flex flex-wrap gap-4">{(["squat","bench","deadlift"] as const).map(lift=><label key={lift} className="flex items-center gap-2 text-sm"><Checkbox checked={extraSets[lift]} onCheckedChange={checked=>setExtraSets(prev=>({...prev,[lift]:checked===true}))}/>{OPENER_LABELS[lift]}</label>)}</div>
            <Label>Viktsteg i träning</Label><div className="flex gap-2">{([2.5,1.25,1] as const).map(step=><Button key={step} variant={roundingKg===step?"default":"outline"} size="sm" onClick={()=>setRoundingKg(step)}>{step.toString().replace(".",",")} kg</Button>)}</div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3"><span className="text-xs text-muted-foreground">{preferencesQuery.isError ? "Kunde inte hämta sparade coachval." : preferencesQuery.data ? "Sparade coachval från tidigare block" : "Inga tidigare coachval sparade"}</span><Button variant="outline" size="sm" disabled={!settingsLoaded || savePreferences.isPending || preferencesQuery.isError} onClick={() => savePreferences.mutate()}>{savePreferences.isPending ? "Sparar…" : "Spara coachval"}</Button></div>
          {/* ---- coach tuning sliders ---- */}
          {isTimeLimited && <p className="text-xs text-muted-foreground">För att hålla passen korta används högst mallens 12 arbetsset och fem övningar per pass. Volymval kan minska antalet set, men inte lägga till fler. Annat setupplägg eller längre vila kan förlänga passet.</p>}
          <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
            Athlete volume baseline: squat {Math.round(volumeProfile.squat * 100)}%, bench {Math.round(volumeProfile.bench * 100)}%, deadlift {Math.round(volumeProfile.deadlift * 100)}%. Set this on the athlete's Baselines page; the preview below includes it.
          </div>
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-primary">
                Coach tuning
              </div>
              {tuningTouched && (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline"
                  onClick={() => setTuning(DEFAULT_TUNING)}
                >
                  Reset
                </button>
              )}
            </div>
            <div className="space-y-3 p-3">
              {(
                [
                  {
                    key: "volume" as const,
                    label: "Total volume",
                    value: tuning.volume,
                    min: 0.7,
                    max: 1.3,
                    step: 0.05,
                    fmt: (v: number) => `${v >= 1 ? "+" : "−"}${Math.round(Math.abs(v - 1) * 100)}%`,
                  },
                  {
                    key: "mainLifts" as const,
                    label: "Main lifts (SBD)",
                    value: tuning.mainLifts,
                    min: 0.7,
                    max: 1.3,
                    step: 0.05,
                    fmt: (v: number) => `${v >= 1 ? "+" : "−"}${Math.round(Math.abs(v - 1) * 100)}%`,
                  },
                  {
                    key: "accessory" as const,
                    label: "Accessories",
                    value: tuning.accessory,
                    min: 0.5,
                    max: 1.5,
                    step: 0.05,
                    fmt: (v: number) => `${v >= 1 ? "+" : "−"}${Math.round(Math.abs(v - 1) * 100)}%`,
                  },
                  {
                    key: "intensity" as const,
                    label: "Intensity (RPE)",
                    value: tuning.intensity,
                    min: -1.5,
                    max: 1.5,
                    step: 0.5,
                    fmt: (v: number) => (v === 0 ? "as written" : `${v > 0 ? "+" : ""}${v} RPE`),
                  },
                ]
              ).map((s) => (
                <div key={s.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{s.label}</span>
                    <span className="font-mono tabular-nums">{s.fmt(s.value)}</span>
                  </div>
                  <Slider
                    value={[s.value]}
                    min={s.min}
                    max={s.max}
                    step={s.step}
                    onValueChange={([v]) => setTune(s.key, v)}
                  />
                </div>
              ))}

              {weeklySets.length > 0 && (
                <div className="rounded-md border bg-muted/30 p-2">
                  <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Weekly sets (working weeks)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {weeklySets.map((r) => (
                      <Badge key={r.cat} variant="outline" className="font-mono text-[10px]">
                        {categoryLabel(r.cat)} {r.sets}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {warnings.map((w) => (
                <p
                  key={`${w.category}-${w.level}`}
                  className={cn(
                    "text-[11px]",
                    w.level === "above-mrv" ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {w.message}
                </p>
              ))}
            </div>
          </div>

          {/* ---- individualisation preview ---- */}
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <div className="font-mono text-[11px] uppercase tracking-wider text-primary">
                Individualisation
              </div>
              {historyQuery.isLoading && (
                <span className="text-xs text-muted-foreground">Reading history…</span>
              )}
            </div>
            <div className="max-h-60 space-y-2 overflow-y-auto p-3">
              {suggestion == null && !historyQuery.isLoading && (
                <p className="text-xs text-muted-foreground">Pick a template to see suggestions.</p>
              )}
              {suggestion && suggestion.insufficientData && (
                <p className="text-xs text-muted-foreground">
                  Not enough recent history for {athleteName} — generating the plain template.
                </p>
              )}
              {suggestion && !suggestion.insufficientData && visibleAdjustments.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  History looks on track — the template fits as-is.
                </p>
              )}
              {visibleAdjustments.map((a) => {
                const on = a.defaultOn && !offIds.has(a.id);
                return (
                  <label
                    key={a.id}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-md border p-2 transition-colors",
                      on ? "border-primary/40 bg-primary/5" : "border-border opacity-60",
                    )}
                  >
                    <Checkbox checked={on} onCheckedChange={() => toggle(a.id)} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{a.title}</span>
                        <Badge
                          variant={a.severity === "warn" ? "destructive" : "outline"}
                          className="font-mono text-[10px]"
                        >
                          {a.effect}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{a.reason}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
          <BlockMetricsPanel
            athleteId={athleteId}
            athleteName={athleteName}
            weeks={plannedWeeks}
            logs={historyQuery.data?.logs ?? []}
            baselines={historyQuery.data?.baselines ?? []}
            lightWeekStarts={historyQuery.data?.lightWeekStarts ?? []}
            today={today}
            checkHeavy={!isPeaking && !isTimeLimited && !template?.skipVolumeFloors}
            rampWeeks={Math.max(0, ...activeAdjustments.filter((a) => a.kind === "ramp-in").map((a) => a.rampWeeks ?? 0))}
          />
          </>}

        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={!template || Boolean(peakDateError) || !validPeakDate(effectiveStartDate) || (isPeaking && (peakOptions.singles === "unset" || (peakOptions.singles === "yes" && !peakOptions.weeks.some((w) => w < peakWeeks)))) || !settingsLoaded || preferencesQuery.isError || mutation.isPending || volumeProfileQuery.isLoading || volumeProfileQuery.isError || historyQuery.isLoading || historyQuery.isError}
          >
            {mutation.isPending ? "Generating…" : "Generate mesocycle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
