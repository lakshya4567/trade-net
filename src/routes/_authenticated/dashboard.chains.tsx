import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Pill } from "@/components/site/bits";
import { dateTime, errorMessage } from "@/lib/format";
import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/dashboard/chains")({ component: TradeChains });

type LegDraft = { listingId: string; receiverId: string };
type ChainRow = { id: string; title: string; note: string | null; creator_id: string; status: string; status_reason: string | null; created_at: string };
const STATUS: Record<string, string> = { forming: "Waiting for participants", active: "In progress", completed: "Completed", cancelled: "Cancelled", failed: "Could not complete" };

function TradeChains() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [legs, setLegs] = useState<LegDraft[]>([{ listingId: "", receiverId: "" }, { listingId: "", receiverId: "" }, { listingId: "", receiverId: "" }]);

  const { data: listings = [] } = useQuery({
    queryKey: ["chain-listings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("listings").select("id,title,owner_id,city,suggested_value").eq("kind", "standard").eq("status", "active").eq("is_demo", false).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(300);
      if (error) throw new Error(error.message);
      return data.filter((row) => row.owner_id);
    },
  });
  const { data: people = [] } = useQuery({
    queryKey: ["chain-people"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,display_name,city").neq("id", userId).order("display_name").limit(500);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const { data: chains = [], isPending } = useQuery({
    queryKey: ["trade-chains", userId],
    queryFn: async () => {
      const { data: ids, error: idsError } = await supabase.rpc("my_chain_ids");
      if (idsError) throw new Error(idsError.message);
      if (!ids.length) return [];
      const { data: rows, error } = await supabase.from("trade_chains").select("*").in("id", ids).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      const [members, chainLegs] = await Promise.all([
        supabase.from("trade_chain_members").select("chain_id,user_id,status").in("chain_id", ids),
        supabase.from("trade_chain_legs").select("id,chain_id,listing_id,giver_id,receiver_id,transaction_id,position").in("chain_id", ids).order("position"),
      ]);
      if (members.error) throw new Error(members.error.message);
      if (chainLegs.error) throw new Error(chainLegs.error.message);
      const listingIds = [...new Set(chainLegs.data.map((leg) => leg.listing_id))];
      const { data: itemRows, error: itemError } = listingIds.length ? await supabase.from("listings").select("id,title").in("id", listingIds) : { data: [], error: null };
      if (itemError) throw new Error(itemError.message);
      return rows.map((row) => ({
        ...row,
        members: members.data.filter((member) => member.chain_id === row.id),
        legs: chainLegs.data.filter((leg) => leg.chain_id === row.id).map((leg) => ({ ...leg, itemTitle: itemRows?.find((item) => item.id === leg.listing_id)?.title ?? "Unavailable item" })),
      }));
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const clean = legs.filter((leg) => leg.listingId && leg.receiverId);
      if (clean.length < 3) throw new Error("Add at least three exchanges.");
      if (clean.length !== legs.length) throw new Error("Complete every exchange row or remove it.");
      const payload = clean.map((leg) => ({ listing: leg.listingId, receiver: leg.receiverId }));
      const { data, error } = await supabase.rpc("create_chain", { _title: title.trim(), _note: note.trim(), _legs: payload as unknown as Json });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async () => {
      setTitle(""); setNote("");
      setLegs([{ listingId: "", receiverId: "" }, { listingId: "", receiverId: "" }, { listingId: "", receiverId: "" }]);
      await queryClient.invalidateQueries({ queryKey: ["trade-chains", userId] });
      toast.success("Trade chain created. Participants have been invited.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      const { data, error } = await supabase.rpc("respond_chain", { _chain: id, _accept: accept });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (status) => {
      await queryClient.invalidateQueries({ queryKey: ["trade-chains", userId] });
      toast.success(status === "active" ? "Everyone accepted. Your trade chain is now active." : status === "cancelled" ? "You declined the chain." : "Your response was saved.");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_chain", { _chain: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["trade-chains", userId] }); toast.success("Invitation withdrawn."); },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const listingOwners = useMemo(() => listings.reduce((map, item) => { map.set(item.id, item.owner_id); return map; }, new Map<string, string | null>()), [listings]);
  const selectedIds = legs.map((leg) => leg.listingId).filter(Boolean);
  const updateLeg = (index: number, patch: Partial<LegDraft>) => setLegs((current) => current.map((leg, i) => i === index ? { ...leg, ...patch } : leg));
  const personName = (id: string) => id === userId ? "You" : people.find((person) => person.id === id)?.display_name ?? "TradeNet member";

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Multi-party exchange</p>
        <h1 className="text-4xl font-bold">Trade chains</h1>
        <p className="max-w-3xl text-muted-foreground">Connect at least three members so each person gives one listed item and receives another. Every participant must accept before the chain starts.</p>
      </header>

      <section className="glass space-y-5 rounded-3xl p-6">
        <div><h2 className="text-2xl font-semibold">Create a trade chain</h2><p className="mt-1 text-sm text-muted-foreground">Choose a live listing for each exchange and the member who should receive it.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium">Chain name<Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="A three-way equipment exchange" /></label>
          <label className="space-y-2 text-sm font-medium">Note (optional)<Input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="Add context for participants" /></label>
        </div>
        <div className="space-y-3">
          {legs.map((leg, index) => {
            const ownerId = listingOwners.get(leg.listingId);
            return <div key={index} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-end">
              <label className="space-y-2 text-sm font-medium"><span>Exchange {index + 1} · Item</span><select value={leg.listingId} onChange={(event) => updateLeg(index, { listingId: event.target.value, receiverId: "" })} className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="">Select a live listing</option>{listings.filter((item) => !selectedIds.includes(item.id) || item.id === leg.listingId).map((item) => <option key={item.id} value={item.id}>{item.title}{item.city ? " · " + item.city : ""}</option>)}</select></label>
              <label className="space-y-2 text-sm font-medium"><span>Give this item to</span><select value={leg.receiverId} onChange={(event) => updateLeg(index, { receiverId: event.target.value })} className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"><option value="">Select recipient</option>{people.filter((person) => person.id !== ownerId).map((person) => <option key={person.id} value={person.id}>{person.display_name}{person.city ? " · " + person.city : ""}</option>)}</select></label>
              {legs.length > 3 ? <Button type="button" variant="ghost" onClick={() => setLegs((current) => current.filter((_, i) => i !== index))}>Remove</Button> : <span className="text-xs text-muted-foreground">Minimum 3</span>}
            </div>;
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="glass" disabled={legs.length >= 12} onClick={() => setLegs((current) => [...current, { listingId: "", receiverId: "" }])}>Add exchange</Button>
          <Button type="button" disabled={create.isPending || !title.trim() || legs.length < 3} onClick={() => create.mutate()}>Create chain &amp; invite members</Button>
        </div>
        <p className="text-xs text-muted-foreground">The secure TradeNet workflow checks that each participant both gives and receives an item, and prevents the same listing from appearing twice.</p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Your chains</h2>
        {isPending ? <p className="text-muted-foreground">Loading trade chains…</p> : null}
        {!isPending && chains.length === 0 ? <EmptyState title="No trade chains yet" body="Create a chain or wait for another member to invite you." /> : null}
        <div className="space-y-4">
          {chains.map((chain) => {
            const mine = chain.members.find((member) => member.user_id === userId);
            return <article key={chain.id} className="glass space-y-4 rounded-3xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-xl font-semibold">{chain.title}</h3><p className="text-sm text-muted-foreground">{dateTime(chain.created_at)} · {chain.members.length} participants</p></div><Pill tone={chain.status === "completed" ? "good" : chain.status === "forming" ? "gold" : chain.status === "failed" ? "bad" : "neutral"}>{STATUS[chain.status] ?? chain.status}</Pill></div>
              {chain.note ? <p className="text-sm text-muted-foreground">{chain.note}</p> : null}
              {chain.status_reason ? <p className="rounded-xl bg-foreground/[0.04] p-3 text-sm text-muted-foreground">{chain.status_reason}</p> : null}
              <div className="grid gap-3 md:grid-cols-2">{chain.legs.map((leg) => <div key={leg.id} className="rounded-2xl border border-border p-4"><p className="font-semibold">{leg.itemTitle}</p><p className="mt-1 text-sm text-muted-foreground">{personName(leg.giver_id)} gives to {personName(leg.receiver_id)}</p>{leg.transaction_id ? <Link className="mt-2 inline-block text-sm font-semibold text-primary hover:underline" to="/trade/$id" params={{ id: leg.transaction_id }}>Open exchange</Link> : null}</div>)}</div>
              <div className="flex flex-wrap gap-2">{chain.members.map((member) => <Pill key={member.user_id} tone={member.status === "accepted" ? "good" : member.status === "declined" ? "bad" : "neutral"}>{personName(member.user_id)} · {member.status}</Pill>)}</div>
              {chain.status === "forming" && mine?.status === "invited" ? <div className="flex flex-wrap gap-2"><Button disabled={respond.isPending} onClick={() => respond.mutate({ id: chain.id, accept: true })}>Accept invitation</Button><Button variant="glass" disabled={respond.isPending} onClick={() => respond.mutate({ id: chain.id, accept: false })}>Decline</Button></div> : null}
              {chain.status === "forming" && chain.creator_id === userId ? <Button variant="ghost" disabled={cancel.isPending} onClick={() => cancel.mutate(chain.id)}>Withdraw invitation</Button> : null}
            </article>;
          })}
        </div>
      </section>
    </div>
  );
}
