# Roadmap

Living plan. Each item becomes an issue when work starts; new issues are added as they come up.

| Phase | Goal | Status | Items |
|-------|------|--------|-------|
| 0. Harness | Work cleanly as a team | Done | Project harness · Scope labels · PR conventions check |
| 1. Foundations | Base to build on | Done | Brand identity · Next.js scaffold (TypeScript, lint, tests, CI) · Local Supabase development and data model · Design system · Sketches for client review (design round 1) |
| 2. Clients | Private access | Done | Registration · Login · Approval and blocking · Password recovery |
| 3. Catalog | Browse products | Done | Categories · Search · Product page · Private prices (IVA in the totals) · Agotado badge · Active/inactive products · Variants |
| 4. Orders | Send an order | Done | Cart · Minimum quantity and steps · Minimum order amount · Order email with product codes · Orders panel (the client's own, every order for the admin) |
| 5. Admin panel | Client runs the catalog | Done | Ventas 32 sync (products, prices, initial categories) · Initial photo load (agentic, not a panel feature) · Edit product (variants, photos) · Categories · Clients · Novedades and Ofertas · Site settings |
| 6. Launch | Go live under client ownership | In production; domain, user guide, training and demo teardown to confirm | Client accounts and project transfer · Supabase Pro · Resend and Turnstile on the shared project account · Vercel Pro · Production deploy (GitHub Actions) · Domain · Initial catalog load · User guide · Training · Temporary demo teardown |

Sketches go in phase 1 so the client approves the design before the catalog is built.
