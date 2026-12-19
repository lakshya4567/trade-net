import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, ImagePlus, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/site/bits";
import { dateTime, errorMessage } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard/messages")({
  validateSearch: (search: Record<string, unknown>): { c?: string } => {
    const c = search["c"];
    return typeof c === "string" && /^[0-9a-f-]{36}$/i.test(c) ? { c } : {};
  },
  component: Messages,
});

function Thread({ conversationId, userId }: { conversationId: string; userId: string }) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, () => {
        void queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [conversationId, queryClient]);
  const { data: messages } = useQuery({
    queryKey: ["messages", conversationId],
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("*").eq("conversation_id", conversationId).order("created_at").limit(500);
      if (error) throw new Error(error.message);
      return Promise.all(data.map(async (message) => {
        if (!message.attachment_path) return { ...message, attachmentUrl: null };
        const { data: signed } = await supabase.storage.from("message-attachments").createSignedUrl(message.attachment_path, 3600);
        return { ...message, attachmentUrl: signed?.signedUrl ?? null };
      }));
    },
  });
  const count = messages?.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
    if (count > 0) void supabase.rpc("mark_conversation_read", { _conversation: conversationId }).then(() => queryClient.invalidateQueries({ queryKey: ["unread-count"] }));
  }, [count, conversationId, queryClient]);

  const send = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: userId, body: text });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setBody("");
      await queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const sendPhoto = useMutation({
    mutationFn: async (file: File) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
      if (file.size > 5 * 1024 * 1024) throw new Error("Images must be 5 MB or smaller.");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-100) || "photo";
      const path = `${conversationId}/${userId}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("message-attachments").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error(uploadError.message);
      const { error } = await supabase.from("messages").insert({ conversation_id: conversationId, sender_id: userId, body: body.trim() || "Photo attachment", attachment_path: path });
      if (error) {
        await supabase.storage.from("message-attachments").remove([path]);
        throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      setBody("");
      if (photoInput.current) photoInput.current.value = "";
      await queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Photo sent.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = body.trim();
    if (text) send.mutate(text);
  };

  return (
    <div className="flex h-[65vh] flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
        {count === 0 ? <p className="text-center text-muted-foreground">No messages yet. Say hello.</p> : null}
        {(messages ?? []).map((message) => {
          const mine = message.sender_id === userId;
          return (
            <div key={message.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[80%] rounded-3xl px-4 py-2.5", mine ? "bg-primary text-primary-foreground" : "bg-foreground/8")}>
                <p className="whitespace-pre-line break-words">{message.body}</p>
                {message.attachment_path ? (message.attachmentUrl ? <a href={message.attachmentUrl} target="_blank" rel="noreferrer" className="mt-2 block"><img src={message.attachmentUrl} alt="Message attachment" loading="lazy" className="max-h-64 max-w-full rounded-xl object-contain" /></a> : <p className="mt-2 text-xs opacity-70">Photo unavailable</p>) : null}
                <p className={cn("mt-1 flex items-center justify-end gap-1 text-xs", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>
                  {dateTime(message.created_at)}
                  {mine ? (message.read_at ? <CheckCheck className="size-3.5" aria-label="Read" /> : <Check className="size-3.5" aria-label="Sent" />) : null}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 border-t border-border p-4">
        <Input value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} placeholder="Write a message" aria-label="Message" />
        <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a photo" onChange={(event) => { const file = event.target.files?.[0]; if (file) sendPhoto.mutate(file); }} />
        <Button type="button" variant="glass" size="icon" aria-label="Attach photo" disabled={sendPhoto.isPending} onClick={() => photoInput.current?.click()}><ImagePlus /></Button>
        <Button type="submit" size="icon" aria-label="Send message" disabled={send.isPending || !body.trim()}><Send /></Button>
      </form>
      <p className="px-4 pb-3 text-xs text-muted-foreground">Photos: JPG, PNG, or WebP · maximum 5 MB. Attachments are private to conversation members.</p>
    </div>
  );
}

function Messages() {
  const { c } = Route.useSearch();
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`conversation-updates:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["conversations", userId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);
  const { data: conversations, isPending } = useQuery({
    queryKey: ["conversations", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations").select("*").or(`user_a.eq.${userId},user_b.eq.${userId}`).order("last_message_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      const ids = data.flatMap((row) => (row.listing_id ? [row.listing_id] : []));
      const { data: listings } = ids.length ? await supabase.from("listings").select("id, title").in("id", ids) : { data: [] };
      const titles = new Map((listings ?? []).map((listing) => [listing.id, listing.title]));
      return data.map((row) => ({ ...row, other: row.user_a === userId ? row.user_b : row.user_a, title: row.listing_id ? titles.get(row.listing_id) : undefined }));
    },
  });
  const names = useNames((conversations ?? []).map((conversation) => conversation.other));
  const selected = conversations?.find((conversation) => conversation.id === c);

  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-bold">Messages</h1>
      {isPending ? <p className="text-muted-foreground">Loading…</p> : null}
      {conversations && conversations.length === 0 ? (
        <EmptyState title="No conversations yet" body="Use Message owner on a listing to start one." action={<Button asChild><Link to="/marketplace">Browse the marketplace</Link></Button>} />
      ) : null}
      {conversations && conversations.length > 0 ? (
        <div className="glass grid overflow-hidden rounded-3xl md:grid-cols-[18rem_minmax(0,1fr)]">
          <ul className={cn("divide-y divide-border border-border md:border-r", selected ? "hidden md:block" : "block")}>
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <Link
                  to="/dashboard/messages"
                  search={{ c: conversation.id }}
                  className={cn("block px-5 py-4 hover:bg-foreground/5", conversation.id === c && "bg-primary/10")}
                >
                  <p className="truncate font-semibold">{nameOf(names.data, conversation.other)}</p>
                  <p className="truncate text-sm text-muted-foreground">{conversation.title ?? "General conversation"}</p>
                </Link>
              </li>
            ))}
          </ul>
          <div className={cn(selected ? "block" : "hidden md:block")}>
            {selected ? (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{nameOf(names.data, selected.other)}</p>
                    {selected.listing_id ? (
                      <Link to="/listing/$id" params={{ id: selected.listing_id }} className="block truncate text-sm text-primary hover:underline">{selected.title ?? "View listing"}</Link>
                    ) : null}
                  </div>
                  <Button asChild variant="ghost" size="sm" className="md:hidden"><Link to="/dashboard/messages">Back</Link></Button>
                </div>
                <Thread key={selected.id} conversationId={selected.id} userId={userId} />
              </>
            ) : (
              <p className="p-10 text-center text-muted-foreground">Choose a conversation.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
