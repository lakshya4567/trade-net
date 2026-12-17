import { Link } from "@tanstack/react-router";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-sm text-muted-foreground">Your assets. Your value. More possibilities.</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            TradeNet connects independent members. Members, listings and values are not independently verified
            unless they carry a verified mark.
          </p>
        </div>
        <nav aria-label="Marketplace" className="space-y-3">
          <p className="font-semibold">Marketplace</p>
          <Link to="/marketplace" className="block text-muted-foreground hover:text-primary">Browse listings</Link>
          <Link to="/marketplace" search={{ kind: "auction" }} className="block text-muted-foreground hover:text-primary">Auctions</Link>
          <Link to="/sell" className="block text-muted-foreground hover:text-primary">List an asset</Link>
        </nav>
        <nav aria-label="Learn" className="space-y-3">
          <p className="font-semibold">Learn</p>
          <Link to="/how-it-works" className="block text-muted-foreground hover:text-primary">How trading works</Link>
          <Link to="/policies" className="block text-muted-foreground hover:text-primary">Fees and policies</Link>
        </nav>
        <nav aria-label="Account" className="space-y-3">
          <p className="font-semibold">Account</p>
          <Link to="/dashboard" className="block text-muted-foreground hover:text-primary">Dashboard</Link>
          <Link to="/dashboard/credits" className="block text-muted-foreground hover:text-primary">Trade Credits</Link>
          <Link to="/auth" className="block text-muted-foreground hover:text-primary">Sign in</Link>
        </nav>
      </div>
      <div className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        TradeNet · All values shown in Indian Rupees
      </div>
    </footer>
  );
}
