import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { Minus, Plus, Save, Trash2, Pencil, ArrowRight, ChevronDown, SlidersHorizontal } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { PushProgressionCard } from "@/components/PushProgressionCard";
import { StrengthVolumeProfileCard } from "@/components/StrengthVolumeProfileCard";
import { EakStrategyCard } from "@/components/EakStrategyCard";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { GenerateStrengthTemplateDialog } from "@/components/GenerateStrengthTemplateDialog";
import { STRENGTH_TEMPLATES, getTemplate } from "@/lib/strengthTemplates";
import { reflowAfter, blockEnd, blockWeeks, templateBlockShape, defaultSeason, FOCUS_LABELS, peakTarget, seasonCompetitionsSchema, SECONDARY_PEAK_WEEKS, type SeasonCompetition, rescheduleFuture, seasonBlocksSchema, validateSeason, type SeasonBlock } from "@/lib/seasonPlanning";
import { peakStartDate } from "@/lib/peakingDates";

export function SeasonPlanner({ athleteId, coachId, athleteName }: { athleteId: string; coachId: string; athleteName: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editVersion, setEditVersion] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("Säsongsplan");
  const [competitionDate, setCompetitionDate] = useState("");
  const [originalCompetition,setOriginalCompetition]=useState("");
  const [notes, setNotes] = useState("");
  const [secondaries, setSecondaries] = useState<SeasonCompetition[]>([]);
  const [blocks, setBlocks] = useState<SeasonBlock[]>([]);
  const [generating, setGenerating] = useState<{ planId: string; block: SeasonBlock; competitionDate: string } | null>(null);
  const plans = useQuery({
    queryKey: ["season-plans", athleteId],
    queryFn: async () => {
      const { data, error } = await supabase.from("athlete_season_plans").select("*").eq("athlete_id", athleteId).order("updated_at", { ascending: false });
      if (error) throw error;
      const cycles = await supabase.from("mesocycles").select("id, start_date, total_weeks, days_per_week, status").eq("athlete_id", athleteId);
      if (cycles.error) throw cycles.error;
      return (data ?? []).map((p) => {
        const parsed = seasonBlocksSchema.safeParse(p.blocks);
        const normalized = parsed.success ? parsed.data.map((b) => {
          const cycle = cycles.data?.find((c) => c.id === b.mesocycleId);
          return cycle ? { ...b, startDate: cycle.start_date, daysPerWeek: cycle.days_per_week, ...(b.templateId === "peak-3w" ? { peakWeeks: Math.max(2, Math.min(6, cycle.total_weeks)) } : {}), ...(b.templateId === "manual" ? { manualWeeks: Math.max(1, Math.min(24, cycle.total_weeks)) } : {}), ...(b.templateId !== "peak-3w" ? { adjustedWeeks: Math.max(1, Math.min(30, cycle.total_weeks)) } : {}) } : { ...b, mesocycleId: undefined };
        }) : p.blocks;
        const comps = seasonCompetitionsSchema.safeParse(p.competitions);
        return { ...p, parsedBlocks: seasonBlocksSchema.safeParse(normalized), secondaries: comps.success ? comps.data : [] };
      });
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      const errorMessage = validateSeason(blocks, competitionDate, secondaries);
      if (errorMessage) throw new Error(errorMessage);
      if (!name.trim() || name.trim().length > 100) throw new Error("Ange ett namn på högst 100 tecken.");
      // A prepared peak whose meet moved is out of date until the coach re-plans it.
      const nextBlocks=blocks.map(b=>{ if(b.templateId!=="peak-3w"||!b.mesocycleId) return b; const t=peakTarget(b,competitionDate,secondaries); return t&&blockEnd(b)!==format(addDays(parseISO(t),-1),"yyyy-MM-dd")?{...b,inactive:true}:b; });
      const row = { name: name.trim(), competition_date: competitionDate || null, competitions: secondaries as unknown as NonNullable<Json>, notes, blocks: nextBlocks as unknown as NonNullable<Json>, updated_at: new Date().toISOString() };
      const result = editId
        ? await supabase.from("athlete_season_plans").update(row).eq("id", editId).eq("athlete_id", athleteId).eq("updated_at", editVersion ?? "").select("id").single()
        : await supabase.from("athlete_season_plans").insert({ ...row, athlete_id: athleteId, coach_id: coachId }).select("id").single();
      if (result.error) throw new Error("Kunde inte spara. Planen kan ha ändrats — öppna den igen och försök på nytt.");
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["season-plans", athleteId] }); setOpen(false); toast.success("Säsongsplanen är sparad"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("athlete_season_plans").delete().eq("id", id).eq("athlete_id", athleteId); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["season-plans", athleteId] }),
    onError: (e: Error) => toast.error(e.message),
  });
  // Adjust a prepared block while the season runs: add an empty draft week or drop the last untouched one.
  const adjust = useMutation({
    mutationFn: async ({ plan, blockId, change }: { plan: { id: string; updated_at: string; parsedBlocks: ReturnType<typeof seasonBlocksSchema.safeParse> }; blockId: string; change: "add" | "remove" }) => {
      if (!plan.parsedBlocks.success) throw new Error("Blocken kunde inte läsas.");
      const list = plan.parsedBlocks.data; const index = list.findIndex((b) => b.id === blockId); const block = list[index];
      if (!block?.mesocycleId) throw new Error("Blocket är inte förberett.");
      const weeks = await supabase.from("week_plans").select("id, week_index, week_start_date, status").eq("mesocycle_id", block.mesocycleId).order("week_index");
      if (weeks.error || !weeks.data?.length) throw new Error("Kunde inte läsa blockets veckor.");
      const last = weeks.data[weeks.data.length - 1];
      if (change === "add") {
        const next = list[index + 1];
        const newStart = format(addDays(parseISO(last.week_start_date), 7), "yyyy-MM-dd");
        if (next?.mesocycleId && next.startDate <= format(addDays(parseISO(newStart), 6), "yyyy-MM-dd")) throw new Error("Nästa block är redan förberett och skulle överlappa. Flytta eller frikoppla det först.");
        const ins = await supabase.from("week_plans").insert({ coach_id: coachId, athlete_id: athleteId, mesocycle_id: block.mesocycleId, week_index: (last.week_index ?? weeks.data.length) + 1, week_start_date: newStart, status: "draft" });
        if (ins.error) throw new Error("Kunde inte lägga till veckan.");
      } else {
        if (weeks.data.length <= 1) throw new Error("Blocket måste ha minst en vecka.");
        if (last.status !== "draft") throw new Error("Sista veckan är publicerad. Avpublicera den först om den ska bort.");
        const sessions = await supabase.from("planned_sessions").select("id").eq("week_plan_id", last.id);
        const ids = (sessions.data ?? []).map((x) => x.id);
        if (ids.length) {
          const ex = await supabase.from("planned_exercises").select("id").in("planned_session_id", ids);
          const exIds = (ex.data ?? []).map((x) => x.id);
          if (exIds.length) { const logs = await supabase.from("training_logs").select("id", { count: "exact", head: true }).in("planned_exercise_id", exIds); if (logs.error || (logs.count ?? 0) > 0) throw new Error("Veckan har loggad träning och tas inte bort."); }
        }
        const del = await supabase.from("week_plans").delete().eq("id", last.id).eq("status", "draft");
        if (del.error) throw new Error("Kunde inte ta bort veckan.");
      }
      const total = weeks.data.length + (change === "add" ? 1 : -1);
      const meso = await supabase.from("mesocycles").update({ total_weeks: total }).eq("id", block.mesocycleId);
      if (meso.error) throw new Error("Veckan ändrades, men blockets längd kunde inte sparas.");
      const resized = list.map((b, i) => i === index ? { ...b, adjustedWeeks: total } : b);
      const nextBlocks = reflowAfter(resized, index, list);
      const res = await supabase.from("athlete_season_plans").update({ blocks: nextBlocks as unknown as NonNullable<Json>, updated_at: new Date().toISOString() }).eq("id", plan.id).eq("updated_at", plan.updated_at).select("id").single();
      if (res.error) throw new Error("Veckan ändrades, men säsongsplanen hade ändrats under tiden. Ladda om sidan.");
      return change;
    },
    onSuccess: (change) => { qc.invalidateQueries({ queryKey: ["season-plans", athleteId] }); qc.invalidateQueries({ queryKey: ["mesocycles", athleteId] }); toast.success(change === "add" ? "En tom vecka är tillagd. Kommande block har flyttats." : "Sista veckan är borttagen. Kommande block har flyttats."); },
    onError: (e: Error) => { qc.invalidateQueries({ queryKey: ["season-plans", athleteId] }); toast.error(e.message); },
  });
  const updateBlock = (id: string, patch: Partial<SeasonBlock>) => setBlocks((prev) => rescheduleFuture(prev, id, patch));
  const competitions = useQuery({ queryKey: ["season-competitions", athleteId], queryFn: async () => {
    const { data, error } = await supabase.from("competitions").select("id, name, comp_date").eq("athlete_id", athleteId).order("comp_date");
    if (error) throw error;
    return data ?? [];
  } });
  const attach = async (mesoId: string) => {
    if (!generating) return;
    // Read back to avoid replacing edits made while the generator was open.
    const { data, error } = await supabase.from("athlete_season_plans").select("blocks, updated_at").eq("id", generating.planId).single();
    if (error) { toast.error("Utkastet skapades, men kunde inte kopplas till säsongsplanen."); return; }
    const parsed = seasonBlocksSchema.safeParse(data.blocks);
    if (!parsed.success) { toast.error("Utkastet skapades. Kontrollera säsongsplanens block."); return; }
    if (!parsed.data.some((b) => b.id === generating.block.id && !b.mesocycleId && b.startDate === generating.block.startDate && b.templateId === generating.block.templateId && b.daysPerWeek === generating.block.daysPerWeek && b.endDate === generating.block.endDate && b.peakWeeks === generating.block.peakWeeks && b.manualWeeks === generating.block.manualWeeks && b.workingWeeks === generating.block.workingWeeks && b.deload === generating.block.deload)) {
      toast.error("Utkastet skapades, men blocket ändrades under tiden. Det finns bland atletens träningsblock."); setGenerating(null); return;
    }
    const next = parsed.data.map((b) => b.id === generating.block.id ? { ...b, mesocycleId: mesoId } : b);
    const result = await supabase.from("athlete_season_plans").update({ blocks: next as unknown as NonNullable<Json>, updated_at: new Date().toISOString() }).eq("id", generating.planId).eq("updated_at", data.updated_at).select("id").single();
    if (result.error) toast.error("Utkastet skapades, men kunde inte kopplas till säsongsplanen.");
    qc.invalidateQueries({ queryKey: ["season-plans", athleteId] });
    setGenerating(null);
  };
  // Own blocks: create an empty draft block the coach fills in himself, no generated prescriptions.
  const createManual = useMutation({
    mutationFn: async ({ planId, block }: { planId: string; block: SeasonBlock }) => {
      const weeks = blockWeeks(block);
      const { data, error } = await supabase.from("mesocycles").insert({
        coach_id: coachId, athlete_id: athleteId, name: block.name, goal: FOCUS_LABELS[block.focus],
        start_date: block.startDate, total_weeks: weeks, days_per_week: block.daysPerWeek, notes: block.notes || null,
      }).select("id").single();
      if (error) throw new Error("Kunde inte skapa blocket.");
      const weekRows = Array.from({ length: weeks }, (_, i) => ({
        coach_id: coachId, athlete_id: athleteId, mesocycle_id: data.id, week_index: i + 1,
        week_start_date: format(addDays(parseISO(block.startDate), i * 7), "yyyy-MM-dd"), status: "draft" as const,
      }));
      const weekResult = await supabase.from("week_plans").insert(weekRows);
      if (weekResult.error) throw new Error("Blocket skapades, men veckorna kunde inte läggas till.");
      return { planId, blockId: block.id, mesoId: data.id };
    },
    onSuccess: async ({ planId, blockId, mesoId }) => {
      const { data, error } = await supabase.from("athlete_season_plans").select("blocks, updated_at").eq("id", planId).single();
      const parsed = data ? seasonBlocksSchema.safeParse(data.blocks) : null;
      if (error || !parsed?.success) { toast.error("Blocket skapades, men kunde inte kopplas till säsongsplanen."); }
      else {
        const next = parsed.data.map((b) => b.id === blockId ? { ...b, mesocycleId: mesoId } : b);
        const result = await supabase.from("athlete_season_plans").update({ blocks: next as unknown as NonNullable<Json>, updated_at: new Date().toISOString() }).eq("id", planId).eq("updated_at", data!.updated_at).select("id").single();
        if (result.error) toast.error("Blocket skapades, men kunde inte kopplas till säsongsplanen.");
        else toast.success("Blocket är skapat. Skriv passen i programmet.");
      }
      qc.invalidateQueries({ queryKey: ["season-plans", athleteId] });
      qc.invalidateQueries({ queryKey: ["mesocycles", athleteId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return <section className="space-y-3 border-t border-border pt-4" aria-label="Säsongsplanering">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Säsongsplanering</h2>
      <Button variant="outline" onClick={() => { setEditId(null); setEditVersion(null); setName("Säsongsplan"); setNotes(""); setSecondaries([]); const start = format(new Date(), "yyyy-MM-dd"); setBlocks(defaultSeason(start)); setCompetitionDate(format(addDays(new Date(), 70), "yyyy-MM-dd")); setOpen(true); }}><Plus className="mr-2 h-4 w-4" />Ny säsongsplan</Button>
    </div>
    {plans.isLoading && <p className="text-sm text-muted-foreground">Hämtar säsongsplaner…</p>}
    {plans.isError && <p className="text-sm text-destructive">Kunde inte hämta säsongsplanerna. <Button variant="link" onClick={() => plans.refetch()}>Försök igen</Button></p>}
    {plans.data?.length === 0 && <p className="text-sm text-muted-foreground">Ingen säsongsplan sparad.</p>}
    {plans.data?.map((p) => <div key={p.id} className="space-y-2 border-b border-border pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-medium">{p.name}</h3>{(p.competition_date || p.secondaries.length > 0) && <p className="text-xs text-muted-foreground">{p.competition_date ? `Huvudtävling ${p.competition_date}` : "Ingen huvudtävling"}{p.secondaries.map((c) => ` · ${c.name} ${c.date}`).join("")}</p>}</div>
        <div className="flex gap-1"><Button size="icon" variant="ghost" aria-label={`Redigera ${p.name}`} title="Redigera" disabled={!p.parsedBlocks.success} onClick={() => { if (!p.parsedBlocks.success) return; setEditId(p.id); setEditVersion(p.updated_at); setName(p.name); setCompetitionDate(p.competition_date ?? "");setOriginalCompetition(p.competition_date??""); setSecondaries(p.secondaries); setNotes(p.notes ?? ""); setBlocks(p.parsedBlocks.data); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" aria-label={`Ta bort ${p.name}`} title="Ta bort säsongsplan" disabled={remove.isPending} onClick={() => { if (confirm("Ta bort säsongsplanen? Skapade träningsprogram behålls.")) remove.mutate(p.id); }}><Trash2 className="h-4 w-4" /></Button></div>
      </div>
      {p.notes && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{p.notes}</p>}
      {!p.parsedBlocks.success && <p className="text-sm text-destructive">Blocken kunde inte läsas.</p>}
      {p.parsedBlocks.success && <SeasonTimeline blocks={p.parsedBlocks.data} competitionDate={p.competition_date ?? ""} secondaries={p.secondaries} />}
      {p.parsedBlocks.success && p.parsedBlocks.data.map((b) => <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-primary pl-3 py-2">
        <div className="min-w-0"><p className="font-medium break-words">{b.name} <span className="text-xs font-normal text-muted-foreground">· {FOCUS_LABELS[b.focus]}</span></p><p className="text-xs text-muted-foreground">{b.startDate} – {blockEnd(b)} · {b.templateId === "manual" ? `Eget upplägg, ${blockWeeks(b)} veckor` : `${getTemplate(b.templateId)?.name} · ${lengthLabel(b)}`} · {b.daysPerWeek} dagar/vecka</p>{b.notes && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{b.notes}</p>}</div>
        {b.inactive&&b.mesocycleId ? <div className="space-y-2"><p className="text-sm text-destructive">Tävlingsdatumet har ändrats. Toppningen är inaktuell; det gamla programmet ligger kvar tills du bekräftar omplanering.</p><Button size="sm" variant="outline" onClick={async()=>{
          const target=peakTarget(b,p.competition_date??"",p.secondaries);
          if(!target||!confirm("Arkivera det gamla toppningsprogrammet och förbered ett nytt utkast? Loggar och tidigare program behålls.")) return;
          const start=peakStartDate(target,blockWeeks(b));if(!start) return;
          const next=p.parsedBlocks.success?p.parsedBlocks.data.map(x=>x.id===b.id?{...x,previousMesocycleId:x.mesocycleId,mesocycleId:undefined,inactive:false,startDate:start,endDate:format(addDays(parseISO(target),-1),"yyyy-MM-dd")}:x):[];
          const result=await supabase.from("athlete_season_plans").update({blocks:next as unknown as NonNullable<Json>,updated_at:new Date().toISOString()}).eq("id",p.id).eq("updated_at",p.updated_at).select("id").single();
          if(result.error){toast.error("Säsongsplanen ändrades. Öppna den igen.");return;}
          const archived=await supabase.from("mesocycles").update({status:"archived"}).eq("id",b.mesocycleId??"");if(archived.error){toast.error("Planen kopplades loss men arkivering misslyckades. Kontrollera det gamla programmet.");return;}
          qc.invalidateQueries();const replacement=next.find(x=>x.id===b.id);if(replacement)setGenerating({planId:p.id,block:replacement,competitionDate:target});
        }}>Förbered om toppningen</Button></div> : b.mesocycleId ? <div className="flex flex-wrap items-center gap-1">{b.templateId !== "peak-3w" && !getTemplate(b.templateId)?.fixedPrescription && p.parsedBlocks.success && <>
            <Button variant="ghost" size="sm" disabled={adjust.isPending} title="Lägg till en tom vecka sist" onClick={() => adjust.mutate({ plan: p, blockId: b.id, change: "add" })}><Plus className="mr-1 h-4 w-4" />Vecka</Button>
            <Button variant="ghost" size="sm" disabled={adjust.isPending || blockWeeks(b) <= 1} title="Ta bort sista veckan om den är opublicerad och ologgad" onClick={() => { if (confirm("Ta bort blockets sista vecka? Det går bara om veckan är opublicerad och saknar loggar.")) adjust.mutate({ plan: p, blockId: b.id, change: "remove" }); }}><Minus className="mr-1 h-4 w-4" />Vecka</Button></>}
            <Button asChild variant="outline" size="sm"><Link to="/coach/athletes/$athleteId/cycles/$cycleId" params={{ athleteId, cycleId: b.mesocycleId }}>Öppna program<ArrowRight className="ml-1 h-4 w-4" /></Link></Button></div>
          : b.templateId === "manual" ? <Button variant="outline" size="sm" disabled={createManual.isPending} onClick={() => createManual.mutate({ planId: p.id, block: b })}>{createManual.isPending ? "Skapar…" : "Skapa tomt block"}</Button>
          : <Button variant="outline" size="sm" onClick={() => setGenerating({ planId: p.id, block: b, competitionDate: b.templateId === "peak-3w" ? peakTarget(b, p.competition_date ?? "", p.secondaries) : p.competition_date ?? "" })}>Förbered block</Button>}
      </div>)}
    </div>)}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{editId ? "Redigera säsongsplan" : "Ny säsongsplan"}</DialogTitle></DialogHeader>
      <div className="grid gap-3 sm:grid-cols-2"><div><Label htmlFor="season-name">Namn</Label><Input id="season-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></div><div><Label htmlFor="season-meet">Huvudtävling (mästerskap)</Label><Input id="season-meet" type="date" value={competitionDate} onChange={(e) => setCompetitionDate(e.target.value)} /></div></div>
      <div><Label htmlFor="season-start">Första blockets startdatum</Label><Input id="season-start" type="date" value={blocks[0]?.startDate ?? ""} disabled={Boolean(blocks[0]?.mesocycleId)} onChange={(e) => { if (e.target.value && blocks[0]) updateBlock(blocks[0].id, { startDate: e.target.value }); }} /></div>
      {competitions.data && competitions.data.length > 0 && <div><Label>Huvudtävling från kalendern</Label><Select value={competitions.data.find((c) => c.comp_date === competitionDate)?.id ?? "manual"} onValueChange={(v) => { const c = competitions.data?.find((c) => c.id === v); if (c) setCompetitionDate(c.comp_date); }}><SelectTrigger aria-label="Tävling i kalendern"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="manual">Eget datum</SelectItem>{competitions.data.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.comp_date}</SelectItem>)}</SelectContent></Select></div>}
      <SeasonTimeline blocks={blocks} competitionDate={competitionDate} secondaries={secondaries} />
      <SecondaryCompetitions value={secondaries} onChange={setSecondaries} calendar={competitions.data ?? []} onAddPeak={(c) => { const start = peakStartDate(c.date, SECONDARY_PEAK_WEEKS); if (!start) return; const block: SeasonBlock = { id: crypto.randomUUID(), name: `Kort toppning · ${c.name}`, focus: "competition", templateId: "peak-3w", peakWeeks: SECONDARY_PEAK_WEEKS, startDate: start, endDate: format(addDays(parseISO(c.date), -1), "yyyy-MM-dd"), daysPerWeek: 4, notes: "Delmålstävling: kort toppning.", competitionId: c.id }; setBlocks((prev) => [...prev, block].sort((a, b) => a.startDate.localeCompare(b.startDate))); }} />
      <AthleteSettingsPanel athleteId={athleteId} />
      <div className="space-y-4">{blocks.map((b, i) => <div key={b.id}><fieldset className="space-y-2 border-b border-border pb-4"><legend className="text-sm font-medium">Block {i + 1} · {b.startDate} – {blockEnd(b)}{b.mesocycleId ? " · Utkast skapat" : ""}</legend>
        <div className="grid gap-2 sm:grid-cols-2"><div><Label htmlFor={`block-name-${b.id}`}>Blocknamn</Label><Input id={`block-name-${b.id}`} value={b.name} onChange={(e) => updateBlock(b.id, { name: e.target.value })} /></div><div><Label>Fokus</Label><Select disabled={Boolean(b.mesocycleId)} value={b.focus} onValueChange={(v) => updateBlock(b.id, { focus: v as SeasonBlock["focus"] })}><SelectTrigger aria-label={`Fokus block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent>{Object.entries(FOCUS_LABELS).map(([id, label]) => <SelectItem key={id} value={id}>{label}</SelectItem>)}</SelectContent></Select></div>
        <div><Label>Upplägg</Label><Select disabled={Boolean(b.mesocycleId)} value={b.templateId} onValueChange={(v) => { if (v === "manual") { updateBlock(b.id, { templateId: v, manualWeeks: b.manualWeeks ?? 4 }); return; } const t = getTemplate(v); if (t) updateBlock(b.id, { templateId: v, daysPerWeek: t.daysPerWeek, workingWeeks: undefined, deload: undefined }); }}><SelectTrigger aria-label={`Upplägg block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="manual">Eget upplägg — jag skriver passen själv</SelectItem>{STRENGTH_TEMPLATES.filter((t) => !t.sessionSetBudget && t.id !== "runner-strength" && t.id !== "athletic-power").map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
        <BlockLengthControl block={b} index={i} onChange={(patch) => updateBlock(b.id, patch)} /></div>
        {b.templateId === "peak-3w" && (secondaries.length > 0 || b.competitionId) && <div className="max-w-sm"><Label>Toppar mot</Label><Select disabled={Boolean(b.mesocycleId)} value={b.competitionId ?? "primary"} onValueChange={(v) => updateBlock(b.id, { competitionId: v === "primary" ? undefined : v })}><SelectTrigger aria-label={`Tävling för block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="primary">Huvudtävling{competitionDate ? ` · ${competitionDate}` : ""}</SelectItem>{secondaries.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.date}</SelectItem>)}</SelectContent></Select></div>}
        {b.templateId === "peak-3w" && peakTarget(b, competitionDate, secondaries) && !b.mesocycleId && <Button variant="outline" size="sm" onClick={() => { const t = peakTarget(b, competitionDate, secondaries); const startDate = peakStartDate(t, blockWeeks(b)); if (startDate) updateBlock(b.id, { startDate, endDate: format(addDays(parseISO(t), -1), "yyyy-MM-dd") }); }}>Lägg toppningen före tävlingen</Button>}
        <Collapsible><CollapsibleTrigger asChild><Button type="button" variant="ghost" size="sm" className="px-0 text-muted-foreground"><ChevronDown className="mr-1 h-4 w-4" />Fler val: dagar, datum, anteckningar</Button></CollapsibleTrigger><CollapsibleContent className="space-y-2 pt-2">
        <div className="grid gap-2 sm:grid-cols-2"><div><Label>Träningsdagar/vecka</Label><Select disabled={Boolean(b.mesocycleId)} value={String(b.daysPerWeek)} onValueChange={(v) => updateBlock(b.id, { daysPerWeek: Number(v) })}><SelectTrigger aria-label={`Träningsdagar block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent>{(b.templateId === "manual" ? [2,3,4,5,6] : Array.from({ length: (getTemplate(b.templateId)?.maxDays ?? 6) - (getTemplate(b.templateId)?.minDays ?? 3) + 1 }, (_, n) => n + (getTemplate(b.templateId)?.minDays ?? 3))).map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent></Select></div>
        <div><Label htmlFor={`block-date-${b.id}`}>Startdatum</Label><Input id={`block-date-${b.id}`} type="date" disabled={Boolean(b.mesocycleId)} value={b.startDate} onChange={(e) => { if (e.target.value) updateBlock(b.id, { startDate: e.target.value }); }} /></div>{b.templateId === "peak-3w" && <div><Label htmlFor={`block-end-${b.id}`}>Slutdatum</Label><Input id={`block-end-${b.id}`} type="date" disabled={Boolean(b.mesocycleId)} value={blockEnd(b)} onChange={(e) => updateBlock(b.id, { endDate: e.target.value })} /></div>}</div>
        {b.templateId === "manual" && !b.mesocycleId && <p className="text-xs text-muted-foreground">Blocket skapas tomt med veckor och dagar. Du lägger själv in övningar, set och vikter i programmet.</p>}
        <Textarea aria-label={`Anteckningar block ${i + 1}`} maxLength={2000} placeholder="Coachanteckningar" value={b.notes} onChange={(e) => updateBlock(b.id, { notes: e.target.value })} />
        </CollapsibleContent></Collapsible>
        <Button variant="ghost" size="sm" disabled={blocks.length <= 1 || Boolean(b.mesocycleId)} onClick={() => setBlocks(blocks.filter((x) => x.id !== b.id))}><Trash2 className="mr-1 h-4 w-4" />Ta bort block</Button>
      </fieldset>{b.mesocycleId && <Button variant="outline" size="sm" onClick={() => {
          if (confirm("Frikoppla blocket för ny planering? Det befintliga programmet och publicerade pass behålls. Arkivera det gamla programmet innan du publicerar en ersättning.")) setBlocks((prev) => prev.map((x) => x.id === b.id ? { ...x, mesocycleId: undefined } : x));
        }}>Frikoppla för omplanering</Button>}</div>)}</div>
      <Button variant="outline" disabled={blocks.length >= 20} onClick={() => setBlocks([...blocks, { id: crypto.randomUUID(), name: "Nytt block", focus: "strength", templateId: "standard-pl", daysPerWeek: 4, startDate: format(addDays(parseISO(blockEnd(blocks[blocks.length - 1])), 1), "yyyy-MM-dd"), notes: "" }])}><Plus className="mr-1 h-4 w-4" />Lägg till block</Button>
      <div><Label htmlFor="season-notes">Säsongsanteckningar</Label><Textarea id="season-notes" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      {validateSeason(blocks, competitionDate, secondaries) && <p className="text-sm text-destructive">{validateSeason(blocks, competitionDate, secondaries)}</p>}
      <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button><Button disabled={save.isPending || Boolean(validateSeason(blocks, competitionDate, secondaries))} onClick={() => save.mutate()}><Save className="mr-1 h-4 w-4" />{save.isPending ? "Sparar…" : "Spara säsongsplan"}</Button></DialogFooter>
    </DialogContent></Dialog>
    {generating && <GenerateStrengthTemplateDialog key={`${generating.planId}-${generating.block.id}`} athleteId={athleteId} coachId={coachId} athleteName={athleteName} defaultCompetitionDate={generating.competitionDate} defaultTemplateId={generating.block.templateId} defaultStartDate={generating.block.startDate} defaultDaysPerWeek={generating.block.daysPerWeek} defaultPeakWeeks={generating.block.peakWeeks} defaultWorkingWeeks={generating.block.templateId === "peak-3w" ? undefined : templateBlockShape(generating.block).workingWeeks} defaultDeload={generating.block.templateId === "peak-3w" ? undefined : templateBlockShape(generating.block).deload} defaultEndDate={generating.block.endDate} blockName={generating.block.name} blockNotes={generating.block.notes} blockFocus={generating.block.focus} open hideTrigger onOpenChange={(v) => { if (!v) setGenerating(null); }} onCreated={attach} />}
  </section>;
}
function lengthLabel(b: SeasonBlock): string {
  if (b.templateId === "peak-3w") return `${blockWeeks(b)} veckor toppning`;
  if (b.templateId === "volume-bench") return "21 pass, 6–7 veckor";
  if (getTemplate(b.templateId)?.fixedPrescription) return "1 vecka";
  const { workingWeeks, deload } = templateBlockShape(b);
  return `${workingWeeks} arbetsveckor${deload ? " + avlastning" : ", ingen avlastning"}`;
}

/** Length is the one thing coaches change most, so it sits in the simple view. */
function BlockLengthControl({ block: b, index: i, onChange }: { block: SeasonBlock; index: number; onChange: (patch: Partial<SeasonBlock>) => void }) {
  const locked = Boolean(b.mesocycleId);
  if (b.templateId === "manual") return <div><Label>Antal veckor</Label><Select disabled={locked} value={String(b.manualWeeks ?? 4)} onValueChange={(v) => onChange({ manualWeeks: Number(v) })}><SelectTrigger aria-label={`Antal veckor block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 24 }, (_, n) => n + 1).map((n) => <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "vecka" : "veckor"}</SelectItem>)}</SelectContent></Select></div>;
  if (b.templateId === "peak-3w") return <div><Label>Toppning, veckor</Label><Select disabled={locked} value={String(b.peakWeeks ?? 3)} onValueChange={(v) => onChange({ peakWeeks: Number(v) })}><SelectTrigger aria-label={`Toppningslängd block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent>{[2,3,4,5,6].map((n) => <SelectItem key={n} value={String(n)}>{n} veckor</SelectItem>)}</SelectContent></Select></div>;
  if (b.templateId === "volume-bench") return <div><Label>Längd</Label><p className="mt-2 text-sm text-muted-foreground">21 pass: 6 veckor varannan dag eller 7 veckor med 3 dagar/vecka. Väljs när blocket skapas.</p></div>;
  if (getTemplate(b.templateId)?.fixedPrescription) return <div><Label>Längd</Label><p className="mt-2 text-sm text-muted-foreground">1 vecka. Startveckan går inte att förlänga.</p></div>;
  const { workingWeeks, deload } = templateBlockShape(b);
  return <div className="space-y-2"><Label>Längd</Label><div className="flex flex-wrap items-center gap-3"><Select disabled={locked} value={String(workingWeeks)} onValueChange={(v) => onChange({ workingWeeks: Number(v) })}><SelectTrigger className="w-40" aria-label={`Arbetsveckor block ${i + 1}`}><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 12 }, (_, n) => n + 1).map((n) => <SelectItem key={n} value={String(n)}>{n} arbetsv.</SelectItem>)}</SelectContent></Select>
    <label className="flex items-center gap-2 text-sm"><Switch disabled={locked} checked={deload} onCheckedChange={(v) => onChange({ deload: v })} aria-label={`Avlastningsvecka block ${i + 1}`} />Avlastning sist (valfritt)</label></div><p className="text-xs text-muted-foreground">Avstängd som standard. Lägg bara till en lätt vecka när du väljer det.</p></div>;
}

const FOCUS_TONE: Record<SeasonBlock["focus"], string> = { volume: "bg-secondary text-secondary-foreground", strength: "bg-primary/20 text-foreground", competition: "bg-primary text-primary-foreground" };

/** Whole season at a glance: blocks sized by weeks, gaps visible, meet at the end. */
function SeasonTimeline({ blocks, competitionDate, secondaries = [] }: { blocks: SeasonBlock[]; competitionDate: string; secondaries?: SeasonCompetition[] }) {
  const valid = blocks.filter((b) => blockEnd(b));
  if (valid.length === 0) return null;
  const start = parseISO(valid[0].startDate);
  const endStr = competitionDate && competitionDate > blockEnd(valid[valid.length - 1]) ? competitionDate : blockEnd(valid[valid.length - 1]);
  const total = Math.max(1, (parseISO(endStr).getTime() - start.getTime()) / 864e5 + 1);
  const pct = (d: string) => ((parseISO(d).getTime() - start.getTime()) / 864e5 / total) * 100;
  const weeks = valid.reduce((n, b) => n + blockWeeks(b), 0);
  return <div className="space-y-1" aria-label="Säsongsöversikt">
    <div className="relative h-9 overflow-hidden rounded-md bg-muted">
      {valid.map((b) => <div key={b.id} title={`${b.name}: ${b.startDate} – ${blockEnd(b)}`} className={`absolute inset-y-0 flex items-center overflow-hidden border-r border-background px-1 text-[10px] font-medium ${FOCUS_TONE[b.focus]}`} style={{ left: `${pct(b.startDate)}%`, width: `${Math.max(2, pct(blockEnd(b)) - pct(b.startDate) + 100 / total)}%` }}><span className="truncate">{b.name} · {blockWeeks(b)}v</span></div>)}
      {secondaries.filter((c) => c.date >= valid[0].startDate).map((c) => <div key={c.id} className="absolute inset-y-0 w-0.5 bg-destructive/60" style={{ left: `calc(${Math.min(100, pct(c.date))}% - 1px)` }} title={`${c.name} ${c.date}`} />)}
      {competitionDate && <div className="absolute inset-y-0 w-1 bg-destructive" style={{ left: `calc(${Math.min(100, pct(competitionDate))}% - 2px)` }} title={`Tävling ${competitionDate}`} />}
    </div>
    <p className="text-xs text-muted-foreground">{valid[0].startDate} – {endStr} · {valid.length} block · {weeks} veckor{competitionDate ? ` · huvudtävling ${competitionDate}` : ""}{secondaries.length ? ` · ${secondaries.length} delmål` : ""}</p>
  </div>;
}

/** The athlete's coach settings, editable right where the season is planned. */
function AthleteSettingsPanel({ athleteId }: { athleteId: string }) {
  return <Collapsible className="rounded-md border border-border">
    <CollapsibleTrigger asChild><Button type="button" variant="ghost" className="w-full justify-between"><span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" />Atletens inställningar: push, volym, EAk</span><ChevronDown className="h-4 w-4" /></Button></CollapsibleTrigger>
    <CollapsibleContent className="space-y-4 p-3">
      <p className="text-xs text-muted-foreground">Ändringar här gäller nästa block som förbereds. Svagpunkter och setupplägg väljs när du förbereder blocket. Baslinjer ändras under atletens Baselines.</p>
      <PushProgressionCard athleteId={athleteId} />
      <StrengthVolumeProfileCard athleteId={athleteId} />
      <EakStrategyCard athleteId={athleteId} />
    </CollapsibleContent>
  </Collapsible>;
}

/** Secondary meets (series meets, test meets) get their own short peak. */
function SecondaryCompetitions({ value, onChange, calendar, onAddPeak }: { value: SeasonCompetition[]; onChange: (v: SeasonCompetition[]) => void; calendar: { id: string; name: string; comp_date: string }[]; onAddPeak: (c: SeasonCompetition) => void }) {
  const patch = (id: string, p: Partial<SeasonCompetition>) => onChange(value.map((c) => c.id === id ? { ...c, ...p } : c));
  return <div className="space-y-2 rounded-md border border-border p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-medium">Delmålstävlingar</p><p className="text-xs text-muted-foreground">T.ex. serietävling. Får en kort toppning på {SECONDARY_PEAK_WEEKS} veckor som du kan ändra.</p></div>
      <div className="flex flex-wrap gap-2">{calendar.length > 0 && <Select value="" onValueChange={(id) => { const c = calendar.find((x) => x.id === id); if (c && value.length < 10) onChange([...value, { id: crypto.randomUUID(), name: c.name, date: c.comp_date }]); }}><SelectTrigger className="w-48" aria-label="Lägg till delmål från kalendern"><SelectValue placeholder="Från kalendern" /></SelectTrigger><SelectContent>{calendar.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.comp_date}</SelectItem>)}</SelectContent></Select>}
      <Button type="button" variant="outline" size="sm" disabled={value.length >= 10} onClick={() => onChange([...value, { id: crypto.randomUUID(), name: "Serietävling", date: format(addDays(new Date(), 28), "yyyy-MM-dd") }])}><Plus className="mr-1 h-4 w-4" />Delmål</Button></div></div>
    {value.map((c) => <div key={c.id} className="flex flex-wrap items-end gap-2">
      <div className="min-w-40 flex-1"><Label htmlFor={`sec-name-${c.id}`}>Namn</Label><Input id={`sec-name-${c.id}`} maxLength={100} value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} /></div>
      <div><Label htmlFor={`sec-date-${c.id}`}>Datum</Label><Input id={`sec-date-${c.id}`} type="date" value={c.date} onChange={(e) => patch(c.id, { date: e.target.value })} /></div>
      <Button type="button" variant="outline" size="sm" onClick={() => onAddPeak(c)}>Lägg in kort toppning</Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Ta bort ${c.name}`} onClick={() => onChange(value.filter((x) => x.id !== c.id))}><Trash2 className="h-4 w-4" /></Button>
    </div>)}
  </div>;
}
