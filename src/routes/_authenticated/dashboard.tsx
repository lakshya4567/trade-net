import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { PageShell } from "@/components/site/bits";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — TradeNet" },
      { name: "description", content: "Your TradeNet listings, offers, trades, messages and credits." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Dashboard — TradeNet" },
      { property: "og:description", content: "Your TradeNet listings, offers, trades, messages and credits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardLayout,
});

const LINK = "shrink-0 rounded-full px-4 py-2 text-[0.95rem] font-medium text-muted-foreground transition-all duration-300 hover:bg-foreground/5 hover:text-foreground lg:rounded-xl";
const ACTIVE = { className: "bg-primary/12 text-primary hover:text-primary" };
const EXACT = { exact: true };

function DashboardLayout() {
  return (
    <PageShell>
      <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Dashboard" className="glass glass-sheen -mx-5 flex gap-1 overflow-x-auto rounded-2xl px-3 py-3 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-3">
          <Link to="/dashboard" className={LINK} activeProps={ACTIVE} activeOptions={EXACT}>Overview</Link>
          <Link to="/dashboard/listings" className={LINK} activeProps={ACTIVE}>My listings</Link>
          <Link to="/dashboard/offers" className={LINK} activeProps={ACTIVE}>Offers</Link>
          <Link to="/dashboard/trades" className={LINK} activeProps={ACTIVE}>Trades</Link>
          <Link to="/dashboard/chains" className={LINK} activeProps={ACTIVE}>Trade chains</Link>
          <Link to="/dashboard/auctions" className={LINK} activeProps={ACTIVE}>Auctions &amp; bids</Link>
          <Link to="/dashboard/wants" className={LINK} activeProps={ACTIVE}>Want list</Link>
          <Link to="/dashboard/saved" className={LINK} activeProps={ACTIVE}>Saved</Link>
          <Link to="/dashboard/messages" className={LINK} activeProps={ACTIVE}>Messages</Link>
          <Link to="/dashboard/notifications" className={LINK} activeProps={ACTIVE}>Notifications</Link>
          <Link to="/dashboard/credits" className={LINK} activeProps={ACTIVE}>Trade Credits</Link>
          <Link to="/dashboard/disputes" className={LINK} activeProps={ACTIVE}>Disputes</Link>
          <Link to="/dashboard/verification" className={LINK} activeProps={ACTIVE}>Verification</Link>
          <Link to="/dashboard/settings" className={LINK} activeProps={ACTIVE}>Settings</Link>
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </PageShell>
  );
}
