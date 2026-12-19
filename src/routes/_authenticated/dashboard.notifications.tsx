import { useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/bits";
import { dateTime, errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard/notifications")({ component: Notifications });

function Notifications() {
  const { userId } = Route.useRouteContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
        void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);
  const { data, isPending } = useQuery({
    queryKey: ["notifications", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    await queryClient.invalidateQueries({ queryKey: ["unread-count"] });
  };
  const markRead = useMutation({
    mutationFn: async (id: string | null) => {
      const query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
      const { error } = await (id ? query.eq("id", id) : query);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(errorMessage(error)),
  });
  const open = (id: string, link: string | null, unread: boolean) => {
    if (unread) markRead.mutate(id);
    if (link && link.startsWith("/") && !link.startsWith("//")) void router.navigate({ href: link });
  };
  const unread = (data ?? []).filter((row) => row.read_at === null).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-bold">Notifications</h1>
        {unread > 0 ? <Button variant="glass" onClick={() => markRead.mutate(null)}>Mark all as read</Button> : null}
      </header>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {data && data.length === 0 ? <EmptyState title="You're all caught up" body="Offers, auction activity, messages and trade updates will appear here." /> : null}
      <ul className="space-y-2">
        {(data ?? []).map((row) => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => open(row.id, row.link, row.read_at === null)}
              className={cn("w-full rounded-2xl border px-5 py-4 text-left transition-colors hover:border-primary/50", row.read_at === null ? "border-primary/40 bg-primary/8" : "border-border")}
            >
              <span className="flex items-center gap-2 font-semibold">
                {row.read_at === null ? <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" /> : null}
                {row.title}
              </span>
              {row.body ? <span className="mt-1 block text-muted-foreground">{row.body}</span> : null}
              <span className="mt-1 block text-sm text-muted-foreground">{dateTime(row.created_at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
