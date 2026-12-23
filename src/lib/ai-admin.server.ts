// Server-only AI admin: chat loop with tool calling over the action registry.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import { ACTIONS, actionSpecs, runAction } from "./ai-admin-actions.server";
import { generateChatCompletion, generateImage as sdkGenerateImage, type GeminiChatFields, type GeminiChatMessage } from "@lovable.dev/ai-gateway";
import { validateAction } from "./ai-admin-validation";
import { getSettings } from "./settings.server";

const supabaseAdmin = _admin as any;
const SYSTEM = `You are the AI Admin of TapStar, a Telegram tap-to-earn mini app (tapping coin, energy, boosts, quests with proofs, daily check-in, referrals, leaderboard, arcade games, Stars/TON withdrawals, AdsGram + Monetag rewarded ads).
You act on behalf of the app owner. Use tools to read and change data — never invent results. Look players up before changing them when unsure.
For images, call generate_image with a vivid prompt describing TapStar's look: dark navy background, glowing gold coin with "$", orange/gold gradients, glassy cards, energetic game style.
For video requests, explain that you can produce a storyboard + key frames (generate images per scene) since live video generation is not available here.
Never invent users, referrals or ad clicks. Never help hide payout features from moderators. Normal gameplay cannot be gated by ads. Images cost money and require confirmation. You cannot change app code or publish it.
Keep replies short and clear. Report numbers exactly.`;

async function generateImage(prompt: string): Promise<string> {
  const json = await sdkGenerateImage({ model: "openai/gpt-image-2.5-sunburst", prompt, size: "1024x1024" });
  const b64 = json?.data?.[0]?.b64_json;
  if (!b64) throw new Error("The image model returned no image.");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.png`;
  let up = await supabaseAdmin.storage.from("ai-media").upload(path, bytes, { contentType: "image/png" });
  if (up.error && /not found/i.test(up.error.message)) {
    await supabaseAdmin.storage.createBucket("ai-media", { public: true });
    up = await supabaseAdmin.storage.from("ai-media").upload(path, bytes, { contentType: "image/png" });
  }
  if (up.error) throw new Error(up.error.message);
  const url = supabaseAdmin.storage.from("ai-media").getPublicUrl(path).data.publicUrl as string;
  return url as string;
}

async function save(adminId: number, role: string, content: string, meta?: unknown) {
  const { error } = await supabaseAdmin.from("ai_admin_messages").insert({ admin_telegram_id: adminId, role, content, meta: meta ?? null } as never);
  if (error) throw new Error(error.message);
}

export async function history(adminId: number) {
  const { data, error } = await supabaseAdmin
    .from("ai_admin_messages")
    .select("id, role, content, meta, created_at")
    .eq("admin_telegram_id", adminId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  const { data: actions, error: actionError } = await supabaseAdmin.from("ai_admin_actions").select("id,result").eq("admin_telegram_id", adminId).order("created_at", { ascending: false }).limit(200);
  if (actionError) throw new Error(actionError.message);
  const statuses = new Map((actions ?? []).map((a: { id: string; result: { status?: string } }) => [a.id, a.result?.status ?? "pending"]));
  return (data ?? []).reverse().map((m: any) => ({ ...m, meta: m.meta ? { ...m.meta, pending: (m.meta.pending ?? []).map((a: { id: string }) => ({ ...a, status: statuses.get(a.id) ?? "unavailable" })) } : null }));
}

export async function clearHistory(adminId: number) {
  const { error } = await supabaseAdmin.from("ai_admin_messages").delete().eq("admin_telegram_id", adminId);
  if (error) throw new Error(error.message);
}

export async function chat(adminId: number, text: string) {
  const settings: any = await getSettings(true);
  if (settings.ai_admin_enabled === false) throw new Error("AI admin is switched off in settings.");
  const autonomous = false;

  await save(adminId, "user", text);
  const past = await history(adminId);
  const messages: GeminiChatMessage[] = [
    { role: "system", content: SYSTEM + (autonomous ? "" : "\nData-changing actions are queued for the owner to confirm; tell them to tap Confirm.") },
    ...past.filter((m: any) => m.role === "user" || m.role === "assistant").slice(-20).map((m: any) => ({ role: m.role, content: m.content })),
  ];
  const tools: GeminiChatFields["tools"] = [
    ...actionSpecs(),
    {
      type: "function",
      function: {
        name: "generate_image",
        description: "Generate a promo image, banner, icon or video key frame for TapStar.",
        parameters: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] },
      },
    },
  ];

  const images: string[] = [];
  const pending: { id: string; action: string; args: unknown }[] = [];
  const done: { action: string; ok: boolean }[] = [];

  for (let step = 0; step < 50; step++) {
    const json = await generateChatCompletion({ model: "google/gemini-3.8-flash", messages, tools });
    const msg = json?.choices?.[0]?.message;
    if (!msg) throw new Error("AI returned an empty reply.");
    const calls = msg.tool_calls ?? [];
    if (!calls.length) {
      const reply = String(msg.content ?? "").trim() || "Done.";
      const meta = { images, pending, done };
      await save(adminId, "assistant", reply, meta);
      return { reply, ...meta };
    }
    messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: calls, ...(msg.reasoning_details ? { reasoning_details: msg.reasoning_details } : {}) });
    for (const c of calls) {
      const name = c.function?.name as string;
      let args: any = {};
      try { args = JSON.parse(c.function?.arguments || "{}"); } catch { /* keep empty */ }
      let result: unknown;
      try {
        if (name === "generate_image" || ACTIONS[name]?.destructive) {
          args = validateAction(name, args, adminId);
          const { data, error } = await supabaseAdmin
            .from("ai_admin_actions")
            .insert({ admin_telegram_id: adminId, action: name, args, ok: false, result: { status: "pending" } } as never)
            .select("id")
            .single();
          if (error || !data) throw new Error(error?.message ?? "Could not queue confirmation.");
          pending.push({ id: data.id, action: name, args });
          result = { queued_for_confirmation: true };
        } else {
          result = await runAction(name, args, adminId);
          if (ACTIONS[name]?.destructive) {
            await supabaseAdmin.from("ai_admin_actions").insert({ admin_telegram_id: adminId, action: name, args, ok: true, result } as never);
          }
          done.push({ action: name, ok: true });
        }
      } catch (e) {
        result = { error: (e as Error).message };
        done.push({ action: name, ok: false });
      }
      messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(result).slice(0, 12000) });
    }
  }
  const reply = "I stopped after many steps — please narrow the request.";
  await save(adminId, "assistant", reply, { images, pending, done });
  return { reply, images, pending, done };
}

export async function resolvePending(adminId: number, actionId: string, approve: boolean) {
  const { data: row, error } = await supabaseAdmin.rpc("claim_ai_admin_action", { p_admin: adminId, p_action: actionId, p_approve: approve });
  if (error || !row) throw new Error(error?.message ?? "Action not found.");
  if (!approve) return { ok: true, status: "rejected" };
  try {
    const result = row.action === "generate_image" ? { image: await generateImage(String(validateAction(row.action, row.args, adminId).prompt)) } : await runAction(row.action, row.args, adminId);
    await supabaseAdmin.from("ai_admin_actions").update({ ok: true, result: { status: "done", ...result } } as never).eq("id", actionId);
    await save(adminId, "assistant", `Done: ${row.action.replace(/_/g, " ")}.`, "image" in result ? { images: [result.image] } : null);
    return { ok: true, status: "done", result };
  } catch (e) {
    await supabaseAdmin.from("ai_admin_actions").update({ ok: false, result: { status: "failed", error: (e as Error).message } } as never).eq("id", actionId);
    throw e;
  }
}
