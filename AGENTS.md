# AGENTS.md

Single source of truth for how we work, for humans and AI agents. Read this before your first change.

Never commit a `CLAUDE.md`. Claude Code reads this file only when no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` exists in or above the repo, so a personal `CLAUDE.local.md` silently disables it.

On a new machine, run `/setup-check` in Claude Code: it checks git, GitHub CLI, Docker, the Supabase CLI and Claude Code, and that nothing hides this file.

## Status

In production: the store, the cart and orders, and the admin panel are live. What is left is in [docs/ROADMAP.md](docs/ROADMAP.md) and the open issues.

**Every merge to `main` deploys to production** (`.github/workflows/deploy.yml`), against the production database. So:

- Every migration is compatible with the code already deployed and with the existing data (see the resilience rules in [docs/DATABASE.md](docs/DATABASE.md#resilience-rules)).
- Apply the migration to production only after the approval and a green CI, right before merging: `pnpm supabase db push --linked`. Earlier, a change asked in review could no longer reach production. The workflow does not run migrations.
- The PR says so at the top of its description.

## The product in one minute

B2B wholesale librería catalog (school and office supplies) for Distribuidora Lionel (Argentina). Team: P4TTT0 and matigthb.

- **Public catalog:** categories, search, product page.
- **Prices are private.** Only logged-in, admin-approved clients see them. New clients register and wait for approval; the admin can block clients.
- **Orders:** cart, then send. The order is emailed to the distributor, is printable, and includes each product's code.
- **UX principle:** simple, like coloursonline.com.ar.

## Out of scope

- Online payment.
- Stock control.
- Shipping calculation.
- Invoicing.
- Per-client prices and discounts: the distributor applies them when invoicing with his own system.

## Business rules

| Rule | Detail |
|------|--------|
| Price display | Price without IVA, large, with no IVA mark. IVA 21% appears only in the totals (product page and cart): "Total con IVA", expandable to the net subtotal and the IVA. |
| Minimum order | About $130.000 plus IVA, compared with the order's net total. The admin edits it in the site settings. It applies only to the clients the admin marks as "Monto mínimo requerido"; it is off by default for new clients; the clients that existed when it was added kept it on. The rest send orders of any amount. |
| Quantities | Per-product minimum quantity and step; the minimum is a multiple of the step (for example, min 20, steps of 20; min 40, steps of 20). |
| Variants | By model or color. |
| Availability | Manual "Agotado" badge. Products can be active or inactive (seasonal). |

## Admin panel

- Products, rubro and subrubro names, listing and prices come from Ventas 32 through the sync agent (no Excel import). An initial script assigns the first categories once.
- Photos of a product: add, reorder and delete. The initial photo load is not a panel feature: it is done agentically from the devs' machine, matched by product code.
- Edit a single product, manage categories.
  - Ventas 32 owns the product code, name, rubro and subrubro (read-only information on each product), visibility and list price: the panel shows them but the database refuses to write them.
  - The admin owns the name shown on the site, description, minimum quantity and step, sold out, the "new" date, sale price and its end date, photos, variants, the category tree (free to create, rename, reorder and delete) and the category of each product, set directly (a top-level category or a subcategory). A product shows on the site only when it is listed in Ventas 32 and has a category.
- Approve or block clients.
- Editable "Novedades" and "Ofertas" on the home page.

## Stack

| Layer | Choice |
|-------|--------|
| App | Next.js (React) on Vercel Pro (paid) |
| Data, auth, files | Supabase (Postgres, Auth, Storage): local on Docker during development, Pro (paid) in production |
| Transactional email | Resend, free plan (100 emails a day, 3,000 a month); Pro, paid by the client, if the volume requires it |
| Captcha | Cloudflare Turnstile, Managed mode (free) |
| Tooling | pnpm, Tailwind CSS, ESLint + Prettier, Vitest |

Accounts: the paid ones (Vercel, Supabase) and the domain are the client's, because the client would lose them for good without the devs. The free ones (Resend, Cloudflare) live on a shared project Gmail that both devs manage: they are rebuilt in minutes, and the client is spared more accounts. Credentials live in a shared password manager, never in the repo.

## Principles

1. **Simplicity first.** No over-engineering, no over-documentation. Docs are short and plain. This is the #1 rule.
2. **YAGNI.** No speculative interfaces, parameters or configuration.
3. **Abstract duplicated knowledge, not duplicated code.** If two pieces change for the same reason, extract them. If they only look alike, keep the duplication.
4. **No dead or commented-out code.** Git keeps history.
5. **Comments are concise and factual.** Explain why, not what.
6. **Domain-language names** (`Client`, `Product`, `Order`, `Variant`), not `Manager`, `Helper` or `Data`.
7. **A new dependency needs a justification in the PR.**
8. **Behavior-first tests.** Every `fix` ships a regression test. Do not test trivial code. Database tests: [docs/DATABASE.md](docs/DATABASE.md#tests).
9. **Secrets are never committed.** Environment values live in Vercel and Supabase, not in git.

**Docs rule (mandatory):** if a change affects any documentation, update it in the same PR.

**Test runs:** while iterating, run only the tests you touched (`pnpm vitest run <file>`, `pnpm db:test <file>`), and `pnpm db:reset` only after changing a migration or the seed. Vitest runs `*.test.ts` in Node and only `*.test.tsx` in jsdom, which is most of the run time: `pnpm vitest run --project=node` takes seconds. A `.ts` test that needs the DOM starts with `// @vitest-environment jsdom`. Run the full check (`pnpm db:test`, `pnpm test`, `pnpm lint`, `pnpm typecheck`) once, before committing. CI runs everything on every PR. When delegating to an AI agent, pass this rule in the prompt.

## Languages

| What | Language |
|------|----------|
| PR and issue body | Spanish (neutral, professional) |
| User-facing copy (the site) | Spanish (Argentina) with professional voseo ("Agregá al carrito"), written directly in components (single-language site, no translation file) |
| Everything else: code, comments, docs, commits, PR and issue titles, branches | English |

## Workflow

Every PR references an issue (1 issue = 1 PR). In prose write `issue #N` and `PR #N`; closing keywords (`Closes #N`) take no prefix. No issue yet? Create one first, before the branch.

1. **Issue.** English title, Spanish body (template in `.github/ISSUE_TEMPLATE/task.md`). Assigned to whoever takes it.
2. **Branch.** `<type>/<issue>-<kebab-description>`, for example `feat/12-client-registration`. Types: `feat fix refactor perf docs test build ci chore revert`.

   ```bash
   gh issue develop <N> --name <branch> --base main --checkout
   ```

3. **Commits.** Conventional Commits, one work unit each; tests and docs travel with the behavior they cover. **No `Co-Authored-By` trailers and no AI attribution in commits or PRs.**
4. **PR.** Squash merge only; the PR title becomes the commit on `main`. The repository allows no other merge method and deletes the branch after merge.

   ```
   <type>(<scope>)!: <imperative lowercase description, no trailing period>
   ```

   Scope is optional; `!` marks a breaking change. Scopes: `catalog auth orders admin db email ui infra deps`. The body follows `.github/PULL_REQUEST_TEMPLATE.md` and contains `Closes #N`, so the issue closes on merge.
5. **Assignee and reviewer.** The PR is assigned to P4TTT0 and matigthb reviews it:

   ```bash
   gh pr create --assignee P4TTT0 --reviewer matigthb
   ```

6. **Chained PRs.** If the PR depends on another open PR, the first lines of its description warn of it: the merge order, and that after merging the previous PR this one needs a rebase on `main` (and probably conflict resolution).
7. **Review.** One approval from the other dev before merge.

Keep PRs under about 400 changed lines, or split them. Above that, add the label `size:exception`.

No direct commits or pushes to `main`: everything goes through a PR. Branch protection requires one approval and a green CI. Never bypass checks with `--no-verify`.

This repository is public. Never add real data (emails, phones, prices, products, clients) to the code, the seed, issues or PRs.

## Demo

The temporary demo (Netlify Free and Supabase Free, in the devs' accounts) no longer updates. While it exists:

- Never switch the Netlify team to a credit-based plan or use Netlify's AI agent runs, which can trigger that switch. It cannot be undone.
- The seed creates test users with a public password. If the demo is ever seeded with `--include-seed`, delete them right after: `delete from auth.users where email like '%@example.com';` (cascades to their identities, clients and admins).

## Roadmap

[docs/ROADMAP.md](docs/ROADMAP.md) lists the phases. It is a living plan: new issues are added as work reveals them.

## Labels

Labels mark the area of the system and match the scopes. Type labels are not used: the type is already in the title.

