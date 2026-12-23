import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "./admin.server";
import { chat, clearHistory, history, resolvePending } from "./ai-admin.server";

export const aiAdminHistory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    const me = await requireAdmin(data.initData);
    return { messages: await history(me.id) };
  });

export const aiAdminChat = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string().min(1), text: z.string().min(1).max(4000) }).parse(d))
  .handler(async ({ data }) => {
    const me = await requireAdmin(data.initData);
    return chat(me.id, data.text);
  });

export const aiAdminResolve = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string().min(1), action_id: z.string().uuid(), approve: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const me = await requireAdmin(data.initData);
    return resolvePending(me.id, data.action_id, data.approve);
  });

export const aiAdminClear = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    const me = await requireAdmin(data.initData);
    await clearHistory(me.id);
    return { ok: true };
  });
