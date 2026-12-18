import { loggedRpeText } from "@/lib/percentRows";
import { WarmupLoadsCard } from "@/components/WarmupLoadsCard";
import { PushSettingsButton } from "@/components/PushProgressionCard";
import { BaselineMaxProposals } from "@/components/BaselineMaxProposals";
import { EakStrategyCard } from "@/components/EakStrategyCard";
import { fetchPlannedLightDates } from "@/lib/plannedLightDays";
import { RoutineScore } from "@/components/RoutinePlayer";
import { createFileRoute, Link, Outlet, useParams, useChildMatches } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Save, TrendingDown, TrendingUp, Plus, Settings, Calendar, BarChart3, History, Activity, Trash2, Pencil } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { LineChart, Line, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  processLogs,
  readinessClasses,
  readinessLabel,
  volumeQualityClasses,
  volumeQualityLabel,
} from "@/lib/eakoefficient";
import { cn } from "@/lib/utils";
import { EnduranceSummaryCard } from "@/components/EnduranceSummary";
import { RpePaceEstimateCard } from "@/components/RpePaceEstimateCard";
import { StrengthVolumeProfileCard } from "@/components/StrengthVolumeProfileCard";
import { MesocycleProgressCard } from "@/components/MesocycleProgressCard";
import { PlanOverlapAlert } from "@/components/PlanOverlapAlert";
import { BlockReviewCard } from "@/components/BlockReviewCard";
import { E1rmPrCard, RpePaceTrendCard } from "@/components/StrengthTrendCards";


export const Route = createFileRoute("/coach/athletes/$athleteId")({
  head: () => ({
    meta: [
      { title: "Athlete dashboard — SETPOINT Coach" },
      { name: "description", content: "EAkoefficient analytics and programming for one athlete." },
      { property: "og:title", content: "Athlete dashboard — SETPOINT Coach" },
      { property: "og:description", content: "EAkoefficient analytics and programming for one athlete." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AthleteDetailPage,
});

function AthleteDetailPage() {
  const { athleteId } = useParams({ from: "/coach/athletes/$athleteId" });
  const childMatches = useChildMatches();
  const hasChild = childMatches.length > 0;
  const profileQuery = useQuery({
    queryKey: ["athlete-profile", athleteId],
    queryFn: async () => {
      // Defense in depth: confirm this athlete is linked to the current coach
      // before exposing their profile in the UI.
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      const isAdmin = (roleRows ?? []).some((r) => r.role === "admin");
      if (!isAdmin) {
        const { data: link, error: linkErr } = await supabase
          .from("coach_athletes")
          .select("id")
          .eq("coach_id", user.id)
          .eq("athlete_id", athleteId)
          .maybeSingle();
        if (linkErr) throw linkErr;
        if (!link) throw new Error("This athlete is not linked to your account");
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, weight_class")
        .eq("id", athleteId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (hasChild) return <Outlet />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/coach">
              <ArrowLeft className="mr-1 h-4 w-4" /> Roster
            </Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">
            {profileQuery.data?.full_name ?? "Athlete"}
          </h1>
          {profileQuery.data?.weight_class && (
            <p className="text-sm text-muted-foreground">
              Weight class: {profileQuery.data.weight_class}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link
              to="/coach/athletes/$athleteId/stats"
              params={{ athleteId }}
            >
              <TrendingUp className="mr-1 h-4 w-4" /> Stats
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              to="/coach/athletes/$athleteId/analytics"
              params={{ athleteId }}
            >
              <BarChart3 className="mr-1 h-4 w-4" /> Analytics
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              to="/coach/athletes/$athleteId/endurance"
              params={{ athleteId }}
            >
              <Activity className="mr-1 h-4 w-4" /> Endurance
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              to="/coach/athletes/$athleteId/calendar"
              params={{ athleteId }}
            >
              <Calendar className="mr-1 h-4 w-4" /> Calendar
            </Link>
          </Button>
          <Button asChild variant="outline"><Link to="/coach/athletes/$athleteId/peaking" params={{athleteId}}>Toppning</Link></Button>
          <Button asChild>
            <Link
              to="/coach/athletes/$athleteId/cycles"
              params={{ athleteId }}
            >
              <Calendar className="mr-1 h-4 w-4" /> Training program
            </Link>
          </Button>
          <div className="flex items-center rounded-md border border-border px-3 py-1.5" title="Morgonflow/uppvärmning: genomförda och överhoppade">
            <RoutineScore athleteId={athleteId} />
          </div>
        </div>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dashboard">EAkoefficient log</TabsTrigger>
          <TabsTrigger value="baselines">
            <Settings className="mr-1 h-3.5 w-3.5" /> Baselines
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="space-y-4">
          <PlanOverlapAlert athleteId={athleteId} />
          <BlockReviewCard athleteId={athleteId} compact />
          <MesocycleProgressCard athleteId={athleteId} />
          <EnduranceSummaryCard athleteId={athleteId} />
          <div className="grid gap-4 md:grid-cols-2">
            <E1rmPrCard athleteId={athleteId} />
            <RpePaceTrendCard athleteId={athleteId} />
          </div>
          <RpePaceEstimateCard athleteId={athleteId} />
          <DashboardTable athleteId={athleteId} />
        </TabsContent>

        <TabsContent value="baselines">
          <div className="mb-6 space-y-2"><PushSettingsButton athleteId={athleteId} /><p className="text-sm text-muted-foreground">Valfri viktprogression per lyft. Öppna för att se inställningar och hur push skiljer sig från vanlig programmering.</p></div>
          <div className="mb-4"><StrengthVolumeProfileCard athleteId={athleteId} /></div>
          <div className="mb-4"><WarmupLoadsCard athleteId={athleteId} /></div>
          <div className="mb-4"><EakStrategyCard athleteId={athleteId} /></div>
          <BaselineMaxProposals athleteId={athleteId} />
          <BaselinesEditor athleteId={athleteId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DashboardTable({ athleteId }: { athleteId: string }) {
  const [exerciseFilter, setExerciseFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const logsQuery = useQuery({
    queryKey: ["athlete-logs", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_logs")
        .select("id, date, exercise, variation, set_number, reps, weight_kg, rpe, edited_by_athlete_at, original_reps, original_rpe, created_at, is_warmup_reference, is_technique")
        .eq("athlete_id", athleteId)
        .order("date", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const lightDatesQuery = useQuery({
    queryKey: ["planned-light-dates", athleteId],
    queryFn: () => fetchPlannedLightDates(athleteId),
  });
  const baselinesQuery = useQuery({
    queryKey: ["athlete-baselines", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("baselines")
        .select("exercise, one_rm_kg")
        .eq("athlete_id", athleteId);
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const b of data ?? []) map[b.exercise] = Number(b.one_rm_kg);
      return map;
    },
  });

  const qc = useQueryClient();
  const deleteSet = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("training_logs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Set deleted");
      qc.invalidateQueries({ queryKey: ["athlete-logs", athleteId] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete set"),
  });

  // Coach-side set editor
  const [editingSet, setEditingSet] = useState<null | {
    id: string;
    exercise: string;
    variation: string | null;
    reps: number;
    weight_kg: number;
    rpe: number;
  }>(null);

  // Distinct exercise names the coach can pick from (from exercises library +
  // baselines + already-logged names) — lets coach swap freestyle entries
  // onto a canonical exercise.
  const exerciseOptionsQuery = useQuery({
    queryKey: ["exercise-options-for-edit", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises")
        .select("name")
        .order("name", { ascending: true });
      if (error) throw error;
      return Array.from(new Set((data ?? []).map((e) => e.name))).sort();
    },
  });

  const updateSet = useMutation({
    mutationFn: async (payload: {
      id: string;
      exercise: string;
      variation: string | null;
      reps: number;
      weight_kg: number;
      rpe: number;
    }) => {
      const { error } = await supabase
        .from("training_logs")
        .update({
          exercise: payload.exercise,
          variation: payload.variation,
          reps: payload.reps,
          weight_kg: payload.weight_kg,
          rpe: payload.rpe > 0 ? payload.rpe : null,
        })
        .eq("id", payload.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Set updated");
      setEditingSet(null);
      qc.invalidateQueries({ queryKey: ["athlete-logs", athleteId] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to update set"),
  });

  const processed = useMemo(() => {
    const logs = logsQuery.data ?? [];
    const baselines = baselinesQuery.data ?? {};
    return processLogs(
      logs.map((l) => ({
        id: l.id,
        date: l.date,
        exercise: l.exercise,
        variation: l.variation,
        set_number: l.set_number,
        created_at: l.created_at,
        is_warmup_reference: l.is_warmup_reference,
        is_technique: l.is_technique,
        reps: l.reps,
        weight_kg: Number(l.weight_kg),
        rpe: Number(l.rpe),
      })),
      baselines,
      lightDatesQuery.data,
    );
  }, [logsQuery.data, baselinesQuery.data, lightDatesQuery.data]);

  const editsById = useMemo(() => {
    const map = new Map<string, { editedAt: string | null; origReps: number | null; origRpe: number | null }>();
    for (const l of logsQuery.data ?? []) {
      map.set(l.id, {
        editedAt: l.edited_by_athlete_at,
        origReps: l.original_reps,
        origRpe: l.original_rpe != null ? Number(l.original_rpe) : null,
      });
    }
    return map;
  }, [logsQuery.data]);

  const exercises = useMemo(
    () => Array.from(new Set(processed.map((p) => p.source.exercise))).sort(),
    [processed],
  );

  const filtered = useMemo(
    () =>
      processed.filter(
        (p) =>
          (exerciseFilter === "all" || p.source.exercise === exerciseFilter) &&
          (statusFilter === "all" || p.status === statusFilter),
      ),
    [processed, exerciseFilter, statusFilter],
  );

  const [windowKey, setWindowKey] = useState<"7d" | "30d" | "3m">("30d");
  const windowDays = windowKey === "7d" ? 7 : windowKey === "30d" ? 30 : 90;

  const summary = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - windowDays);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    const inWindow = processed.filter((p) => p.source.date >= cutoffIso);
    const withEak = inWindow.filter((p) => p.eaKoefficient > 0);
    const avg =
      withEak.length > 0
        ? withEak.reduce((a, p) => a + p.eaKoefficient, 0) / withEak.length
        : 0;
    const peak = withEak.reduce((a, p) => Math.max(a, p.eaKoefficient), 0);
    const sessions = new Set(inWindow.map((p) => p.source.date)).size;
    const counts: Record<string, number> = {
      peaking: 0,
      adapting: 0,
      undertrained: 0,
      exhausted: 0,
    };
    for (const p of withEak) {
      if (counts[p.status] != null) counts[p.status] += 1;
    }
    const fatigueLimit = inWindow.filter((p) => p.volume === "fatigue_limit").length;
    return { sessions, totalSets: inWindow.length, avg, peak, counts, withEakCount: withEak.length, fatigueLimit };
  }, [processed, windowDays]);

  const windowLabel = windowKey === "7d" ? "Last 7 days" : windowKey === "30d" ? "Last 30 days" : "Last 3 months";

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const p of filtered) {
      const arr = map.get(p.source.date) ?? [];
      arr.push(p);
      map.set(p.source.date, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-muted-foreground">{windowLabel}</div>
        <Tabs value={windowKey} onValueChange={(v) => setWindowKey(v as "7d" | "30d" | "3m")}>
          <TabsList className="h-8">
            <TabsTrigger value="7d" className="text-xs px-2.5">7 days</TabsTrigger>
            <TabsTrigger value="30d" className="text-xs px-2.5">30 days</TabsTrigger>
            <TabsTrigger value="3m" className="text-xs px-2.5">3 months</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Sessions</div>
            <div className="mt-1 text-2xl font-bold">{summary.sessions}</div>
            <div className="text-[11px] text-muted-foreground">{summary.totalSets} sets logged</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Avg EAkoeff</div>
            <div className="mt-1 text-2xl font-bold">
              {summary.avg > 0 ? `${summary.avg.toFixed(1)}%` : "—"}
            </div>
            <div className="text-[11px] text-muted-foreground">Across {summary.withEakCount} sets</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Peak EAkoeff</div>
            <div className="mt-1 text-2xl font-bold">
              {summary.peak > 0 ? `${summary.peak.toFixed(1)}%` : "—"}
            </div>
            <div className="text-[11px] text-muted-foreground">Best E1RM vs baseline</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Fatigue-limit sets</div>
            <div className="mt-1 text-2xl font-bold">{summary.fatigueLimit}</div>
            <div className="text-[11px] text-muted-foreground">≥5% E1RM drop</div>
          </CardContent>
        </Card>
      </div>

      {summary.withEakCount > 0 && (
        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Readiness distribution</span>
              <span className="text-muted-foreground">{summary.withEakCount} sets</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
              {(["peaking", "adapting", "undertrained", "exhausted"] as const).map((s) => {
                const pct = (summary.counts[s] / summary.withEakCount) * 100;
                if (pct === 0) return null;
                return (
                  <div
                    key={s}
                    style={{ width: `${pct}%` }}
                    className={cn("h-full", readinessClasses(s))}
                    title={`${readinessLabel(s)}: ${summary.counts[s]} (${pct.toFixed(0)}%)`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {(["peaking", "adapting", "undertrained", "exhausted"] as const).map((s) => (
                <span key={s} className="inline-flex items-center gap-1.5">
                  <span className={cn("h-2 w-2 rounded-full", readinessClasses(s))} />
                  <span className="text-muted-foreground">
                    {readinessLabel(s)} · {summary.counts[s]}
                  </span>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>EAkoefficient log</CardTitle>
            <CardDescription>
              EAk är mätsetets max mot baslinjen. Volymkvalitet jämför senare set med mätsetet: under 4 % tapp = bra, 4–under 5 % = godtagbart, minst 5 % = trötthetsgräns. Planerade lätta set är undantagna.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={exerciseFilter}
              onChange={(e) => setExerciseFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="all">All exercises</option>
              {exercises.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="peaking">Över baslinjen</option>
              <option value="adapting">Vid baslinjen</option>
              <option value="undertrained">Under baslinjen</option>
              <option value="exhausted">Långt under baslinjen</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="relative overflow-x-auto p-0">
          {logsQuery.isLoading && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</div>
          )}
          {!logsQuery.isLoading && grouped.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              {processed.length === 0 ? "No sets logged yet." : "No sets match your filters."}
            </div>
          )}
          {grouped.length > 0 && (
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="border-b border-border bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Exercise</th>
                  <th className="px-4 py-3">Set · Rep · Wt · RPE</th>
                  <th className="bg-readiness-tint/30 px-4 py-3">E1RM</th>
                  <th className="bg-readiness-tint/30 px-4 py-3">EAk %</th>
                  <th className="bg-readiness-tint/30 px-4 py-3">Status</th>
                  <th className="bg-volume-tint/30 px-4 py-3">Drop</th>
                  <th className="bg-volume-tint/30 px-4 py-3">Volume</th>
                  <th className="px-2 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {grouped.map(([date, rows]) => {
                  const withEak = rows.filter((r) => r.eaKoefficient > 0);
                  const dayAvg =
                    withEak.length > 0
                      ? withEak.reduce((a, r) => a + r.eaKoefficient, 0) / withEak.length
                      : 0;
                  return (
                    <React.Fragment key={date}>
                      <tr className="bg-muted/30">
                        <td colSpan={8} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <div className="flex items-center justify-between">
                            <span>{format(parseISO(date), "EEEE · MMM d, yyyy")}</span>
                            <span className="font-normal normal-case">
                              {rows.length} sets{dayAvg > 0 ? ` · avg ${dayAvg.toFixed(1)}%` : ""}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {rows.map((p) => {
                        const edit = editsById.get(p.source.id);
                        const wasEdited = !!edit?.editedAt;
                        const repsChanged = edit?.origReps != null && edit.origReps !== p.source.reps;
                        const rpeChanged = edit?.origRpe != null && edit.origRpe !== p.source.rpe;
                        return (
                        <tr
                          key={p.source.id}
                          className={cn(
                            "border-b border-border transition-colors hover:bg-muted/30",
                            wasEdited && "bg-amber-500/5",
                          )}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{p.source.exercise}</span>
                              {wasEdited && (
                                <span
                                  className="rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400"
                                  title={`Athlete edited ${format(parseISO(edit!.editedAt!), "MMM d, HH:mm")}`}
                                >
                                  Edited
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {p.source.variation ?? "—"}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              S:{p.source.set_number} ·{" "}
                              <span className="font-semibold">
                                <span className={cn(repsChanged && "text-amber-700 dark:text-amber-400")}>{p.source.reps}</span>
                                ×{p.source.weight_kg}kg
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              RPE <span className={cn(rpeChanged && "text-amber-700 dark:text-amber-400")}>{loggedRpeText(p.source.rpe)}</span>
                              {(repsChanged || rpeChanged) && (
                                <span className="ml-1 text-[10px]">
                                  (was{repsChanged ? ` ${edit!.origReps}r` : ""}
                                  {rpeChanged ? ` RPE${edit!.origRpe}` : ""})
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="bg-readiness-tint/20 px-4 py-3 font-bold">
                            {p.dailyE1RM > 0 ? `${p.dailyE1RM.toFixed(1)} kg` : "—"}
                          </td>
                          <td className="bg-readiness-tint/20 px-4 py-3">
                            <div className="font-bold">
                              {p.eaKoefficient > 0 ? `${p.eaKoefficient.toFixed(1)}%` : "—"}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              Base: {p.baseline1RM || "—"}
                            </div>
                          </td>
                          <td className="bg-readiness-tint/20 px-4 py-3">
                            {p.eaKoefficient > 0 ? (
                              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", readinessClasses(p.status))}>
                                {readinessLabel(p.status)}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="bg-volume-tint/20 px-4 py-3">
                            {p.source.set_number > 1 && p.set1E1RM > 0 ? (
                              <div className="flex items-center gap-1 font-semibold">
                                <TrendingDown
                                  className={cn(
                                    "h-3.5 w-3.5",
                                    p.dropPercent >= 5 ? "text-destructive" : "text-muted-foreground",
                                  )}
                                />
                                {p.dropPercent.toFixed(1)}%
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Set 1 ref</span>
                            )}
                          </td>
                          <td className="bg-volume-tint/20 px-4 py-3">
                            {p.source.set_number > 1 && p.set1E1RM > 0 ? (
                              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", volumeQualityClasses(p.volume))}>
                                {volumeQualityLabel(p.volume)}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                                onClick={() =>
                                  setEditingSet({
                                    id: p.source.id,
                                    exercise: p.source.exercise,
                                    variation: p.source.variation,
                                    reps: p.source.reps,
                                    weight_kg: p.source.weight_kg,
                                    rpe: p.source.rpe,
                                  })
                                }
                                aria-label="Edit set"
                                title="Edit set (e.g. fix exercise name)"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                disabled={deleteSet.isPending}
                                onClick={() => {
                                  if (
                                    confirm(
                                      `Delete this set?\n\n${p.source.exercise} · S${p.source.set_number} · ${p.source.reps}×${p.source.weight_kg}kg @ RPE ${loggedRpeText(p.source.rpe)}\n\nThis cannot be undone.`,
                                    )
                                  ) {
                                    deleteSet.mutate(p.source.id);
                                  }
                                }}
                                aria-label="Delete set"
                                title="Delete misslogged set"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <EditSetDialog
        editingSet={editingSet}
        onClose={() => setEditingSet(null)}
        onSave={(payload) => updateSet.mutate(payload)}
        isPending={updateSet.isPending}
        exerciseOptions={exerciseOptionsQuery.data ?? []}
      />
    </div>
  );
}

function EditSetDialog({
  editingSet,
  onClose,
  onSave,
  isPending,
  exerciseOptions,
}: {
  editingSet: null | {
    id: string;
    exercise: string;
    variation: string | null;
    reps: number;
    weight_kg: number;
    rpe: number;
  };
  onClose: () => void;
  onSave: (payload: {
    id: string;
    exercise: string;
    variation: string | null;
    reps: number;
    weight_kg: number;
    rpe: number;
  }) => void;
  isPending: boolean;
  exerciseOptions: string[];
}) {
  const { t } = useTranslation();
  const [exercise, setExercise] = useState("");
  const [variation, setVariation] = useState("");
  const [reps, setReps] = useState(0);
  const [weight, setWeight] = useState(0);
  const [rpe, setRpe] = useState(0);

  React.useEffect(() => {
    if (editingSet) {
      setExercise(editingSet.exercise);
      setVariation(editingSet.variation ?? "");
      setReps(editingSet.reps);
      setWeight(editingSet.weight_kg);
      setRpe(editingSet.rpe);
    }
  }, [editingSet]);

  if (!editingSet) return null;

  const datalistId = "exercise-options-datalist";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit logged set</DialogTitle>
          <DialogDescription>
            Fix mis-logged data — for example, swap a freestyle entry onto a
            canonical exercise.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="edit-exercise">Exercise</Label>
            <Input
              id="edit-exercise"
              list={datalistId}
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
              placeholder="e.g. Bench Press"
            />
            <datalist id={datalistId}>
              {exerciseOptions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <p className="text-[11px] text-muted-foreground">
              Pick from suggestions or type a custom name.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-variation">Variation</Label>
            <Input
              id="edit-variation"
              value={variation}
              onChange={(e) => setVariation(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-reps">Reps</Label>
              <Input
                id="edit-reps"
                type="number"
                min={1}
                max={50}
                value={reps}
                onChange={(e) => setReps(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-weight">Weight (kg)</Label>
              <Input
                id="edit-weight"
                type="number"
                min={0}
                max={1000}
                step="0.5"
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-rpe">RPE</Label>
              <Input
                id="edit-rpe"
                type="number"
                min={1}
                max={10}
                step="0.5"
                value={rpe > 0 ? rpe : ""}
                placeholder="–"
                onChange={(e) => setRpe(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            {t("actions.cancel")}
          </Button>
          <Button
            disabled={
              isPending ||
              !exercise.trim() ||
              reps < 1 ||
              reps > 50 ||
              (editingSet.rpe > 0 && rpe < 1) ||
              (rpe !== 0 && rpe < 1) ||
              rpe > 10 ||
              weight < 0
            }
            onClick={() =>
              onSave({
                id: editingSet.id,
                exercise: exercise.trim(),
                variation: variation.trim() ? variation.trim() : null,
                reps,
                weight_kg: weight,
                rpe,
              })
            }
          >
            {isPending ? "Saving…" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const baselineSchema = z.object({
  exercise: z
    .string()
    .trim()
    .min(1, "Exercise required")
    .max(100, "Exercise name too long"),
  one_rm_kg: z.number().min(0).max(1000),
});

function BaselinesEditor({ athleteId }: { athleteId: string }) {
  const queryClient = useQueryClient();
  const baselinesQuery = useQuery({
    queryKey: ["athlete-baselines-list", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("baselines")
        .select("id, exercise, one_rm_kg, updated_at")
        .eq("athlete_id", athleteId)
        .order("exercise", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const exercisesQuery = useQuery({
    queryKey: ["exercise-library-for-baselines"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercises")
        .select("id, name")
        .order("name", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async ({
      exercise,
      exerciseId,
      kg,
    }: {
      exercise: string;
      exerciseId?: string | null;
      kg: number;
    }) => {
      const parsed = baselineSchema.parse({ exercise, one_rm_kg: kg });
      const { error } = await supabase
        .from("baselines")
        .upsert(
          {
            athlete_id: athleteId,
            exercise: parsed.exercise,
            exercise_id: exerciseId,
            one_rm_kg: parsed.one_rm_kg,
          },
          { onConflict: "athlete_id,exercise" },
        );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Baseline saved");
      queryClient.invalidateQueries({ queryKey: ["athlete-baselines-list", athleteId] });
      queryClient.invalidateQueries({ queryKey: ["athlete-baselines", athleteId] });
      queryClient.invalidateQueries({ queryKey: ["baseline-history", athleteId] });
      // Coach baseline edits also move the push calculation max (database trigger).
      queryClient.invalidateQueries({ queryKey: ["push-state", athleteId] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("baselines").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Baseline removed");
      queryClient.invalidateQueries({ queryKey: ["athlete-baselines-list", athleteId] });
      queryClient.invalidateQueries({ queryKey: ["athlete-baselines", athleteId] });
    },
  });

  const existing = baselinesQuery.data ?? [];
  const existingExercises = new Set(existing.map((b) => b.exercise));
  const library = exercisesQuery.data ?? [];
  const selectable = library.filter((e) => !existingExercises.has(e.name));

  const [newExerciseId, setNewExerciseId] = useState<string>("");
  const [newKg, setNewKg] = useState<string>("100");

  return (
    <Card>
      <CardHeader>
        <CardTitle>1RM Baselines</CardTitle>
        <CardDescription>
          Update these whenever the athlete tests a new rested 1RM. Required for
          EAkoefficient % to compute.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {existing.map((b) => (
            <BaselineRow
              key={b.id}
              athleteId={athleteId}
              exercise={b.exercise}
              kg={Number(b.one_rm_kg)}
              updatedAt={b.updated_at}
              onSave={(kg) => upsertMutation.mutate({ exercise: b.exercise, kg })}
              onDelete={() => deleteMutation.mutate(b.id)}
            />
          ))}
          {existing.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No baselines yet — add the athlete's tested 1RMs below.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-dashed border-border p-3">
          <div className="mb-2 text-xs font-medium text-muted-foreground">
            Add baseline
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <Label htmlFor="new-ex">Exercise</Label>
              <Select value={newExerciseId} onValueChange={setNewExerciseId}>
                <SelectTrigger id="new-ex">
                  <SelectValue placeholder="Choose an exercise…" />
                </SelectTrigger>
                <SelectContent>
                  {selectable.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-32 space-y-1">
              <Label htmlFor="new-kg">1RM (kg)</Label>
              <Input
                id="new-kg"
                type="text"
                inputMode="decimal"
                value={newKg}
                onChange={(e) => setNewKg(e.target.value)}
              />
            </div>
            <Button
              onClick={() => {
                const ex = library.find((e) => e.id === newExerciseId);
                if (!ex) {
                  toast.error("Choose an exercise from the list");
                  return;
                }
                const kg = Number(newKg.replace(",", "."));
                if (!isFinite(kg) || kg <= 0 || kg > 1000) {
                  toast.error("Ange en giltig vikt, t.ex. 137,5");
                  return;
                }
                upsertMutation.mutate({
                  exercise: ex.name,
                  exerciseId: ex.id,
                  kg,
                });
                setNewExerciseId("");
              }}
              disabled={upsertMutation.isPending}
            >
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BaselineRow({
  athleteId,
  exercise,
  kg,
  updatedAt,
  onSave,
  onDelete,
}: {
  athleteId: string;
  exercise: string;
  kg: number;
  updatedAt: string;
  onSave: (kg: number) => void;
  onDelete: () => void;
}) {
  const [value, setValue] = useState(String(kg));
  const [open, setOpen] = useState(false);
  const parsed = Number(value.replace(",", "."));
  const dirty = isFinite(parsed) && parsed !== kg;

  const historyQuery = useQuery({
    queryKey: ["baseline-history", athleteId, exercise],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("baseline_history")
        .select("id, one_rm_kg, recorded_at")
        .eq("athlete_id", athleteId)
        .eq("exercise", exercise)
        .order("recorded_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const history = historyQuery.data ?? [];
  const first = history[0];
  const last = history[history.length - 1];
  const delta = first && last ? Number(last.one_rm_kg) - Number(first.one_rm_kg) : 0;
  const deltaPct = first && Number(first.one_rm_kg) > 0
    ? (delta / Number(first.one_rm_kg)) * 100
    : 0;
  const chartData = history.map((h) => ({
    date: h.recorded_at,
    kg: Number(h.one_rm_kg),
  }));

  return (
    <div className="rounded-md border border-border">
      <div className="flex items-end gap-2 p-2">
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium">{exercise}</div>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <History className="h-3 w-3" />
              {open ? "Hide history" : "Show history"}
            </button>
          </div>
          <Input
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1"
          />
          <div className="mt-1 text-[10px] text-muted-foreground">
            Last updated {format(parseISO(updatedAt), "MMM d, yyyy")}
          </div>
        </div>
        <Button size="sm" disabled={!dirty} onClick={() => onSave(parsed)}>
          <Save className="mr-1 h-3.5 w-3.5" /> Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onDelete}>
          Remove
        </Button>
      </div>

      {open && (
        <div className="border-t border-border bg-muted/30 p-3 space-y-3">
          {historyQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading history…</p>
          ) : history.length < 2 ? (
            <p className="text-xs text-muted-foreground">
              Only one record so far — update the 1RM above to start tracking progress.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {history.length} records since {format(parseISO(first!.recorded_at), "MMM d, yyyy")}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-medium",
                    delta > 0 && "text-emerald-500",
                    delta < 0 && "text-destructive",
                    delta === 0 && "text-muted-foreground",
                  )}
                >
                  {delta > 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : delta < 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : null}
                  {delta > 0 ? "+" : ""}
                  {delta.toFixed(1)} kg ({deltaPct > 0 ? "+" : ""}
                  {deltaPct.toFixed(1)}%)
                </span>
              </div>
              <div className="h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <YAxis
                      domain={["dataMin - 5", "dataMax + 5"]}
                      hide
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 6,
                        fontSize: 12,
                      }}
                      labelFormatter={(v) => format(parseISO(String(v)), "MMM d, yyyy")}
                      formatter={(val: number) => [`${val} kg`, "1RM"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="kg"
                      stroke="var(--primary)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="max-h-32 overflow-y-auto text-xs">
                <table className="w-full">
                  <tbody>
                    {[...history].reverse().map((h, i, arr) => {
                      const prev = arr[i + 1];
                      const diff = prev ? Number(h.one_rm_kg) - Number(prev.one_rm_kg) : 0;
                      return (
                        <tr key={h.id} className="border-b border-border/50 last:border-0">
                          <td className="py-1 text-muted-foreground">
                            {format(parseISO(h.recorded_at), "MMM d, yyyy")}
                          </td>
                          <td className="py-1 text-right font-medium">
                            {Number(h.one_rm_kg)} kg
                          </td>
                          <td
                            className={cn(
                              "py-1 pl-2 text-right text-[11px]",
                              diff > 0 && "text-emerald-500",
                              diff < 0 && "text-destructive",
                              diff === 0 && "text-muted-foreground",
                            )}
                          >
                            {prev ? `${diff > 0 ? "+" : ""}${diff.toFixed(1)}` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
