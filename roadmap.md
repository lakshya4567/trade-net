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

## Later stages (need user input or a provider)
- [ ] AI help for listings (photo recognition, titles, value estimates, search, offer help)
- [ ] Online payments and real fee charging (payment records exist; a payment provider, verified webhooks, and checkout flow are still required)
- [ ] Delivery booking and tracking (needs a logistics provider such as Delhivery)
- [ ] Phone verification by SMS
- [ ] Image attachments in messages (database column and storage access policies exist; bucket setup and upload/download UI remain)
- [x] Live message updates (Supabase Realtime subscriptions)
- [x] Live notification updates (Supabase Realtime subscriptions)
- [ ] Email notifications
- [ ] Team members and permissions for business accounts
- [ ] Automatic auction finalisation when time runs out (database maintenance can detect ended auctions; a trusted scheduled runner and seller decision flow still need wiring)
- [ ] Trade chains (database schema and secure RPC workflows exist; member-facing creation, invitation, and review screens remain)
- [ ] Asset-backed loans (Girvi) connector — application tables exist but the feature stays off until lenders, legal terms, and operational safeguards exist)
- [ ] Make the owner's account an admin once they have signed up
