import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { EmptyState, PageShell, Pill } from "@/components/site/bits";
import { ListingCard } from "@/components/listing/listing-card";
import { ReportDialog } from "@/components/listing/report-dialog";
import { profileQuery } from "@/lib/queries";
import { initials, shortDate } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/u/$id")({
  loader: async ({ context, params }) => {
    if (!UUID.test(params.id)) throw notFound();
    const data = await context.queryClient.ensureQueryData(profileQuery(params.id));
    if (!data) throw notFound();
    return { name: data.profile.display_name };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — TradeNet member` },
          { name: "description", content: `${loaderData.name}'s listings, reviews and trading history on TradeNet.` },
          { property: "og:title", content: `${loaderData.name} — TradeNet member` },
          { property: "og:description", content: `${loaderData.name}'s listings, reviews and trading history on TradeNet.` },
          { property: "og:type", content: "profile" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "Member — TradeNet" }, { name: "robots", content: "noindex" }],
  }),
  component: ProfilePage,
  errorComponent: ProfileError,
  notFoundComponent: ProfileMissing,
});

function ProfileMissing() {
  return (
    <PageShell>
      <EmptyState title="Member not found" body="This profile doesn't exist." action={<Button asChild><Link to="/marketplace">Back to the marketplace</Link></Button>} />
    </PageShell>
  );
}

function ProfileError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <EmptyState title="This profile didn't load" body="Please try again in a moment." action={<Button onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>} />
    </PageShell>
  );
}

function ProfilePage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(profileQuery(id));
  const { user } = useAuth();
  if (!data) return <ProfileMissing />;
  const { profile, avatar, business, reviews, listings } = data;
  const place = [profile.city, profile.state].filter(Boolean).join(", ");

  return (
    <PageShell>
      <header className="glass glass-sheen grid gap-6 rounded-[2rem] p-7 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:p-9">
        {avatar ? (
          <img src={avatar} alt="" className="size-24 rounded-full object-cover" />
        ) : (
          <span className="flex size-24 items-center justify-center rounded-full bg-primary/12 font-display text-3xl font-bold text-primary">{initials(profile.display_name)}</span>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 text-4xl font-bold">
            {profile.display_name}
            {profile.is_verified ? <BadgeCheck className="size-7 text-primary" aria-label="Verified by TradeNet" /> : null}
          </h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill className="capitalize">{profile.account_type} account</Pill>
            <Pill tone={profile.is_verified ? "gold" : "neutral"}>{profile.is_verified ? "Verified by TradeNet" : "Not verified"}</Pill>
            {place ? <Pill><MapPin className="size-3.5" aria-hidden="true" />{place}</Pill> : null}
          </div>
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Star className="size-4 text-primary" aria-hidden="true" />
              <dt className="sr-only">Rating</dt>
              <dd>{profile.rating_count ? `${profile.rating_avg.toFixed(1)} from ${profile.rating_count} reviews` : "No reviews yet"}</dd>
            </div>
            <div><dt className="sr-only">Completed trades</dt><dd>{profile.completed_trades} completed trades</dd></div>
            <div><dt className="sr-only">Member since</dt><dd>Member since {shortDate(profile.created_at)}</dd></div>
          </dl>
          {profile.bio ? <p className="mt-4 max-w-2xl text-muted-foreground">{profile.bio}</p> : null}
          {user && user.id !== profile.id ? <div className="mt-4"><ReportDialog targetType="user" targetId={profile.id} reporterId={user.id} /></div> : null}
        </div>
      </header>

      {business ? (
        <section className="glass mt-6 rounded-3xl p-7">
          <h2 className="flex items-center gap-2 text-2xl font-semibold">
            {business.name}
            {business.is_verified ? <BadgeCheck className="size-5 text-primary" aria-label="Business verified by TradeNet" /> : null}
          </h2>
          <p className="mt-1 text-muted-foreground">{[business.business_type, business.website].filter(Boolean).join(" · ")}</p>
          {business.description ? <p className="mt-3 text-muted-foreground">{business.description}</p> : null}
        </section>
      ) : null}

      <section className="mt-12">
        <h2 className="text-3xl font-bold">Active listings</h2>
        {listings.length === 0 ? (
          <p className="mt-4 text-muted-foreground">No active listings right now.</p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-3xl font-bold">Reviews</h2>
        {reviews.length === 0 ? (
          <p className="mt-4 text-muted-foreground">No reviews yet. Reviews can be left only after a completed trade.</p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <li key={review.id} className="glass rounded-3xl p-6">
                <p className="flex items-center gap-1 text-primary" aria-label={`${review.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((value) => <Star key={value} className={value <= review.rating ? "size-4 fill-primary" : "size-4 opacity-30"} aria-hidden="true" />)}
                </p>
                {review.comment ? <p className="mt-3">{review.comment}</p> : null}
                <p className="mt-3 text-sm text-muted-foreground">{review.reviewer_name} · {shortDate(review.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageShell>
  );
}
