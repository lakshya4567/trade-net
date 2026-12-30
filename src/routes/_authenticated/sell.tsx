import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { EmptyState, PageShell, PageTitle } from "@/components/site/bits";
import { ListingForm, type ExistingImage } from "@/components/listing/listing-form";

export const Route = createFileRoute("/_authenticated/sell")({
  validateSearch: (search: Record<string, unknown>): { edit?: string } => {
    const edit = search["edit"];
    return typeof edit === "string" && /^[0-9a-f-]{36}$/i.test(edit) ? { edit } : {};
  },
  head: () => ({
    meta: [
      { title: "List an asset — TradeNet" },
      { name: "description", content: "Create a TradeNet listing or auction." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "List an asset — TradeNet" },
      { property: "og:description", content: "Create a TradeNet listing or auction." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellPage,
});

function SellPage() {
  const { edit } = Route.useSearch();
  const { userId } = Route.useRouteContext();
  const navigate = useNavigate();

  const existing = useQuery({
    queryKey: ["edit-listing", edit],
    enabled: Boolean(edit),
    queryFn: async () => {
      if (!edit) return null;
      const { data: listing, error } = await supabase.from("listings").select("*").eq("id", edit).eq("owner_id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      if (!listing) return null;
      const { data: rows } = await supabase.from("listing_images").select("id, path, url, sort_order").eq("listing_id", edit).order("sort_order");
      const paths = (rows ?? []).flatMap((row) => (row.path ? [row.path] : []));
      const signed = paths.length ? await supabase.storage.from("listing-images").createSignedUrls(paths, 3600) : { data: [] };
      const urlByPath = new Map((signed.data ?? []).flatMap((entry) => (entry.path && entry.signedUrl ? [[entry.path, entry.signedUrl] as const] : [])));
      const images: ExistingImage[] = (rows ?? []).flatMap((row) => {
        const url = row.url ?? (row.path ? urlByPath.get(row.path) : undefined);
        return url ? [{ id: row.id, path: row.path, url }] : [];
      });
      return { listing, images };
    },
  });

  const done = (id: string) => {
    if (id === "bulk") {
      void navigate({ to: "/dashboard/listings" });
      return;
    }
    void navigate({ to: "/listing/$id", params: { id } });
  };

  if (edit && existing.isPending) return <PageShell><p className="text-muted-foreground">Loading your listing…</p></PageShell>;
  if (edit && !existing.data) {
    return (
      <PageShell>
        <EmptyState title="Listing not found" body="It may have been removed, or it belongs to another account." action={<Button asChild><Link to="/dashboard/listings">My listings</Link></Button>} />
      </PageShell>
    );
  }
  const locked = existing.data && !["draft", "active", "paused", "expired"].includes(existing.data.listing.status);

  return (
    <PageShell className="max-w-3xl">
      <PageTitle
        eyebrow={edit ? "Edit listing" : "List an asset"}
        title={edit ? "Update your listing" : "What would you like to trade?"}
        intro={edit ? "Changes apply straight away." : "Choose how you are willing to trade it. You decide which offers to accept."}
      />
      <div className="glass mt-10 rounded-[2rem] p-6 sm:p-9">
        {locked ? (
          <p className="text-muted-foreground">This listing is part of a trade and can no longer be edited.</p>
        ) : existing.data ? (
          <ListingForm key={existing.data.listing.id} userId={userId} existing={existing.data.listing} existingImages={existing.data.images} onSaved={done} />
        ) : (
          <ListingForm userId={userId} onSaved={done} />
        )}
      </div>
    </PageShell>
  );
}
