# Originals

Private web app for a group of friends: events, shared expenses and a Flip 7 score tracker.
Stack: Next.js (App Router), TypeScript, Supabase (Postgres, Auth, Storage), Tailwind, Vitest.

## Local development

```bash
npm install
cp .env.example .env.local          # fill in the Supabase values
npx supabase start                  # needs Docker; prints the local URL and keys
npm run dev
```

Useful scripts: `npm run lint`, `npm run typecheck`, `npm test` (unit tests),
`npm run test:db` (pgTAP tests for RLS), `npm run db:types` (regenerate DB types after a migration).

## Rules

- Database changes only as versioned migrations in `supabase/migrations`.
- Every table has row level security; access is limited to members of the group.
- Money is stored as integer cents. Calculation logic lives in pure functions with unit tests.
- No secrets in the client. Only `NEXT_PUBLIC_*` values (URL and publishable key) are exposed.

## Setup of the hosted project (Supabase + Google + Vercel)

See `docs/setup.md` (German).
