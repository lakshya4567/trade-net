# TradeNet roadmap

## Built (stage 1)
- [x] Design system, header, footer, landing page
- [x] Accounts: email, Google, Lovable sign-in, password reset, profiles
- [x] Marketplace: search, filters, sorting, listing pages, saved listings
- [x] Listing creation and management (photos, expiry, pause, renew, remove)
- [x] Offers: builder, counter, accept, reject, history, two-sided trade confirmation
- [x] Auctions and bids
- [x] Messages, notifications, reviews, want list and matches
- [x] Trade Credits balance and ledger
- [x] Admin area, reports, disputes, verification requests

## Remaining and provider-dependent work
- [ ] AI help for listings (photo recognition, titles, value estimates, search, offer help)
- [ ] Online payments and real fee charging (payment records exist; a payment provider, verified webhooks, and checkout flow are still required)
- [ ] Delivery booking and tracking (needs a logistics provider such as Delhivery)
- [ ] Phone verification by SMS
- [ ] Image attachments in messages (private upload/display UI is implemented; Lovable must create the private `message-attachments` bucket and verify its storage policies)
- [ ] Live message updates (Realtime subscriptions are in the UI; Lovable must enable the tables in the Realtime publication and verify delivery)
- [ ] Live notification updates (Realtime subscription is in the UI; Lovable must enable the table in the Realtime publication and verify delivery)
- [ ] Email notifications
- [ ] Team members and permissions for business accounts
- [ ] Automatic auction finalisation when time runs out (database maintenance can detect ended auctions; a trusted scheduled runner and seller decision flow still need wiring)
- [ ] Trade chains (database schema/RPCs and member-facing create, invite, accept, decline, withdraw, and exchange screens are implemented; live end-to-end testing remains)
- [ ] Asset-backed loans (Girvi) connector — application tables exist but the feature stays off until lenders, legal terms, and operational safeguards exist
- [ ] Make the owner's account an admin once they have signed up (requires a trusted Lovable-managed signup/database workflow)
