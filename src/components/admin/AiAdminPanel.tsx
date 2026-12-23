import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bot, Check, Loader2, Send, Trash2, X } from "lucide-react";
import { aiAdminChat, aiAdminClear, aiAdminHistory, aiAdminResolve } from "@/lib/ai-admin.functions";

type Pending = { id: string; action: string; args: unknown };
type Msg = { id?: string; role: string; content: string; meta?: { images?: string[]; pending?: Pending[] } | null };

const SUGGESTIONS = [
  "Show me today's stats",
  "Give @pocketsure 5000 coins",
  "Create 10 players with 20k–80k coins",
  "Add a daily quest: join our channel, 2000 coins",
  "Generate a promo banner for TapStar",
];

export function AiAdminPanel({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [local, setLocal] = useState<Msg[]>([]);
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);

  const hist = useQuery({
    queryKey: ["ai-admin-history", initData],
    queryFn: () => aiAdminHistory({ data: { initData } }),
    retry: 1,
    staleTime: 30_000,
  });
  const messages: Msg[] = [...((hist.data?.messages as Msg[]) ?? []), ...local];

  const send = useMutation({
    mutationFn: (t: string) => aiAdminChat({ data: { initData, text: t } }),
    onMutate: (t) => setLocal((l) => [...l, { role: "user", content: t }]),
    onSuccess: (r) =>
      setLocal((l) => [...l, { role: "assistant", content: r.reply, meta: { images: r.images, pending: r.pending as Pending[] } }]),
    onError: (e: Error) => {
      toast.error(e.message);
      setLocal((l) => [...l, { role: "assistant", content: `⚠️ ${e.message}` }]);
    },
  });

  const resolve = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => aiAdminResolve({ data: { initData, action_id: v.id, approve: v.approve } }),
    onSuccess: (r, v) => {
      setResolved((s) => ({ ...s, [v.id]: r.status }));
      toast.success(r.status === "done" ? "Action completed." : "Action cancelled.");
      qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clear = useMutation({
    mutationFn: () => aiAdminClear({ data: { initData } }),
    onSuccess: () => { setLocal([]); qc.invalidateQueries({ queryKey: ["ai-admin-history"] }); },
  });

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, send.isPending]);

  function submit(t = text) {
    const v = t.trim();
    if (!v || send.isPending) return;
    setText("");
    send.mutate(v);
  }

  return (
    <div className="flex h-[calc(100vh-190px)] flex-col rounded-md border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border p-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><Bot className="h-4 w-4" /></div>
        <div className="flex-1"><p className="text-sm font-bold">AI Admin</p><p className="text-[10px] text-muted-foreground">Ask it to change anything. Data changes wait for your confirm.</p></div>
        <button onClick={() => clear.mutate()} aria-label="Clear chat" className="rounded-md p-2 text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {hist.isPending && <p className="text-center text-xs text-muted-foreground">Loading chat…</p>}
        {hist.isError && <p className="text-center text-xs text-destructive">{(hist.error as Error).message}</p>}
        {!hist.isPending && messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Try:</p>
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => submit(s)} className="block w-full rounded-md border border-border bg-background px-3 py-2 text-left text-xs">{s}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id ?? i} className={m.role === "user" ? "flex justify-end" : ""}>
            <div className={m.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground" : "max-w-[95%] text-sm text-foreground whitespace-pre-wrap"}>
              {m.content}
              {m.meta?.images?.map((src) => (
                <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt="AI generated" className="mt-2 w-full rounded-md" /></a>
              ))}
              {m.meta?.pending?.map((p) => {
                const st = resolved[p.id];
                return (
                  <div key={p.id} className="mt-2 rounded-md border border-primary/40 bg-background p-2">
                    <p className="text-xs font-bold capitalize">{p.action.replace(/_/g, " ")}</p>
                    <pre className="mt-1 max-h-32 overflow-auto text-[10px] text-muted-foreground">{JSON.stringify(p.args, null, 1)}</pre>
                    {st ? (
                      <p className="mt-1 text-[11px] font-bold text-primary">{st === "done" ? "Completed" : "Cancelled"}</p>
                    ) : (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button onClick={() => resolve.mutate({ id: p.id, approve: false })} className="flex items-center justify-center gap-1 rounded-md bg-destructive/15 py-1.5 text-xs font-bold text-destructive"><X className="h-3 w-3" />Cancel</button>
                        <button onClick={() => resolve.mutate({ id: p.id, approve: true })} disabled={resolve.isPending} className="flex items-center justify-center gap-1 rounded-md bg-primary py-1.5 text-xs font-bold text-primary-foreground"><Check className="h-3 w-3" />Confirm</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {send.isPending && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Working…</div>}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex gap-2 border-t border-border p-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
          rows={1}
          placeholder="Tell the AI what to do…"
          className="min-w-0 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none"
        />
        <button type="submit" disabled={!text.trim() || send.isPending} aria-label="Send" className="rounded-md bg-primary px-3 text-primary-foreground disabled:opacity-40"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
