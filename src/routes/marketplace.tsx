import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageShell, PageTitle } from "@/components/site/bits";
import { ListingCard } from "@/components/listing/listing-card";
import { categoriesQuery, listingsQuery } from "@/lib/queries";
import { CONDITIONS, CONDITION_LABEL, METHODS } from "@/lib/format";
import { cn } from "@/lib/utils";

type MarketSearch = {
  q?: string;
  category?: string;
  condition?: string;
  method?: string;
  kind?: string;
  city?: string;
  min?: number;
  max?: number;
  sort?: string;
  page?: number;
};

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 100) : undefined;
}
function amount(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export const Route = createFileRoute("/marketplace")({
  validateSearch: (search: Record<string, unknown>): MarketSearch => {
    const out: MarketSearch = {};
    const q = text(search["q"]);
    const category = text(search["category"]);
    const condition = text(search["condition"]);
    const method = text(search["method"]);
    const kind = text(search["kind"]);
    const city = text(search["city"]);
    const sort = text(search["sort"]);
    const min = amount(search["min"]);
    const max = amount(search["max"]);
    const page = amount(search["page"]);
    if (q) out.q = q;
    if (category) out.category = category;
    if (condition) out.condition = condition;
    if (method) out.method = method;
    if (kind) out.kind = kind;
    if (city) out.city = city;
    if (sort) out.sort = sort;
    if (min !== undefined) out.min = min;
    if (max !== undefined) out.max = max;
    if (page !== undefined && page >= 2) out.page = Math.min(1000, Math.floor(page));
    return out;
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(listingsQuery(deps)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Marketplace — TradeNet" },
      { name: "description", content: "Search assets to exchange, buy or bid on. Filter by category, condition, location, value and trading method." },
      { property: "og:title", content: "Marketplace — TradeNet" },
      { property: "og:description", content: "Search assets to exchange, buy or bid on across every category." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Marketplace,
  errorComponent: MarketError,
  notFoundComponent: () => <p className="p-10 text-center text-muted-foreground">Page not found.</p>,
});

function MarketError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <EmptyState
        title="Listings didn't load"
        body="Please try again in a moment."
        action={<Button onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>}
      />
    </PageShell>
  );
}

const ANY = "any";
const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "value_asc", label: "Value: low to high" },
  { value: "value_desc", label: "Value: high to low" },
  { value: "ending", label: "Ending soonest" },
];

function Marketplace() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(listingsQuery(search));
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const [showFilters, setShowFilters] = useState(false);
  const [query, setQuery] = useState(search.q ?? "");
  const [city, setCity] = useState(search.city ?? "");
  const [min, setMin] = useState(search.min?.toString() ?? "");
  const [max, setMax] = useState(search.max?.toString() ?? "");

  const parents = categories.filter((category) => category.parent_id === null);
  const selected = categories.find((category) => category.slug === search.category);
  const parentOfSelected = selected?.parent_id ? categories.find((category) => category.id === selected.parent_id) : selected;
  const children = parentOfSelected ? categories.filter((category) => category.parent_id === parentOfSelected.id) : [];

  const update = (patch: MarketSearch, remove: (keyof MarketSearch)[] = []) => {
    void navigate({
      to: ".",
      search: (previous) => {
        const next: MarketSearch = { ...previous, ...patch };
        delete next.page;
        for (const key of remove) delete next[key];
        return next;
      },
    });
  };
  const choose = (key: "category" | "condition" | "method" | "kind" | "sort", value: string) => {
    if (value === ANY) update({}, [key]);
    else update({ [key]: value });
  };
  const applyText = (event: FormEvent) => {
    event.preventDefault();
    const patch: MarketSearch = {};
    const remove: (keyof MarketSearch)[] = [];
    if (query.trim()) patch.q = query.trim(); else remove.push("q");
    if (city.trim()) patch.city = city.trim(); else remove.push("city");
    const low = amount(min === "" ? undefined : min);
    const high = amount(max === "" ? undefined : max);
    if (low !== undefined) patch.min = low; else remove.push("min");
    if (high !== undefined) patch.max = high; else remove.push("max");
    update(patch, remove);
  };
  const clearAll = () => {
    setQuery(""); setCity(""); setMin(""); setMax("");
    void navigate({ to: ".", search: {} });
  };

  const page = search.page ?? 1;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const activeCount = Object.keys(search).filter((key) => key !== "page" && key !== "sort").length;
  const hasDemo = data.items.some((listing) => listing.is_demo);

  return (
    <PageShell>
      <div className="motion-enter"><PageTitle eyebrow="Discover · Exchange · Collect" title="Find something worth trading for" intro="Explore a more considered marketplace. Every listing shows the trading methods its owner accepts." /></div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside>
          <Button variant="glass" className="w-full lg:hidden" onClick={() => setShowFilters((value) => !value)} aria-expanded={showFilters}>
            <SlidersHorizontal />
            Filters{activeCount ? ` (${activeCount})` : ""}
          </Button>
          <div className={cn("glass glass-sheen mt-4 space-y-6 rounded-3xl p-6 lg:mt-0 lg:block", showFilters ? "block" : "hidden")}>
            <form onSubmit={applyText} className="space-y-4">
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Keyword</span>
                <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, brand or description" />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Location</span>
                <Input value={city} onChange={(event) => setCity(event.target.value)} placeholder="City or state" />
              </label>
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">Suggested value (₹)</legend>
                <div className="grid grid-cols-2 gap-2">
                  <Input inputMode="numeric" value={min} onChange={(event) => setMin(event.target.value)} placeholder="Min" aria-label="Minimum value" />
                  <Input inputMode="numeric" value={max} onChange={(event) => setMax(event.target.value)} placeholder="Max" aria-label="Maximum value" />
                </div>
              </fieldset>
              <Button type="submit" className="w-full">Apply</Button>
            </form>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Category</p>
              <Select value={parentOfSelected?.slug ?? ANY} onValueChange={(value) => choose("category", value)}>
                <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>All categories</SelectItem>
                  {parents.map((category) => (
                    <SelectItem key={category.id} value={category.slug}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {children.length > 0 ? (
                <Select value={selected?.parent_id ? selected.slug : ANY} onValueChange={(value) => choose("category", value === ANY ? (parentOfSelected?.slug ?? ANY) : value)}>
                  <SelectTrigger aria-label="Subcategory"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ANY}>All in {parentOfSelected?.name}</SelectItem>
                    {children.map((category) => (
                      <SelectItem key={category.id} value={category.slug}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Trading method</p>
              <Select value={search.method ?? ANY} onValueChange={(value) => choose("method", value)}>
                <SelectTrigger aria-label="Trading method"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any method</SelectItem>
                  {METHODS.map((method) => (
                    <SelectItem key={method.key} value={method.key}>{method.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Listing type</p>
              <Select value={search.kind ?? ANY} onValueChange={(value) => choose("kind", value)}>
                <SelectTrigger aria-label="Listing type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Listings and auctions</SelectItem>
                  <SelectItem value="standard">Listings only</SelectItem>
                  <SelectItem value="auction">Auctions only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Condition</p>
              <Select value={search.condition ?? ANY} onValueChange={(value) => choose("condition", value)}>
                <SelectTrigger aria-label="Condition"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any condition</SelectItem>
                  {CONDITIONS.map((condition) => (
                    <SelectItem key={condition} value={condition}>{CONDITION_LABEL[condition]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {activeCount > 0 ? (
              <Button variant="ghost" className="w-full" onClick={clearAll}>
                <X />
                Clear all filters
              </Button>
            ) : null}
          </div>
        </aside>

        <section aria-label="Results" className="min-w-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <p className="min-w-0 text-muted-foreground" aria-live="polite">
              <span className="font-semibold text-foreground">{data.total}</span> {data.total === 1 ? "listing" : "listings"}
              {search.q ? ` for "${search.q}"` : ""}
            </p>
            <div className="w-48">
              <Select value={search.sort ?? "newest"} onValueChange={(value) => choose("sort", value === "newest" ? ANY : value)}>
                <SelectTrigger aria-label="Sort listings"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SORTS.map((sort) => (
                    <SelectItem key={sort.value} value={sort.value}>{sort.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {hasDemo ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Listings marked "Demonstration" are sample data and cannot be traded.
            </p>
          ) : null}

          {data.items.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="Nothing matches yet"
                body="Try fewer filters, or add what you are looking for to your want list so matches reach you."
                action={<Button asChild><Link to="/dashboard/wants">Open my want list</Link></Button>}
              />
            </div>
          ) : (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {data.items.map((listing, index) => (
                <ListingCard key={listing.id} listing={listing} priority={index < 3} />
              ))}
            </div>
          )}

          {pages > 1 ? (
            <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4">
              <Button asChild variant="glass" className={cn(page <= 1 && "pointer-events-none opacity-40")}>
                <Link to="." from={Route.fullPath} search={(previous) => ({ ...previous, page: Math.max(1, page - 1) })} aria-disabled={page <= 1}>
                  Previous
                </Link>
              </Button>
              <span className="text-muted-foreground">Page {page} of {pages}</span>
              <Button asChild variant="glass" className={cn(page >= pages && "pointer-events-none opacity-40")}>
                <Link to="." from={Route.fullPath} search={(previous) => ({ ...previous, page: Math.min(pages, page + 1) })} aria-disabled={page >= pages}>
                  Next
                </Link>
              </Button>
            </nav>
          ) : null}
        </section>
      </div>
    </PageShell>
  );
}
