import { supabase } from "@/integrations/supabase/client";

/** Sets saved while offline wait here and are sent when the connection returns. */
const KEY = "setpoint.pendingLogs.v1";
export type PendingLog = Record<string, unknown> & { athlete_id: string; date: string; _pid: string; _at: string };

function read(): PendingLog[] {
  if (typeof window === "undefined") return [];
  try { const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function write(rows: PendingLog[]) { window.localStorage.setItem(KEY, JSON.stringify(rows)); window.dispatchEvent(new Event("pending-logs")); }

export function isNetworkError(e: { message?: string } | null | undefined): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(e?.message ?? "");
}

export function pendingLogs(athleteId: string, date?: string): PendingLog[] {
  return read().filter((r) => r.athlete_id === athleteId && (!date || r.date === date));
}

/** Inserts rows; on a network failure keeps them locally. Returns whether they were queued. */
export async function insertLogsOrQueue(rows: Record<string, unknown>[]): Promise<{ queued: boolean }> {
  let error: { message?: string } | null = null;
  try { ({ error } = await supabase.from("training_logs").insert(rows as never)); }
  catch (e) { error = { message: e instanceof Error ? e.message : String(e) }; }
  if (!error) return { queued: false };
  if (!isNetworkError(error)) throw new Error(error.message ?? "Kunde inte spara setet.");
  const now = new Date().toISOString();
  write([...read(), ...rows.map((r, i) => ({ ...r, _pid: `${now}-${i}-${Math.random().toString(36).slice(2, 8)}`, _at: now } as PendingLog))]);
  return { queued: true };
}

/** Sends waiting sets. Returns how many were sent and dropped (rejected by the server). */
export async function flushPendingLogs(): Promise<{ sent: number; dropped: number }> {
  const queue = read();
  let sent = 0, dropped = 0;
  const keep: PendingLog[] = [];
  for (const row of queue) {
    const { _pid, _at, ...payload } = row; void _pid; void _at;
    const { error } = await supabase.from("training_logs").insert(payload as never);
    if (!error) sent++;
    else if (isNetworkError(error)) keep.push(row);
    else dropped++;
  }
  if (sent || dropped) write(keep);
  return { sent, dropped };
}
