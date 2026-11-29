import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { sv } from "date-fns/locale";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Week = { id: string; week_index: number; week_start_date: string };

/** Moves a block (from a chosen week onward) to new dates. Logged weeks never move. */
export function ShiftBlockDates({ cycleId, athleteId, weeks }: { cycleId: string; athleteId: string; weeks: Week[] }) {
  const qc = useQueryClient();
  const sorted = [...weeks].sort((a, b) => a.week_index - b.week_index);
  const [open, setOpen] = useState(false);
  const [fromIdx, setFromIdx] = useState(0);
  const from = sorted.find((w) => w.week_index === fromIdx) ?? sorted[0];
  const [date, setDate] = useState("");
  const days = from && date ? differenceInCalendarDays(parseISO(date), parseISO(from.week_start_date)) : 0;

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("shift_mesocycle", { _cycle: cycleId, _from_week: from!.week_index, _days: days });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Blocket är flyttat ${Math.abs(days)} dagar ${days > 0 ? "framåt" : "bakåt"}.`);
      for (const k of [["mesocycle", cycleId], ["mesocycle-weeks", cycleId], ["mesocycles", athleteId]]) qc.invalidateQueries({ queryKey: k });
      qc.invalidateQueries();
      setOpen(false); setDate("");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (!sorted.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm"><CalendarClock className="mr-1 h-4 w-4" /> Flytta blocket</Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-3">
        <p className="text-sm font-medium">Flytta blocket till nya datum</p>
        <div className="space-y-1">
          <Label htmlFor="shift-from" className="text-xs">Från vecka</Label>
          <select id="shift-from" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={from?.week_index ?? 0} onChange={(e) => { setFromIdx(Number(e.target.value)); setDate(""); }}>
            {sorted.map((w, i) => <option key={w.id} value={w.week_index}>Vecka {i + 1} ({format(parseISO(w.week_start_date), "d MMM", { locale: sv })})</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="shift-date" className="text-xs">Ny startdag för den veckan</Label>
          <Input id="shift-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {days !== 0 && from && (
          <p className="text-xs text-muted-foreground">
            Vecka {sorted.indexOf(from) + 1} och alla senare veckor flyttas {Math.abs(days)} dagar {days > 0 ? "framåt" : "bakåt"}
            {" "}(sista veckan börjar {format(addDays(parseISO(sorted[sorted.length - 1]!.week_start_date), days), "d MMM", { locale: sv })}). Veckor med loggad träning går inte att flytta.
          </p>
        )}
        <Button className="w-full" size="sm" disabled={days === 0 || m.isPending} onClick={() => m.mutate()}>
          {m.isPending ? "Flyttar…" : "Flytta"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
