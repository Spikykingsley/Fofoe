// Server-only task eligibility engine.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import type { TaskRow } from "./settings-types";

const supabaseAdmin = _admin as any;

export type UserTaskRow = {
  id: string;
  profile_id: string;
  task_id: string;
  completed_at: string;
  status: "approved" | "pending" | "rejected";
  proof_url: string | null;
  proof_text: string | null;
  review_note: string | null;
};

export type TaskState = {
  completions: number;
  pending: boolean;
  locked_reason: string | null;
  next_available_at: string | null;
  slots_left: number | null;
  last_status: string | null;
  review_note: string | null;
};

function startOfTodayUTC() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
}

/** Determine whether a user may complete this task right now. */
export function evaluateTask(task: TaskRow, rows: UserTaskRow[]): TaskState {
  const mine = rows.filter((r) => r.task_id === task.id);
  const counted = mine.filter((r) => r.status !== "rejected");
  const pending = mine.some((r) => r.status === "pending");
  const last = mine.length
    ? mine.reduce((a, b) => (a.completed_at > b.completed_at ? a : b))
    : null;

  const state: TaskState = {
    completions: counted.length,
    pending,
    locked_reason: null,
    next_available_at: null,
    slots_left:
      task.max_total_completions > 0
        ? Math.max(0, task.max_total_completions - task.total_completions)
        : null,
    last_status: last?.status ?? null,
    review_note: last?.review_note ?? null,
  };

  const now = Date.now();
  if (task.starts_at && now < new Date(task.starts_at).getTime()) {
    state.locked_reason = "Not started yet";
    return state;
  }
  if (task.ends_at && now > new Date(task.ends_at).getTime()) {
    state.locked_reason = "Expired";
    return state;
  }
  if (task.max_total_completions > 0 && task.total_completions >= task.max_total_completions) {
    state.locked_reason = "Fully claimed";
    return state;
  }
  if (pending) {
    state.locked_reason = "Awaiting review";
    return state;
  }
  if (task.max_completions_per_user > 0 && counted.length >= task.max_completions_per_user) {
    state.locked_reason = "Completed";
    return state;
  }
  if (task.frequency === "once" && counted.length >= 1) {
    state.locked_reason = "Completed";
    return state;
  }
  if (task.frequency === "daily") {
    const since = startOfTodayUTC();
    if (counted.some((r) => r.completed_at >= since)) {
      state.locked_reason = "Done today";
      const t = new Date(since);
      t.setUTCDate(t.getUTCDate() + 1);
      state.next_available_at = t.toISOString();
      return state;
    }
  }
  if (task.cooldown_minutes > 0 && last) {
    const ready = new Date(last.completed_at).getTime() + task.cooldown_minutes * 60_000;
    if (now < ready) {
      state.locked_reason = "Cooling down";
      state.next_available_at = new Date(ready).toISOString();
      return state;
    }
  }
  return state;
}

/** Upload a base64 data URL proof screenshot; returns the storage path. */
export async function uploadProof(profileId: string, dataUrl: string): Promise<string> {
  const match = /^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i.exec(dataUrl);
  if (!match) throw new Error("Proof must be a PNG, JPG or WebP image.");
  const contentType = match[1];
  const bytes = Buffer.from(match[3], "base64");
  if (bytes.byteLength > 4 * 1024 * 1024) throw new Error("Screenshot must be under 4MB.");
  const ext = contentType.split("/")[1].replace("jpeg", "jpg");
  const path = `${profileId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from("task-proofs")
    .upload(path, bytes, { contentType, upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

export async function signProof(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabaseAdmin.storage
    .from("task-proofs")
    .createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
