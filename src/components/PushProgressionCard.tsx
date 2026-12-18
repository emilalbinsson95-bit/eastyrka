import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Save, Undo2, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { savePushSettings, undoPushDecision, finishPushExposure } from "@/lib/pushProgression.functions";
import { PUSH_LIFTS, PUSH_LABELS, PUSH_STEPS, pushPctWeightKg, type PushLift } from "@/lib/pushProgression";
import { lookupBaseline } from "@/lib/eakoefficient";
import { pushDecisionLabels } from "@/lib/pushPresentation";
import type { Database } from "@/integrations/supabase/types";

type State = Database["public"]["Tables"]["push_state"]["Row"];
const reasons:Record<string,string>={all_main_sets_completed:"Alla huvudset klarade",second_miss:"Andra missen – beräkningsmax sänkt 5 %",missed_reps:"Färre reps än ordinerat",incomplete_or_changed_load:"Obekräftade set eller ändrad startvikt",first_set_or_rpe_missing:"Startvikt eller faktisk RPE saknas",load_reduced_or_rpe_high:"Vikten sänktes eller faktisk RPE översteg målet",protocol_reduction:"Setprotokollet sänkte vikten",fatigue_stop:"Passet avbröts vid trötthet",block_cap:"Blockets 6 %-tak",eak_below_92:"EAk under 92",eak_bad:"Paus – EAk-granskning",peaking:"Paus – toppning",plan_changed:"Beräkningsmax har ändrats",cooldown:"Fem dagar mellan beslut",light_phase:"Avlastning eller återgång",disabled_or_not_main:"Viktprogression av eller inget huvudpass",rpe_cap:"Set över RPE-taket"};
export function PushSettingsButton({athleteId}:{athleteId:string}) {
 const [open,setOpen]=useState(false);
 return <Dialog open={open} onOpenChange={setOpen}>
  <DialogTrigger asChild><Button type="button" variant="outline"><TrendingUp className="mr-2 h-4 w-4"/>Push-set · coachval</Button></DialogTrigger>
  <DialogContent className="max-h-[85dvh] max-w-3xl overflow-y-auto">
   <DialogHeader><DialogTitle>Push-set · viktprogression</DialogTitle><DialogDescription>Välj push separat för varje lyft och spara lyftets inställningar. Kryssa sedan i ”Använd push i detta block” i generatorn. Att öppna rutan aktiverar ingenting.</DialogDescription></DialogHeader>
   {open && <PushProgressionCard athleteId={athleteId}/>}
  </DialogContent>
 </Dialog>;
}
export function PushProgressionCard({athleteId}:{athleteId:string}) {
 const qc=useQueryClient();const undo=useServerFn(undoPushDecision);
 const query=useQuery({queryKey:["push-state",athleteId],queryFn:async()=>{
  const [states,logs,baselines]=await Promise.all([supabase.from("push_state").select("*").eq("athlete_id",athleteId),supabase.from("push_log").select("*").eq("athlete_id",athleteId).order("created_at",{ascending:false}).limit(20),supabase.from("baselines").select("exercise,one_rm_kg").eq("athlete_id",athleteId)]);
  if(states.error||logs.error||baselines.error)throw new Error("Kunde inte läsa viktprogressionen");
  return {states:states.data??[],logs:logs.data??[],baselines:Object.fromEntries((baselines.data??[]).map(b=>[b.exercise,Number(b.one_rm_kg)]))};
 }});
 const reverse=useMutation({mutationFn:(id:string)=>undo({data:{id}}),onSuccess:()=>{qc.invalidateQueries();toast.success("Beräkningsmax och kommande vikter återställda");},onError:(e:Error)=>toast.error(e.message)});
 const pending=useQuery({queryKey:["push-pending",athleteId],queryFn:async()=>{
  const {data,error}=await supabase.from("planned_exercises").select("id,exercise,planned_sessions!inner(week_plans!inner(athlete_id))").eq("push_main",true).eq("planned_sessions.week_plans.athlete_id",athleteId);
  if(error)throw error;
  const ids=(data??[]).map(e=>e.id);if(!ids.length)return [];
  const {data:logs,error:logError}=await supabase.from("training_logs").select("planned_exercise_id").in("planned_exercise_id",ids);
  if(logError)throw logError;
  return (data??[]).filter(e=>logs?.some(l=>l.planned_exercise_id===e.id)&&!query.data?.logs.some(l=>l.exercise_id===e.id));
 },enabled:query.isSuccess});
 return <section className="space-y-4 border-b border-border pb-6" aria-label="Viktprogression">
  <h2 className="flex items-center gap-2 text-lg font-semibold"><TrendingUp className="h-5 w-5"/>Viktprogression</h2>
  <div className="space-y-2 rounded-md border border-border bg-muted/30 p-3 text-sm">
   <p>Nya block använder vanlig RPE-stegring som standard. Push ersätter huvudlyftets vanliga ordination endast när du väljer ”Använd push i detta block” i generatorn. Startvikten är samma tills genomförda set ger underlag för nästa steg; det är inte en förplanerad veckovis viktökning.</p>
   <p><strong>RPE-start:</strong> första setet på startvikten. Atleten höjer senare set om de är för lätta, behåller vid mål-RPE och sänker om de är för tunga.</p>
   <p><strong>Fast procent:</strong> samma vikt på alla huvudset. Atleten ska inte höja mellan seten; RPE-taket styr när vikten behöver sänkas.</p>
   <p className="text-muted-foreground">Avstängt lyft följer det vanliga programmet. Sparade program ändras inte av detta coachval. Push ändrar inte EAk-basvärdet och används inte i toppning, avlastning eller intrappning.</p>
  </div>
  {query.isLoading&&<p className="text-sm text-muted-foreground">Laddar…</p>}
  {query.isError&&<p role="alert" className="text-sm text-destructive">Kunde inte läsa viktprogressionen.</p>}
  {query.data&&PUSH_LIFTS.map(lift=>{const row=query.data.states.find(s=>s.lift===lift);const name=lift==="squat"?"Back squat":lift==="bench"?"Bench press":lift==="sumo"?"Sumo deadlift":"Conventional deadlift";return <PushSettings key={`${lift}-${row?.version??"new"}`} athleteId={athleteId} lift={lift} row={row} baseline={lookupBaseline(query.data.baselines,name)??0}/>;})}
  {pending.data?.map(e=><div key={e.id} className="space-y-2 border-t border-border pt-3"><h3 className="font-medium">{e.exercise} · huvudpass att avsluta</h3><FinishPushButton exerciseId={e.id} exerciseName={e.exercise}/></div>)}
  {query.data&&query.data.logs.length>0&&<div className="divide-y divide-border">{query.data.logs.map(log=><div key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{PUSH_LABELS[log.lift as PushLift]??log.lift} · {pushDecisionLabels[log.decision]??"Bedömning"} · {Number(log.plan_e1rm_before).toFixed(2)} → {Number(log.plan_e1rm_after).toFixed(2)} kg</p><p className="text-muted-foreground">{reasons[log.reason]??log.reason} · {log.created_at.slice(0,10)}{log.undone_at?" · Ångrat":""}</p></div>{!log.undone_at&&<Button size="icon" variant="outline" title="Ångra beslut" aria-label="Ångra beslut" disabled={reverse.isPending} onClick={()=>reverse.mutate(log.id)}><Undo2 className="h-4 w-4"/></Button>}</div>)}</div>}
 </section>;
}
function PushSettings({athleteId,lift,row,baseline}:{athleteId:string;lift:PushLift;row?:State;baseline:number}) {
 const qc=useQueryClient();const save=useServerFn(savePushSettings);
 const [enabled,setEnabled]=useState(row?.enabled??false);const [plan,setPlan]=useState(String(row?.plan_e1rm??(baseline||"")));const [step,setStep]=useState(String(row?.step_pct??PUSH_STEPS[lift]));const [sets,setSets]=useState(String(row?.main_sets??4));const [reps,setReps]=useState(String(row?.main_reps??5));const [rpe,setRpe]=useState(String(row?.main_rpe??7.5));const [micro,setMicro]=useState(row?.rounding_kg===1.25);
 const [pushType,setPushType]=useState<"rpe"|"percent">(row?.push_type==="percent"?"percent":"rpe");const [pct,setPct]=useState(String(row?.main_pct??80));const [cap,setCap]=useState(String(row?.rpe_cap??9));
 const pctKg=Number(plan)>0&&Number(pct)>0?pushPctWeightKg(Number(plan),Number(pct),micro?1.25:2.5):null;
 const mutation=useMutation({mutationFn:(resume:boolean)=>save({data:{athleteId,lift,enabled,plan:Number(plan),step:Number(step),sets:Number(sets),reps:Number(reps),rpe:Number(rpe),rounding:micro?1.25:2.5,resume,pushType,pct:pushType==="percent"?Number(pct):null,rpeCap:Number(cap)||9}}),onSuccess:()=>{qc.invalidateQueries({queryKey:["push-state",athleteId]});qc.invalidateQueries({queryKey:["push-state-generator",athleteId]});toast.success("Coachval sparat för nästa genererade block");},onError:(e:Error)=>toast.error(e.message)});
 return <div className="space-y-3 border-t border-border pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{PUSH_LABELS[lift]}</h3><Switch checked={enabled} onCheckedChange={setEnabled} aria-label={`Push ${PUSH_LABELS[lift]}`} disabled={mutation.isPending}/></div>
 <p className="text-xs text-muted-foreground">{enabled ? "Push valt – spara för att använda valet i nästa generering." : "Push av – lyftet följer det vanliga programmet."}</p>
 <div className="flex flex-wrap items-center gap-3 text-sm"><Label htmlFor={`push-type-${lift}`}>Push-typ</Label><select id={`push-type-${lift}`} className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={pushType} onChange={e=>setPushType(e.target.value as "rpe"|"percent")}><option value="rpe">RPE-start (fast första set)</option><option value="percent">Fast procent (alla huvudset samma vikt)</option></select></div>
 {pushType==="percent"&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-5"><div className="space-y-1"><Label htmlFor={`push-${lift}-pct`}>Procent av beräkningsmax</Label><Input id={`push-${lift}-pct`} type="number" step={0.5} min={50} max={95} value={pct} onChange={e=>setPct(e.target.value)}/></div><div className="space-y-1"><Label htmlFor={`push-${lift}-cap`}>RPE-tak</Label><Input id={`push-${lift}-cap`} type="number" step={0.5} min={6} max={10} value={cap} onChange={e=>setCap(e.target.value)}/></div><p className="col-span-2 self-end text-sm sm:col-span-3">{sets} × {reps} @ {String(pct).replace(".",",")} % = <span className="font-semibold">{pctKg!=null?`${String(pctKg).replace(".",",")} kg`:"—"}</span> på alla huvudset. Set över RPE-taket eller missade reps räknas som miss.</p></div>}
 <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{([["Beräkningsmax (kg)",plan,setPlan],["Steg (%)",step,setStep],["Huvudset",sets,setSets],["Reps",reps,setReps],...(pushType==="rpe"?[["Mål-RPE",rpe,setRpe]]:[])] as Array<[string,string,(v:string)=>void]>).map(([label,value,setter])=><div key={String(label)} className="space-y-1"><Label title={label==="Beräkningsmax (kg)"?"Underlag för startvikter. Följer baslinjen när du ändrar den; push höjer bara beräkningsmax, aldrig EAk-baslinjen.":undefined} htmlFor={`push-${lift}-${label}`}>{String(label)}</Label><Input id={`push-${lift}-${label}`} type="number" step={label==="Mål-RPE"?0.5:label==="Steg (%)"?0.25:1} value={String(value)} onChange={e=>(setter as (v:string)=>void)(e.target.value)}/></div>)}</div>
 <p className="text-xs text-muted-foreground">{baseline>0?`Baslinje ${String(baseline).replace(".",",")} kg. `:""}Ändrar du baslinjen följer beräkningsmax med. Push höjer bara beräkningsmax.</p>
 <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm"><Checkbox checked={micro} onCheckedChange={v=>setMicro(v===true)}/>Mikroplattor · 1,25 kg</label><Button size="sm" variant="outline" disabled={mutation.isPending||Number(plan)<=0} onClick={()=>mutation.mutate(false)}><Save className="mr-2 h-4 w-4"/>Spara {PUSH_LABELS[lift]}</Button></div>
 {row?.paused_reason&&<div className="flex flex-wrap items-center gap-3 text-sm"><span>{reasons[row.paused_reason]??row.paused_reason}</span><Button size="sm" variant="outline" onClick={()=>mutation.mutate(true)} disabled={mutation.isPending}>Släpp coachpausen</Button></div>}
 </div>;
}

export function FinishPushButton({exerciseId,exerciseName="huvudlyftet",ready=true}:{exerciseId:string;exerciseName?:string;ready?:boolean}) {
 const finish=useServerFn(finishPushExposure);const qc=useQueryClient();const [result,setResult]=useState("");
 const [outcome,setOutcome]=useState<"protocol_reduction"|"fatigue_stop"|null>(null);
 const mutation=useMutation({mutationFn:()=>finish({data:{exerciseId,outcome}}),onSuccess:r=>{setResult(`${pushDecisionLabels[r.decision]??"Bedömning sparad"} · ${reasons[r.reason]??r.reason}${r.decision==="push"?". Kommande opublicerade startvikter räknas om; publicerade pass granskas av coachen.":""}`);qc.invalidateQueries({queryKey:["push-state"]});qc.invalidateQueries({queryKey:["push-pending"]});qc.invalidateQueries({queryKey:["athlete-plan"]});qc.invalidateQueries({queryKey:["today-crossweek-sessions"]});},onError:(e:Error)=>toast.error(e.message)});
 return <div className="space-y-2"><p className="text-xs text-muted-foreground">Klar med lyftet? Kryssa bara i om något av detta hände, annars tryck direkt på knappen.</p><div className="flex flex-wrap gap-3 text-sm"><label className="flex items-center gap-2"><Checkbox checked={outcome==="protocol_reduction"} onCheckedChange={v=>setOutcome(v===true?"protocol_reduction":null)}/>Planen sa att vikten skulle sänkas mellan seten</label><label className="flex items-center gap-2"><Checkbox checked={outcome==="fatigue_stop"} onCheckedChange={v=>setOutcome(v===true?"fatigue_stop":null)}/>Jag hoppade över set för att jag var för trött</label></div><Button className="h-auto whitespace-normal text-left" variant="outline" disabled={mutation.isPending||(!ready&&outcome==null)} onClick={()=>mutation.mutate()}><CheckResultIcon/>Avsluta {exerciseName}</Button>{result&&<p role="status" className="text-sm text-muted-foreground">{result}</p>}</div>;
}
function CheckResultIcon(){return <TrendingUp className="mr-2 h-4 w-4"/>;}