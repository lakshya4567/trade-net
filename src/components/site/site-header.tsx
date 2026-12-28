import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Menu, Plus, Search, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, useIsAdmin } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { initials } from "@/lib/format";
import { Logo } from "./logo";
import { MarketplaceAIAssistant } from "./marketplace-ai-assistant";

const NAV_LINK = "rounded-full px-3.5 py-2 text-[0.95rem] font-medium text-muted-foreground transition-all duration-300 hover:bg-foreground/5 hover:text-foreground";
const ACTIVE = { className: "text-foreground bg-foreground/8" };

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}

function SearchBox({ onDone }: { onDone?: () => void }) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = text.trim();
    void navigate({ to: "/marketplace", search: q ? { q } : {} });
    onDone?.();
  };
  return (
    <>
      <form onSubmit={submit} role="search" data-tour="search" className="relative w-full">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search cameras, furniture, machines…"
          aria-label="Search the marketplace"
          className="h-10 rounded-full pl-10 pr-12"
        />
        <Button type="button" variant="ghost" size="icon" onClick={() => setAssistantOpen(true)} aria-label="Ask TradeNet AI" title="Ask TradeNet AI" data-tour="ai-assistant" className="absolute right-1 top-1/2 size-8 -translate-y-1/2 rounded-full text-primary hover:bg-primary/10">
          <Sparkles className="size-4" />
        </Button>
      </form>
      <MarketplaceAIAssistant open={assistantOpen} onOpenChange={setAssistantOpen} />
    </>
  );
}

function AccountMenu({ userId, email }: { userId: string; email: string }) {
  const isAdmin = useIsAdmin();
  const signOut = useSignOut();
  const { data: name } = useQuery({
    queryKey: ["my-name", userId],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle();
      return data?.display_name ?? email;
    },
  });
  const { data: unread } = useQuery({
    queryKey: ["unread-count", userId],
    refetchInterval: 60000,
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      return count ?? 0;
    },
  });
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="ghost" size="icon" className="relative">
        <Link to="/dashboard/notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell />
          {unread ? <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" /> : null}
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className="glass flex size-10 items-center justify-center rounded-full text-sm font-bold text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            {initials(name ?? email)}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="truncate">{name ?? email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/dashboard">Dashboard</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/dashboard/listings">My listings</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/dashboard/offers">Offers</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/dashboard/messages">Messages</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/dashboard/settings">Settings &amp; appearance</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link to="/u/$id" params={{ id: userId }}>Public profile</Link></DropdownMenuItem>
          {isAdmin ? <DropdownMenuItem asChild><Link to="/admin">Admin area</Link></DropdownMenuItem> : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void signOut()}>Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function SiteHeader() {
  const { user, ready } = useAuth();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="glass glass-sheen sticky top-0 z-40 border-x-0 border-t-0 border-b border-border bg-background/70 shadow-[0_12px_40px_-30px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
      <div className="mx-auto flex h-20 max-w-7xl md:h-24 items-center gap-4 px-5 py-3.5 sm:px-8">
        <Link to="/" aria-label="TradeNet home" data-tour="brand" className="shrink-0 rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center lg:flex">
          <Link to="/marketplace" data-tour="marketplace-nav" className={NAV_LINK} activeProps={ACTIVE}>Marketplace</Link>
          <Link to="/how-it-works" className={NAV_LINK} activeProps={ACTIVE}>How it works</Link>
          <Link to="/policies" className={NAV_LINK} activeProps={ACTIVE}>Fees &amp; policies</Link>
        </nav>
        <div className="hidden min-w-0 flex-1 md:block lg:max-w-sm lg:ml-auto">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/sell">
              <Plus />
              List an asset
            </Link>
          </Button>
          {ready && user ? <AccountMenu userId={user.id} email={user.email ?? "Member"} /> : null}
          {ready && !user ? (
            <Button asChild variant="glass" className="hidden sm:inline-flex">
              <Link to="/auth">Sign in</Link>
            </Button>
          ) : null}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" data-tour="mobile-menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(22rem,90vw)] border-border bg-background">
              <SheetTitle className="font-display text-xl">Menu</SheetTitle>
              <div className="mt-6 space-y-6">
                <SearchBox onDone={close} />
                <nav aria-label="Mobile" className="flex flex-col gap-1 text-lg">
                  <Link to="/marketplace" data-tour="marketplace-nav" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">Marketplace</Link>
                  <Link to="/how-it-works" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">How it works</Link>
                  <Link to="/policies" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">Fees &amp; policies</Link>
                  <Link to="/sell" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">List an asset</Link>
                  {user ? (
                    <>
                      <Link to="/dashboard" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">Dashboard</Link>
                      <Link to="/dashboard/settings" onClick={close} className="rounded-xl px-3 py-2.5 hover:bg-foreground/5">Settings &amp; appearance</Link>
                      <button type="button" onClick={() => { close(); void signOut(); }} className="rounded-xl px-3 py-2.5 text-left hover:bg-foreground/5">
                        Sign out
                      </button>
                    </>
                  ) : (
                    <Link to="/auth" onClick={close} className="rounded-xl px-3 py-2.5 text-primary hover:bg-foreground/5">Sign in or join</Link>
                  )}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
