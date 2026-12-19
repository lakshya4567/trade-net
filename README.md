# TradeNet

**Your assets. Your value. More possibilities.**

TradeNet is an exchange-first marketplace for individuals and businesses. Members can sell, buy, exchange assets, combine products with cash, use Trade Credits, and participate in auctions.

Live app: https://trade-tango-marketplace.lovable.app

## Product foundation

### Who TradeNet serves
TradeNet is designed for individuals, households, students, small businesses, shop owners, traders, startups, larger businesses, and organisations.

### Ways to trade
- **Product ↔ Product:** exchange one asset for another.
- **Product + cash ↔ Product:** combine an item and a cash adjustment.
- **Cash ↔ Product:** ordinary buying and selling.
- **Trade Credits:** use platform credits as part of eligible trades.
- **Auctions:** receive competing cash, product, or mixed bids; the listing owner chooses an acceptable winner or rejects all bids.
- **Asset-backed loans (Girvi):** a future connection to independent lenders, subject to lender eligibility, valuation, checks, custody, and terms. TradeNet is not the lender or guarantor.

### Values, fees, and trust
- Owners suggest values and negotiate directly; TradeNet does not promise that a suggested value is an independently verified market price.
- Listing fees vary by product category.
- Transaction fees are shared equally between the two parties (50/50), according to the active platform settings.
- TradeNet provides reporting and dispute-resolution workflows. Accounts use basic email/phone verification, with additional checks intended for higher-risk activity and business accounts.
- Auction default cases are subject to review and an appeal process; penalties are governed by platform policy and admin decisions.

### Delivery
TradeNet is designed to connect with third-party logistics providers for estimates, booking, and tracking. Exchanges that require both sides to ship may need coordinated shipments. Delivery-provider actions must remain unavailable until a provider is configured.

### Platform boundaries
TradeNet facilitates discovery, negotiation, and platform workflows. Independent lenders decide loan eligibility and terms. External payment, SMS, AI, and logistics services must not be represented as working until their providers are configured and verified.

## Current implementation

The application uses React, TypeScript, TanStack Start/Router, Supabase, and Lovable-managed infrastructure.

The product includes accounts and profiles, marketplace listings, offers and counteroffers, trade confirmation, auctions and bids, messaging, notifications, reviews, want lists, Trade Credits, verification requests, disputes, reports, and administration. Some advanced workflows have database support but still need their complete user interface, scheduled execution, or external provider connection.

See [roadmap.md](./roadmap.md) for the current implementation status and [Lovable Cloud setup checklist](./docs/LOVABLE_CLOUD_SETUP.md) for the remaining secure backend and provider configuration.

## Development

Requirements: Node.js and npm.

```sh
git clone https://github.com/lakshya4567/trade-net.git
cd trade-net
npm install
npm run dev
```

Useful commands:

```sh
npm run lint
npm test
npm run build
```

## Design direction

Keep the existing TradeNet visual identity: yellow and black, premium Liquid Glass surfaces, generous spacing, and clear readable typography. New work should extend the existing design rather than replace it.
