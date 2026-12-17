import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard/")({ component: Overview });

async function count(query: PromiseLike<{ count: number | null }>): Promise<number> {
  const { count: total } = await query;
  return total ?? 0;
}

function Overview() {
  const { userId } = Route.useRouteContext();
  const { data } = useQuery({
    queryKey: ["dashboard-overview", userId],
    queryFn: async () => {
      const head = { count: "exact", head: true } as const;
      const [profile, credits, incoming, sent, trades, awaiting, live, unread, matches] = await Promise.all([
        supabase.from("profiles").select("display_name, is_verified, rating_avg, rating_count, completed_trades").eq("id", userId).maybeSingle(),
        supabase.from("credit_accounts").select("balance").eq("user_id", userId).maybeSingle(),
        count(supabase.from("offers").select("id", head).eq("to_user", userId).eq("status", "pending")),
        count(supabase.from("offers").select("id", head).eq("from_user", userId).eq("status", "pending")),
        count(supabase.from("transactions").select("id", head).eq("status", "awaiting_confirmation").or(`party_a.eq.${userId},party_b.eq.${userId}`)),
        count(
          supabase.from("transactions").select("id", head).eq("status", "awaiting_confirmation")
            .or(`and(party_a.eq.${userId},a_confirmed_at.is.null),and(party_b.eq.${userId},b_confirmed_at.is.null)`),
        ),
        count(supabase.from("listings").select("id", head).eq("owner_id", userId).eq("status", "active")),
        count(supabase.from("notifications").select("id", head).eq("user_id", userId).is("read_at", null)),
        supabase.rpc("my_matches"),
      ]);
      return { profile: profile.data, credits: credits.data?.balance ?? 0, incoming, sent, trades, awaiting, live, unread, matches: matches.data?.length ?? 0 };
    },
  });

  const pending = [
    { show: (data?.incoming ?? 0) > 0, text: `${data?.incoming} offer${data?.incoming === 1 ? "" : "s"} waiting for your reply`, to: "/dashboard/offers" as const },
    { show: (data?.awaiting ?? 0) > 0, text: `${data?.awaiting} trade${data?.awaiting === 1 ? "" : "s"} waiting for your confirmation`, to: "/dashboard/trades" as const },
    { show: (data?.unread ?? 0) > 0, text: `${data?.unread} unread notification${data?.unread === 1 ? "" : "s"}`, to: "/dashboard/notifications" as const },
    { show: (data?.matches ?? 0) > 0, text: `${data?.matches} listing${data?.matches === 1 ? "" : "s"} matching your want list`, to: "/dashboard/wants" as const },
  ].filter((entry) => entry.show);

  const stats = [
    { label: "Live listings", value: data?.live ?? 0, to: "/dashboard/listings" as const },
    { label: "Offers you sent", value: data?.sent ?? 0, to: "/dashboard/offers" as const },
    { label: "Active trades", value: data?.trades ?? 0, to: "/dashboard/trades" as const },
    { label: "Trade Credits", value: data?.credits ?? 0, to: "/dashboard/credits" as const },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Hello{data?.profile ? `, ${data.profile.display_name}` : ""}</h1>
          <p className="mt-2 text-muted-foreground">
            {data?.profile?.completed_trades ?? 0} completed trades ·{" "}
            {data?.profile?.rating_count ? `${data.profile.rating_avg.toFixed(1)} rating from ${data.profile.rating_count} reviews` : "no reviews yet"} ·{" "}
            {data?.profile?.is_verified ? "verified" : "not verified"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="glass"><Link to="/u/$id" params={{ id: userId }}>Reviews and public profile</Link></Button>
          <Button asChild><Link to="/sell">List an asset</Link></Button>
        </div>
      </header>

      <section className="glass rounded-3xl p-6">
        <h2 className="text-xl font-semibold">Needs your attention</h2>
        {pending.length === 0 ? (
          <p className="mt-3 text-muted-foreground">Nothing is waiting on you right now.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {pending.map((entry) => (
              <li key={entry.text}>
                <Link to={entry.to} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-primary/30 bg-primary/8 px-4 py-3 hover:border-primary">
                  <span>{entry.text}</span>
                  <ArrowRight className="size-4 text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="glass lift rounded-3xl p-6">
            <p className="text-muted-foreground">{stat.label}</p>
            <p className="mt-2 font-display text-4xl font-bold text-primary">{stat.value}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
