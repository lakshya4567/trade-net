import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageShell, PageTitle } from "@/components/site/bits";
import { DisputesPanel, ListingsPanel, MembersPanel, ReportsPanel, TradesPanel, VerificationPanel, useAdminAction } from "@/components/admin/panels";
import { dateTime } from "@/lib/format";
import { nameOf, useNames } from "@/lib/my-data";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — TradeNet" },
      { name: "description", content: "TradeNet administration." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin — TradeNet" },
      { property: "og:description", content: "TradeNet administration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

async function total(query: PromiseLike<{ count: number | null }>): Promise<number> {
  const { count } = await query;
  return count ?? 0;
}

function OverviewPanel() {
  const { data } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const head = { count: "exact", head: true } as const;
      const [members, live, trades, completed, reports, disputes, verification] = await Promise.all([
        total(supabase.from("profiles").select("id", head)),
        total(supabase.from("listings").select("id", head).eq("status", "active").eq("is_demo", false)),
        total(supabase.from("transactions").select("id", head)),
        total(supabase.from("transactions").select("id", head).eq("status", "completed")),
        total(supabase.from("reports").select("id", head).eq("status", "open")),
        total(supabase.from("disputes").select("id", head).in("status", ["open", "investigating"])),
        total(supabase.from("verification_records").select("id", head).eq("status", "pending")),
      ]);
      return [
        { label: "Members", value: members },
        { label: "Live listings", value: live },
        { label: "Trades opened", value: trades },
        { label: "Trades completed", value: completed },
        { label: "Open reports", value: reports },
        { label: "Open disputes", value: disputes },
        { label: "Pending verifications", value: verification },
      ];
    },
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {(data ?? []).map((stat) => (
        <div key={stat.label} className="glass rounded-3xl p-6">
          <p className="text-muted-foreground">{stat.label}</p>
          <p className="mt-2 font-display text-4xl font-bold text-primary">{stat.value}</p>
        </div>
      ))}
    </div>
  );
}

function SettingsPanel() {
  const action = useAdminAction();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { data } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("platform_settings").select("key, value, description").order("key");
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const { data: categories } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("categories").select("id, name, listing_fee, is_active").is("parent_id", null).order("sort_order");
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">Changes apply immediately, appear on the public Fees and policies page, and are recorded in the audit log.</p>
      <ul className="space-y-3">
        {(data ?? []).map((setting) => (
          <li key={setting.key} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-[minmax(0,1fr)_14rem] md:items-center">
            <div className="min-w-0">
              <p className="font-semibold">{setting.key.replaceAll("_", " ")}</p>
              <p className="text-sm text-muted-foreground">{setting.description}</p>
            </div>
            {typeof setting.value === "boolean" ? (
              <div className="flex justify-end">
                <Switch
                  checked={setting.value}
                  aria-label={setting.key.replaceAll("_", " ")}
                  disabled={action.isPending}
                  onCheckedChange={(checked) => action.mutate({ work: () => supabase.rpc("admin_update_setting", { _key: setting.key, _value: checked }), done: "Setting saved." })}
                />
              </div>
            ) : typeof setting.value === "number" ? (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <Input
                  inputMode="decimal"
                  aria-label={setting.key.replaceAll("_", " ")}
                  value={drafts[setting.key] ?? String(setting.value)}
                  onChange={(event) => setDrafts((value) => ({ ...value, [setting.key]: event.target.value.replace(/[^\d.]/g, "") }))}
                />
                <Button
                  variant="glass"
                  className="h-11"
                  disabled={action.isPending || drafts[setting.key] === undefined || drafts[setting.key] === ""}
                  onClick={() => action.mutate({ work: () => supabase.rpc("admin_update_setting", { _key: setting.key, _value: Number(drafts[setting.key]) }), done: "Setting saved." })}
                >
                  Save
                </Button>
              </div>
            ) : (
              <p className="text-right text-sm text-muted-foreground">{JSON.stringify(setting.value)}</p>
            )}
          </li>
        ))}
      </ul>
      <section>
        <h3 className="mb-3 text-xl font-semibold">Listing fee by category (₹)</h3>
        <ul className="grid gap-2 md:grid-cols-2">
          {(categories ?? []).map((category) => (
            <li key={category.id} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] items-center gap-2 rounded-2xl border border-border p-3">
              <span className="truncate">{category.name}</span>
              <Input
                inputMode="decimal"
                aria-label={`Listing fee for ${category.name}`}
                value={drafts[category.id] ?? String(category.listing_fee)}
                onChange={(event) => setDrafts((value) => ({ ...value, [category.id]: event.target.value.replace(/[^\d.]/g, "") }))}
              />
              <Button
                size="sm"
                variant="glass"
                disabled={action.isPending || drafts[category.id] === undefined || drafts[category.id] === ""}
                onClick={() => action.mutate({ work: () => supabase.from("categories").update({ listing_fee: Number(drafts[category.id]) }).eq("id", category.id), done: "Listing fee saved." })}
              >
                Save
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AuditPanel() {
  const { data } = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw new Error(error.message);
      return rows;
    },
  });
  const names = useNames((data ?? []).flatMap((row) => (row.actor_id ? [row.actor_id] : [])));
  return (
    <ul className="space-y-2">
      {data?.length === 0 ? <li className="text-muted-foreground">No admin actions recorded yet.</li> : null}
      {(data ?? []).map((row) => (
        <li key={row.id} className="rounded-2xl border border-border p-4">
          <p className="font-semibold">{row.action.replaceAll("_", " ")} · {row.target_type}</p>
          <p className="text-sm text-muted-foreground">{nameOf(names.data, row.actor_id)} · {dateTime(row.created_at)}</p>
          <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{JSON.stringify(row.details)}</p>
        </li>
      ))}
    </ul>
  );
}

function AdminPage() {
  const { userId } = Route.useRouteContext();
  const { data: isAdmin, isPending } = useQuery({
    queryKey: ["admin", "check", userId],
    queryFn: async () => {
      const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
      return data === true;
    },
  });

  if (isPending) return <PageShell><p className="text-muted-foreground">Checking access…</p></PageShell>;
  if (!isAdmin) {
    return (
      <PageShell>
        <EmptyState title="Admins only" body="Your account doesn't have access to the admin area." action={<Button asChild><Link to="/dashboard">Back to dashboard</Link></Button>} />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PageTitle eyebrow="Admin" title="TradeNet administration" intro="Every action here is checked against your admin role and recorded in the audit log." />
      <Tabs defaultValue="overview" className="mt-10">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="listings">Listings</TabsTrigger>
          <TabsTrigger value="members">Members &amp; credits</TabsTrigger>
          <TabsTrigger value="trades">Trades &amp; auctions</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="disputes">Disputes</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
          <TabsTrigger value="settings">Fees &amp; settings</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-6"><OverviewPanel /></TabsContent>
        <TabsContent value="listings" className="mt-6"><ListingsPanel /></TabsContent>
        <TabsContent value="members" className="mt-6"><MembersPanel /></TabsContent>
        <TabsContent value="trades" className="mt-6"><TradesPanel /></TabsContent>
        <TabsContent value="reports" className="mt-6"><ReportsPanel /></TabsContent>
        <TabsContent value="disputes" className="mt-6"><DisputesPanel /></TabsContent>
        <TabsContent value="verification" className="mt-6"><VerificationPanel /></TabsContent>
        <TabsContent value="settings" className="mt-6"><SettingsPanel /></TabsContent>
        <TabsContent value="audit" className="mt-6"><AuditPanel /></TabsContent>
      </Tabs>
    </PageShell>
  );
}
