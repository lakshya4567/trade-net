import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill } from "@/components/site/bits";
import { STATUS_LABEL, TRADE_STATUS_LABEL, dateTime, errorMessage, inr } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";

type Work = () => PromiseLike<{ error: { message: string } | null }>;

/** Runs an admin action; the database checks the admin role again and records it in the audit log. */
export function useAdminAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ work }: { work: Work; done: string }) => {
      const { error } = await work();
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_data, variables) => {
      toast.success(variables.done);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

const ROW = "grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center";

export function ListingsPanel() {
  const action = useAdminAction();
  const [search, setSearch] = useState("");
  const { data } = useQuery({
    queryKey: ["admin", "listings", search],
    queryFn: async () => {
      let query = supabase.from("listings").select("id, title, status, kind, is_demo, owner_id, suggested_value, created_at").order("created_at", { ascending: false }).limit(50);
      const text = search.replace(/[,()%*\\"]/g, " ").trim();
      if (text) query = query.ilike("title", `%${text}%`);
      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const names = useNames((data ?? []).flatMap((row) => (row.owner_id ? [row.owner_id] : [])));
  const set = (id: string, status: "active" | "paused" | "removed") =>
    action.mutate({ work: () => supabase.rpc("admin_set_listing_status", { _listing: id, _status: status, _note: "Moderation" }), done: `Listing set to ${STATUS_LABEL[status].toLowerCase()}.` });
  return (
    <div className="space-y-4">
      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search listings by title" aria-label="Search listings" />
      <ul className="space-y-2">
        {(data ?? []).map((row) => (
          <li key={row.id} className={ROW}>
            <div className="min-w-0">
              <Link to="/listing/$id" params={{ id: row.id }} className="block truncate font-semibold hover:text-primary">{row.title}</Link>
              <p className="truncate text-sm text-muted-foreground">
                {row.is_demo ? "Demonstration data" : nameOf(names.data, row.owner_id)} · {inr(row.suggested_value)} · {STATUS_LABEL[row.status]} · {row.kind}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {row.status !== "active" && row.status !== "reserved" && row.status !== "traded" ? <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => set(row.id, "active")}>Make live</Button> : null}
              {row.status === "active" ? <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => set(row.id, "paused")}>Pause</Button> : null}
              {row.status !== "removed" && row.status !== "reserved" && row.status !== "traded" ? <Button size="sm" variant="destructive" disabled={action.isPending} onClick={() => set(row.id, "removed")}>Remove</Button> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MembersPanel() {
  const action = useAdminAction();
  const [search, setSearch] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const { data } = useQuery({
    queryKey: ["admin", "members", search],
    queryFn: async () => {
      let query = supabase.from("profiles").select("id, display_name, account_type, is_verified, completed_trades, created_at").order("created_at", { ascending: false }).limit(50);
      const text = search.replace(/[,()%*\\"]/g, " ").trim();
      if (text) query = query.ilike("display_name", `%${text}%`);
      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);
      const ids = rows.map((row) => row.id);
      const { data: accounts } = ids.length ? await supabase.from("credit_accounts").select("user_id, balance").in("user_id", ids) : { data: [] };
      const balance = new Map((accounts ?? []).map((account) => [account.user_id, account.balance]));
      return rows.map((row) => ({ ...row, balance: balance.get(row.id) ?? 0 }));
    },
  });
  const adjust = (id: string) => {
    const delta = Math.trunc(Number(amounts[id] ?? ""));
    const reason = (reasons[id] ?? "").trim();
    if (!delta || !reason) { toast.error("Enter an amount (use a minus sign to deduct) and a reason."); return; }
    action.mutate({ work: () => supabase.rpc("admin_adjust_credits", { _user: id, _delta: delta, _reason: reason }), done: "Trade Credits adjusted and recorded." });
    setAmounts((value) => ({ ...value, [id]: "" }));
    setReasons((value) => ({ ...value, [id]: "" }));
  };
  return (
    <div className="space-y-4">
      <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search members and businesses by name" aria-label="Search members" />
      <ul className="space-y-2">
        {(data ?? []).map((row) => (
          <li key={row.id} className="space-y-3 rounded-2xl border border-border p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <Link to="/u/$id" params={{ id: row.id }} className="block truncate font-semibold hover:text-primary">{row.display_name}</Link>
                <p className="truncate text-sm text-muted-foreground">
                  <span className="capitalize">{row.account_type}</span> · {row.completed_trades} trades · {row.balance} credits · joined {dateTime(row.created_at)}
                </p>
              </div>
              <Button
                size="sm"
                variant={row.is_verified ? "ghost" : "glass"}
                disabled={action.isPending}
                onClick={() => action.mutate({ work: () => supabase.rpc("admin_set_verified", { _user: row.id, _verified: !row.is_verified }), done: row.is_verified ? "Verified mark removed." : "Member marked as verified." })}
              >
                {row.is_verified ? "Remove verified mark" : "Mark verified"}
              </Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_auto]">
              <Input value={amounts[row.id] ?? ""} onChange={(event) => setAmounts((value) => ({ ...value, [row.id]: event.target.value.replace(/[^\d-]/g, "") }))} placeholder="± credits" aria-label={`Credit adjustment for ${row.display_name}`} />
              <Input value={reasons[row.id] ?? ""} onChange={(event) => setReasons((value) => ({ ...value, [row.id]: event.target.value }))} placeholder="Reason (required, shown in their ledger)" aria-label="Reason" maxLength={200} />
              <Button size="sm" variant="glass" className="h-11" disabled={action.isPending} onClick={() => adjust(row.id)}>Adjust credits</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportsPanel() {
  const action = useAdminAction();
  const { data } = useQuery({
    queryKey: ["admin", "reports"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const names = useNames((data ?? []).map((row) => row.reporter_id));
  const set = (id: string, status: string) => action.mutate({ work: () => supabase.rpc("admin_resolve_report", { _report: id, _status: status, _note: "" }), done: `Report marked ${status}.` });
  return (
    <ul className="space-y-2">
      {data?.length === 0 ? <li className="text-muted-foreground">No reports.</li> : null}
      {(data ?? []).map((row) => (
        <li key={row.id} className={ROW}>
          <div className="min-w-0">
            <p className="font-semibold">{row.reason} <Pill className="ml-2 capitalize">{row.status}</Pill></p>
            <p className="text-sm text-muted-foreground">
              {row.target_type === "listing" ? (
                <Link to="/listing/$id" params={{ id: row.target_id }} className="text-primary hover:underline">Open reported listing</Link>
              ) : (
                <Link to="/u/$id" params={{ id: row.target_id }} className="text-primary hover:underline">Open reported member</Link>
              )}{" "}
              · by {nameOf(names.data, row.reporter_id)} · {dateTime(row.created_at)}
            </p>
            {row.details ? <p className="mt-1 text-muted-foreground">{row.details}</p> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => set(row.id, "reviewing")}>Reviewing</Button>
            <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => set(row.id, "resolved")}>Resolved</Button>
            <Button size="sm" variant="ghost" disabled={action.isPending} onClick={() => set(row.id, "dismissed")}>Dismiss</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DisputesPanel() {
  const action = useAdminAction();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data } = useQuery({
    queryKey: ["admin", "disputes"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("disputes").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const update = (id: string, status: string, outcome: string | null, done: string) =>
    action.mutate({
      work: () => supabase.rpc("admin_update_dispute", { _dispute: id, _status: status, _resolution: notes[id] ?? "", ...(outcome ? { _outcome: outcome } : {}) }),
      done,
    });
  return (
    <ul className="space-y-3">
      {data?.length === 0 ? <li className="text-muted-foreground">No disputes.</li> : null}
      {(data ?? []).map((row) => (
        <li key={row.id} className="space-y-3 rounded-2xl border border-border p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <p className="font-semibold">{row.reason}</p>
            <Pill className="capitalize">{row.status}</Pill>
          </div>
          {row.details ? <p className="text-muted-foreground">{row.details}</p> : null}
          <p className="text-sm text-muted-foreground">
            Opened {dateTime(row.created_at)} · <Link to="/trade/$id" params={{ id: row.transaction_id }} className="text-primary hover:underline">Open trade</Link>
          </p>
          {row.status === "open" || row.status === "investigating" ? (
            <>
              <Input value={notes[row.id] ?? ""} onChange={(event) => setNotes((value) => ({ ...value, [row.id]: event.target.value }))} placeholder="Resolution note shown to both parties" aria-label="Resolution note" maxLength={1000} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => update(row.id, "investigating", null, "Marked as investigating.")}>Investigating</Button>
                <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => update(row.id, "resolved", "reopen", "Resolved; the trade continues.")}>Resolve, trade continues</Button>
                <Button size="sm" variant="glass" disabled={action.isPending} onClick={() => update(row.id, "resolved", "completed", "Resolved; the trade is completed.")}>Resolve as completed</Button>
                <Button size="sm" variant="destructive" disabled={action.isPending} onClick={() => update(row.id, "resolved", "cancelled", "Resolved; the trade is cancelled.")}>Resolve and cancel trade</Button>
              </div>
            </>
          ) : row.resolution ? <p>Resolution: {row.resolution}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export function VerificationPanel() {
  const action = useAdminAction();
  const { data } = useQuery({
    queryKey: ["admin", "verification"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("verification_records").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const names = useNames((data ?? []).map((row) => row.user_id));
  const review = (id: string, status: "approved" | "rejected") =>
    action.mutate({ work: () => supabase.rpc("admin_review_verification", { _record: id, _status: status, _note: "" }), done: `Request ${status}.` });
  return (
    <ul className="space-y-2">
      {data?.length === 0 ? <li className="text-muted-foreground">No verification requests.</li> : null}
      {(data ?? []).map((row) => (
        <li key={row.id} className={ROW}>
          <div className="min-w-0">
            <p className="font-semibold">
              <Link to="/u/$id" params={{ id: row.user_id }} className="hover:text-primary">{nameOf(names.data, row.user_id)}</Link> · <span className="capitalize">{row.kind}</span>
              <Pill className="ml-2 capitalize">{row.status}</Pill>
            </p>
            <p className="text-sm text-muted-foreground">{dateTime(row.created_at)}{row.note ? ` · ${row.note}` : ""}</p>
          </div>
          {row.status === "pending" ? (
            <div className="flex gap-2">
              <Button size="sm" disabled={action.isPending} onClick={() => review(row.id, "approved")}>Approve</Button>
              <Button size="sm" variant="ghost" disabled={action.isPending} onClick={() => review(row.id, "rejected")}>Reject</Button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function TradesPanel() {
  const { data } = useQuery({
    queryKey: ["admin", "trades"],
    queryFn: async () => {
      const [trades, auctions] = await Promise.all([
        supabase.from("transactions").select("id, status, agreed_cash, agreed_credits, party_a, party_b, created_at, bid_id").order("created_at", { ascending: false }).limit(50),
        supabase.from("listings").select("id, title, status, auction_ends_at").eq("kind", "auction").order("created_at", { ascending: false }).limit(30),
      ]);
      if (trades.error) throw new Error(trades.error.message);
      return { trades: trades.data, auctions: auctions.data ?? [] };
    },
  });
  const names = useNames((data?.trades ?? []).flatMap((row) => [row.party_a, row.party_b]));
  return (
    <div className="space-y-8">
      <section>
        <h3 className="mb-3 text-xl font-semibold">Recent trades</h3>
        <ul className="space-y-2">
          {data?.trades.length === 0 ? <li className="text-muted-foreground">No trades yet.</li> : null}
          {(data?.trades ?? []).map((row) => (
            <li key={row.id}>
              <Link to="/trade/$id" params={{ id: row.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border p-4 hover:border-primary/50">
                <span className="min-w-0 truncate">
                  {nameOf(names.data, row.party_a)} ↔ {nameOf(names.data, row.party_b)} · {inr(Math.abs(row.agreed_cash))} cash{row.agreed_credits ? ` · ${row.agreed_credits} credits` : ""}{row.bid_id ? " · from auction" : ""} · {dateTime(row.created_at)}
                </span>
                <Pill>{TRADE_STATUS_LABEL[row.status]}</Pill>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-3 text-xl font-semibold">Auctions</h3>
        <ul className="space-y-2">
          {data?.auctions.length === 0 ? <li className="text-muted-foreground">No auctions yet.</li> : null}
          {(data?.auctions ?? []).map((row) => (
            <li key={row.id}>
              <Link to="/listing/$id" params={{ id: row.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border p-4 hover:border-primary/50">
                <span className="min-w-0 truncate">{row.title}{row.auction_ends_at ? ` · ends ${dateTime(row.auction_ends_at)}` : ""}</span>
                <Pill>{STATUS_LABEL[row.status]}</Pill>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
