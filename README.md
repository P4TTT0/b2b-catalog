# B2B catalog

Wholesale catalog of school and office supplies.

Clients browse a public catalog by category or search. Prices are visible only to registered clients approved by the admin. An order is built as a cart and sent by email to the distributor. There is no online payment, stock control, shipping calculation or invoicing.

## Stack

- Next.js (React) on Vercel Pro (paid)
- Supabase (Postgres, Auth, Storage): local on Docker during development, Pro (paid) in production
- Resend (transactional email), free plan

## Getting started

Prerequisites: Node 22, [pnpm](https://pnpm.io/installation) and [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running).

```bash
pnpm install
cp .env.example .env.local
pnpm db:start
pnpm dev
```

The app runs at http://localhost:3000. The local database commands and migration rules are in [docs/DATABASE.md](docs/DATABASE.md). Before opening a PR, run the same checks as CI:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm db:reset
pnpm db:test
```

`pnpm format` fixes formatting.

## Email

The app sends its own emails (the approval notice, the notice to the distributor when a new client registers, and each order to the distributor with a copy to the client) over SMTP with `nodemailer`. The server-only variables are `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `SITE_URL` (the public address, used for the links and the logo) and `ORDER_EMAIL_TO` (the distributor's inbox, where orders and new-client notices go); an empty `SMTP_USER` means no authentication.

The order to the distributor carries the order note ("Nota de pedido") as a PDF attachment, the same one the sent order's page opens at `/pedidos/<id>/nota.pdf` to print. When the client wrote an "Aclaraciones" note in the cart, the email, the client's copy and the order note show it, and the note reserves room on the first page of the PDF (`src/orders/noteRows.ts`). It is drawn with `@react-pdf/renderer`, with the font and logo from `src/orders/note/`; if drawing fails the email still goes out without it.

- **Locally** nothing is delivered: the emails go to the Supabase email server on port 54325 and you read them at http://127.0.0.1:54324 (`pnpm db:start` must be running). The same page shows the Auth emails.
- **In production** only the variables change: Resend over SMTP is `smtp.resend.com`, port 465, user `resend`, and the API key as the password.

## Search engines

`robots.txt`, `sitemap.xml`, each page's canonical, Open Graph and the schema.org data (company and products, never prices) use `SITE_URL` as the public address. `robots.txt` is built once, so the build needs `SITE_URL` too. Add the domain to Google Search Console and submit `/sitemap.xml`.

AI assistants are welcome: `robots.txt` names their crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and their search agents) with the same private paths as everyone else, and `/llms.txt` tells them, in Markdown, who the distributor is, how to buy, the categories and the contact, built per request from the categories and the site settings.

## Production deploy

Every push to `main` deploys to production from [.github/workflows/deploy.yml](.github/workflows/deploy.yml). The Vercel project is not connected to Git: the client is its only member and has no GitHub account, so GitHub Actions deploys with a token from the client's Vercel team. There are no PR previews, because the only Supabase project is the production one.

Configure it in the repository settings, under Secrets and variables › Actions:

- Variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`: from the project's Settings › General, or from `.vercel/project.json` after `vercel link`.
- Secret `VERCEL_TOKEN`: an access token created by the team owner.

The job is skipped while either variable is unset. The app's environment variables live in Vercel and `vercel pull` brings them.

- **Migrations are not deployed by the workflow.** After the approval and a green CI, right before merging a PR whose code needs a new migration, push it to production with `pnpm supabase db push --linked` against the production project.
- **Redeploy** without a new commit with Actions › Deploy › Run workflow, from `main` (other branches are skipped).
- **Rollback** with Instant Rollback in the Vercel dashboard.

## Team

- [@P4TTT0](https://github.com/P4TTT0)
- [@matigthb](https://github.com/matigthb)

## Contributing

Read [AGENTS.md](AGENTS.md) for the workflow, conventions and product rules.
