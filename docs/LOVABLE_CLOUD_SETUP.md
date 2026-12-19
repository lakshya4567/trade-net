# Lovable Cloud setup still required

This checklist records the cloud-side work that must be completed in Lovable before the related TradeNet features can be called production-ready. Do not put provider secrets in GitHub or browser code.

## Messaging

- Create a **private** Supabase Storage bucket named `message-attachments`.
- Set the bucket's file-size limit to 5 MB and allow only `image/jpeg`, `image/png`, and `image/webp`.
- Confirm the storage policies in the existing platform migration are active. They scope reads to members of the related conversation and constrain upload paths to `{conversation_id}/{user_id}/...`.
- Enable Supabase Realtime for `public.messages` and `public.notifications` in the `supabase_realtime` publication. Keep row-level security enabled.
- Test sending, reading, and deleting/cleaning up attachments with two separate accounts.

## Scheduled listing and auction maintenance

- Configure a trusted scheduled server-side task to call `public.run_listing_maintenance()` at a regular interval.
- Invoke it with a service-role credential held only in the server/secret manager. Never expose the service-role key to the browser.
- Verify expiring-listing notices, expired-listing status updates, and auction-ended notifications.
- Auction maintenance currently notifies the owner to choose a winner or reject bids. It must not automatically award a bid without the seller's decision.

## Owner administration

- Add a trusted signup/database workflow that assigns the platform owner the admin role after the owner's account exists.
- Store the owner identity in a protected configuration value or an explicit owner record; do not grant admin based on a client-supplied email or browser request.
- Verify that ordinary users cannot assign themselves admin.

## Business teams

- Add team, membership, invitation, and role-permission tables through Lovable's database workflow.
- Define owner, manager, and member permissions for business listings, offers, and team settings.
- Enforce every permission with row-level security and server-side database functions. A hidden button is not access control.
- Add member invitation, acceptance, removal, and role-management workflows, then test with multiple accounts.

## External providers

These features must remain clearly unavailable until the corresponding provider is connected and tested:

- **Payments:** payment provider account, server-side order creation, signed webhook verification, refunds/failed-payment handling, and an auditable fee ledger.
- **SMS verification:** SMS provider account, server-side OTP issuance, rate limits, expiry, and verification checks.
- **Email notifications:** transactional email provider, verified sender/domain, templates, unsubscribe/preferences handling, and delivery/error logging.
- **Delivery:** logistics provider account/API, rate estimates, booking, cancellation, tracking webhooks, and two-sided shipment coordination.
- **AI listing assistance:** Lovable AI Gateway or a securely stored provider key, server-side model calls, upload limits, prompt/output validation, and clear labeling that AI estimates are not verified valuations.
- **Girvi:** independent lender agreements, eligibility rules, lender APIs, legal review, privacy/security controls, and clear disclosure that TradeNet is not the lender or guarantor.

## Verification before launch

- Run the repository lint, tests, and production build after Lovable completes cloud changes.
- Test each workflow using at least two ordinary accounts and an admin account.
- Confirm that provider failures never create fake successful payments, bookings, verification results, AI estimates, or loan approvals.
- Keep secrets in Lovable Cloud / provider secret management, never in Git.
