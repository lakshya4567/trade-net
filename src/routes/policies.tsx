import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { EmptyState, PageShell, PageTitle, Pill } from "@/components/site/bits";
import { settingFlag, settingNumber, settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/policies")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Fees and policies — TradeNet" },
      { name: "description", content: "TradeNet's current fees, auction rules, Trade Credits rules, cancellations, disputes and verification, stated plainly." },
      { property: "og:title", content: "Fees and policies — TradeNet" },
      { property: "og:description", content: "Current fees, auction rules, Trade Credits rules, cancellations and disputes." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Policies,
  errorComponent: PoliciesError,
  notFoundComponent: () => <p className="p-10 text-center text-muted-foreground">Page not found.</p>,
});

function PoliciesError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <PageShell>
      <EmptyState title="Policies didn't load" body="Please try again in a moment." action={<Button onClick={() => { void router.invalidate(); reset(); }}>Try again</Button>} />
    </PageShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-3xl p-7 md:p-9">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="mt-4 space-y-3 text-muted-foreground">{children}</div>
    </section>
  );
}

function Policies() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const charging = settingFlag(settings, "charging_enabled");
  const fee = settingNumber(settings, "transaction_fee_percent", 0);
  const split = settingNumber(settings, "fee_split_percent", 50);
  const penalty = settingNumber(settings, "default_penalty_min_percent", 5);
  const maxListing = settingNumber(settings, "max_listing_days", 60);
  const maxAuction = settingNumber(settings, "max_auction_days", 14);

  return (
    <PageShell>
      <PageTitle
        eyebrow="Fees and policies"
        title="What TradeNet charges and how it handles trades"
        intro="These are the settings currently in force. They are an initial baseline and may change as policies are finalised; any change will be shown here before it applies."
      />
      <div className="mt-10 space-y-5">
        <Section title="Fees">
          <div className="flex flex-wrap gap-2">
            <Pill tone={charging ? "gold" : "good"}>{charging ? "Fees are being charged" : "No fees are being charged right now"}</Pill>
          </div>
          <p>
            TradeNet's planned revenue comes from category-based listing fees and a transaction fee. The transaction fee is
            currently set at <span className="font-semibold text-foreground">{fee}%</span> of the agreed value, split so that each
            party pays <span className="font-semibold text-foreground">{split}%</span> of it.
          </p>
          <p>Any fee that applies is shown before you confirm a listing, an offer or a trade.</p>
          {!charging ? <p>Real charges stay switched off until online payments and the final policies are in place.</p> : null}
        </Section>

        <Section title="Listings">
          <p>Listings run for up to <span className="font-semibold text-foreground">{maxListing} days</span> and then expire. Owners can renew, edit, pause or remove their listings at any time before a trade is agreed.</p>
          <p>An owner's suggested value is their own opinion. TradeNet does not verify it or present any estimate as a guaranteed market value.</p>
        </Section>

        <Section title="Auctions">
          <p>Auctions run for a fixed length chosen by the seller, up to <span className="font-semibold text-foreground">{maxAuction} days</span>. Bids and bidder names are visible on the auction page.</p>
          <p>A bid cannot be withdrawn or reduced once placed; it can only be improved. The seller may end an auction early, choose the offer that suits them, or reject all offers.</p>
          <p>
            A winning bidder who does not complete the trade may face a penalty. The baseline is a minimum of{" "}
            <span className="font-semibold text-foreground">{penalty}%</span> of the agreed value of the winning bid, with the exact amount depending on
            severity. Penalties are reviewed case by case, can be appealed through the dispute process, and are not collected automatically.
          </p>
        </Section>

        <Section title="Trade Credits">
          <p>Trade Credits are platform-managed credits. They are not cash, cannot be withdrawn as money and carry no guaranteed monetary value.</p>
          <p>Credits can be offered only on listings whose owner accepts them. They move between accounts only when a trade is completed, and every change is recorded in a permanent ledger you can read from your dashboard.</p>
          <p>Real-money purchases are not available. Members can claim one free demo top-up per day, choosing an amount from 1 to 10,000 TC. Demo top-ups do not use a QR code, payment link or payment provider, and no money is collected.</p>
          <p>Other balance adjustments can be made only by authorised TradeNet staff, and each adjustment is recorded with a reason. Credits may also be received through eligible completed trades.</p>
        </Section>

        <Section title="Cancellations and refunds">
          <p>Either party can cancel a trade before both sides have confirmed it. Held items return to the marketplace.</p>
          <p>The intended policy is that applicable fees are retained when a deal is cancelled, subject to defined exceptions. The final refund policy is still being set, and no fees are charged in the meantime.</p>
        </Section>

        <Section title="Disputes">
          <p>Either party to a trade can open a dispute. TradeNet reviews what both sides report and helps them reach a resolution; the trade is paused while a dispute is open.</p>
        </Section>

        <Section title="Verification and trust">
          <p>Members confirm their email when they join. A "Verified" mark appears only on accounts TradeNet has reviewed. Accounts, listings and trades without that mark have not been independently verified.</p>
          <p>Anyone can report a listing or a member. Reports are reviewed by TradeNet staff.</p>
        </Section>

        <Section title="Payments, delivery and loans">
          <p>Online payments and delivery booking through logistics partners are not available yet. Until they are, the two parties settle cash and arrange handover directly.</p>
          <p>TradeNet will not operate its own delivery service; it will connect to third-party providers.</p>
          <p>A future module may connect members with independent lenders for asset-backed loans (Girvi). It is switched off. TradeNet would act only as a connector, never as the lender or guarantor.</p>
        </Section>
      </div>
    </PageShell>
  );
}
