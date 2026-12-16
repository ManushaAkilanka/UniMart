# UniMart — Campus Marketplace for Sri Lankan Universities

UniMart is a student-to-student peer commerce platform designed for Sri Lankan university campuses (starting with University of Colombo). The platform enables verified university students to buy, sell, exchange, and giveaway textbooks, electronics, hostel gear, and academic tools safely within their campus grounds.

---

## 🏛️ System Architecture

UniMart is configured as a MERN monorepo:

```
UniMart/
├── .agent/
│   └── rules/
│       └── project-rules.md     # Mandatory development rules & security guidelines
├── client/                      # React 18 + Vite + Tailwind CSS + React Router
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/          # Navbar, Footer, PageLayout
│   │   │   └── ui/              # Reusable UI component library (Stitch design tokens)
│   │   ├── pages/               # Route views (DesignCheck, etc.)
│   │   └── ...
│   └── vite.config.js           # API proxy to backend (/api -> localhost:5000)
├── server/                      # Node.js + Express + Mongoose (ES Modules)
│   ├── src/
│   │   ├── config/              # Database connection & env validation
│   │   ├── controllers/         # Thin controllers
│   │   ├── middleware/          # Zod validation, auth, error handler
│   │   ├── models/              # Mongoose schemas
│   │   ├── routes/              # Express API routers (GET /api/health)
│   │   └── services/            # Core business logic
│   └── server.js                # App entrypoint
└── package.json                 # Monorepo workspace orchestration
```

---

## 🔒 Key Principles & Rules
1. **Campus-first Student Commerce**: Cash is exchanged at a public campus meetup, or buyers may pay online through PayHere before meeting the seller. There is no delivery or cash-on-delivery.
2. **Strict Currency**: Sri Lankan Rupees (`LKR` / `Rs.`).
3. **Verified Accounts**: Student identity linked to verified university domains (`@cmb.ac.lk`, `@*.ac.lk`).
4. **Stitch Design Alignment**: Every UI screen and token is derived directly from the Stitch designs (`projects/476644850781708724`).
5. **Zero Client Trust**: All authorization, schema validation (via Zod), and sanitization is enforced strictly on the server.

---

## 🛒 Cart, Orders & Payments

- Buyers can add multiple fixed-price sale listings to a cart. Checkout splits the order into seller/meetup groups and reserves each listing while payment or a cash meetup is pending.
- Cash is paid directly to the seller at the selected public campus meetup. Buyers should inspect items before paying. Delivery and cash-on-delivery are not offered.
- Buyers can cancel a cash order before a meetup, and sellers can cancel their own cash meetup if plans change; released listings become available again.
- PayHere uses its hosted checkout. Payment is confirmed only by the server-to-server notification after its signature, order, amount, and currency are verified; browser return URLs are not proof of payment.
- PayHere funds are received by UniMart's central merchant account. Seller payouts are manual and must be reconciled by the site operator; this integration does not split or automatically transfer funds between sellers.
- Pending PayHere reservations expire after 20 minutes. A late successful callback is marked for manual payment review rather than authorizing a seller handoff.

### Enabling PayHere

Set `PAYHERE_MERCHANT_ID` and `PAYHERE_MERCHANT_SECRET` in `server/.env`. The integration defaults to PayHere sandbox (`PAYHERE_SANDBOX=true`); sandbox notifications need a publicly reachable `API_URL`, so localhost checkout cannot complete the callback flow. For production, configure a public HTTPS `API_URL` and `CLIENT_URL`, register the callback URL at PayHere, and explicitly set `PAYHERE_SANDBOX=false` with the production merchant credentials. Never expose the merchant secret in the client or commit it to source control.

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Configuration
Copy `.env.example` in both `/server` and `/client`:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 3. Run Development Servers
```bash
# Run both server & client concurrently
npm run dev

# Or individually:
npm run dev:server   # Starts Express API on port 5000
npm run dev:client   # Starts Vite React dev server on port 5173
```

### 4. Health Check & Component Verification
- **API Health**: `http://localhost:5000/api/health`
- **Design System Showcase**: `http://localhost:5173/design-check`
